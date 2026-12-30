// Sair dos painéis da mesa: o botão de fechar, o toque no mapa, o gesto de voltar e os pinos que antes
// nasciam sem querer. No celular e no computador.
import { abrirJogador, abrirMestre, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const { defaultBrowserType: _, ...celular } = pw.devices['Pixel 7']
const m = await abrirMestre(navegador, { erros, opcoes: celular })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: celular })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const pinos = () => P.evaluate(() => window.mesaTeste.cena.pinos.length)
const cartoes = (p = P) => p.locator('.cartao-mesa').count()
const pausa = (ms = 120) => P.waitForTimeout(ms)
const foto = (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const abrir = async (nome) => {
  await botao('Ferramentas').tap()
  await botao(nome).tap()
  await pausa()
}
/** Lugar vazio, longe dos botões, dos tokens e do painel de baixo. */
const vazio = async (p = P, x = 60, y = 200) => {
  await p.touchscreen.tap(x, y)
  await pausa()
}
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    await foto('falha')
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  await P.keyboard.press('Escape')
}

await P.evaluate(async () => {
  await window.mesaTeste.adicionarToken({ nome: 'Ana', imagem: null }, 700, 700)
  window.mesaTeste.alterar((c) => (c.tokens[0].dono = 'Ana'))
})

await parte('Fechar cada painel pelo botão', async () => {
  for (const nome of ['Mapa', 'Token', 'Névoa', 'Paredes', 'Pinos', 'Grade', 'Iniciativa', 'Dados', 'Área', 'Imagem', 'Som', 'Diário', 'Desenho']) {
    await abrir(nome)
    // Mesmo com o painel rolado até o fim.
    await P.locator('.cartao-mesa').evaluate((e) => (e.scrollTop = e.scrollHeight))
    const certo = await botao('Fechar o painel').evaluate((b) => {
      const r = b.getBoundingClientRect()
      return r.height >= 40 && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    await botao('Fechar o painel').tap()
    conferir(certo && !(await cartoes()) && (await botao('Ferramentas').getAttribute('title')) === 'Ferramentas', nome)
  }
  for (const nome of ['Régua', 'Selecionar']) {
    await abrir(nome)
    await botao('Fechar').tap()
    conferir((await botao('Ferramentas').getAttribute('title')) === 'Ferramentas', nome)
  }
})

await parte('Tocar no mapa', async () => {
  for (const nome of ['Mapa', 'Token', 'Dados', 'Diário', 'Iniciativa']) {
    await abrir(nome)
    await vazio()
    conferir(!(await cartoes()), `${nome} fecha com um toque fora`)
  }
  await abrir('Diário')
  await P.getByLabel('Nota rápida').fill('pela metade')
  await vazio()
  await abrir('Diário')
  conferir((await P.getByLabel('Nota rápida').inputValue()) === 'pela metade', 'a nota pela metade continua lá')
  await P.getByLabel('Nota rápida').fill('')
  await botao('Fechar o painel').tap()
})

await parte('Pinos', async () => {
  await abrir('Pinos')
  await vazio()
  conferir((await pinos()) === 1, 'o primeiro toque põe o pino')
  await foto('anotacao')
  await vazio(P, 200, 260)
  conferir((await pinos()) === 1 && !(await cartoes()), 'tocar fora fecha a anotação e não põe outro')
  await vazio(P, 260, 300)
  conferir((await pinos()) === 1, 'e a ferramenta saiu da mão')
  await P.locator('[data-pino]').tap()
  await P.getByLabel('Título', { exact: true }).fill('Porão')
  await vazio(P, 200, 260)
  await P.locator('[data-pino]').tap()
  conferir((await P.locator('.cartao-mesa header').textContent()).includes('Porão'), 'o que foi escrito fica guardado')
  await foto('pino')
  await P.locator('[data-token]').tap()
  await pausa()
  conferir((await P.getByRole('region', { name: 'Token selecionado' }).count()) === 1 && (await cartoes()) === 1, 'tocar num token troca a anotação pelo cartão dele')
  await vazio()
  await abrir('Pinos')
  await botao('Ferramentas').tap()
  // Ao lado do menu, que ocupa quase toda a altura.
  await vazio(P, 370, 600)
  conferir((await pinos()) === 1, 'fechar o menu tocando no mapa não põe pino')
  await vazio()
  await botao('Fechar o painel').tap()
  await abrir('Pinos')
  await foto('lista')
  await botao('Apagar o pino vazio').tap()
  conferir((await pinos()) === 1, 'apaga só o pino vazio')
  await P.evaluate(() => window.mesaTeste.desfazer())
  conferir((await pinos()) === 2, 'e o Desfazer traz de volta')
  await P.evaluate(() => window.mesaTeste.alterar((c) => c.pinos.forEach((p) => (p.visivel = true))))
})

await parte('Gesto de voltar (Android)', async () => {
  // O navegador de teste não tem o gesto; o pedido de fechar é o mesmo que ele faz.
  await P.evaluate(() => {
    const Original = window.CloseWatcher
    window.CloseWatcher = class extends Original {
      constructor() {
        super()
        window.vigia = this
      }
    }
  })
  await abrir('Diário')
  const endereco = P.url()
  await P.evaluate(() => window.vigia.requestClose())
  await pausa()
  conferir(!(await cartoes()) && P.url() === endereco, 'fecha o painel e continua na mesa')
})

await parte('Jogador', async () => {
  await botao('Ver o mapa inteiro', A).tap()
  await A.locator('[data-pino]').last().tap()
  await pausa()
  await foto('jogador', A)
  conferir((await cartoes(A)) === 1, 'abre a anotação')
  await vazio(A, 30, 400)
  conferir(!(await cartoes(A)), 'tocar fora fecha')
  await botao('Quem está na mesa', A).tap()
  await botao('Mandar bilhete para Mestre', A).tap()
  await A.getByLabel('Só o mestre vai ler').fill('oi')
  await vazio(A, 30, 400)
  conferir((await A.getByLabel('Só o mestre vai ler').inputValue()) === 'oi', 'bilhete pela metade não se perde')
  await botao('Fechar o painel', A).tap()
  conferir(!(await cartoes(A)), 'o botão fecha')
})

await parte('Computador', async () => {
  const { pagina: C } = await abrirMestre(navegador, { erros })
  await C.keyboard.press('k')
  await C.mouse.click(700, 400)
  await foto('computador', C)
  await C.mouse.move(700, 600)
  await C.mouse.down()
  await C.mouse.move(800, 650, { steps: 4 })
  await C.mouse.up()
  conferir((await cartoes(C)) === 1 && (await C.evaluate(() => window.mesaTeste.cena.pinos.length)) === 1, 'arrastar o mapa não fecha nem põe pino')
  await C.mouse.click(900, 700)
  conferir(!(await cartoes(C)), 'clicar fora fecha')
  await C.keyboard.press('m')
  await C.keyboard.press('Escape')
  conferir(!(await cartoes(C)), 'Esc continua fechando')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
