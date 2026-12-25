// O que organiza a mesa pela tela: cenas em pastas, pinos, diário, régua com curvas, atalhos e cópia.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const alterar = (fn) => P.evaluate(`window.mesaTeste.alterar(${fn})`)
const pausa = (ms = 200) => P.waitForTimeout(ms)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const tecla = (t, p = P) => p.keyboard.press(t)
/** Ponto do mapa → ponto da tela. */
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [x * t.a + t.e, y * t.d + t.f]
  }, [x, y])
const clicar = async (p, x, y) => p.mouse.click(...(await naTela(p, x, y)))
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    if (process.argv[2]) await P.screenshot({ path: `${process.argv[2]}/falha.png` })
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  await tecla('Escape')
}

const responder = async (texto, nome) => {
  const d = P.locator('dialog[open]')
  if (texto !== null) await d.locator('input').fill(texto)
  await d.getByRole('button', { name: nome, exact: true }).click()
}
const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })

await parte('Cenas', async () => {
  await tecla('m')
  await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
  await esperar(P, 'miniatura do mapa novo', () => document.querySelector('.cenas .mini img'))
  for (const nome of ['Porão', 'Sótão']) {
    await botao('Nova').click()
    await responder(nome, 'Criar')
    await esperar(P, nome, (n) => window.mesaTeste.cenas.find((c) => c.nome === n)?.id === window.mesaTeste.cenaId, nome)
  }
  await P.getByLabel('Pasta desta cena').selectOption({ label: 'Nova pasta…' })
  await responder('Casa', 'Criar')
  await P.locator('.cenas summary', { hasText: 'Casa' }).waitFor()
  const cenas = () => P.evaluate(() => window.mesaTeste.cenas.map((c) => `${c.pasta}/${c.nome}`).join())
  await P.locator('.cena', { hasText: 'Porão' }).click()
  await esperar(P, 'porão aberto', () => window.mesaTeste.cenas.find((c) => c.nome === 'Porão').id === window.mesaTeste.cenaId)
  await botao('Subir esta cena na lista').click()
  await pausa()
  conferir((await cenas()) === '/Porão,/Cena 1,Casa/Sótão', `ordem à mão e pasta: ${await cenas()}`)
  await foto('cenas')
  await P.locator('.cena', { hasText: 'Cena 1' }).click()
  await esperar(P, 'cena 1', () => !window.mesaTeste.preparando)
  await P.evaluate(async () => {
    const b = await window.mesaTeste.copiaDeSeguranca()
    window.copiaTeste = b
  })
  const [arquivo] = await Promise.all([P.waitForEvent('download'), P.evaluate(() => (window.mesaTeste.lembrarCopia = true)).then(() => botao('Baixar cópia').first().click())])
  conferir(arquivo.suggestedFilename().endsWith('.mesa'), 'cópia pelo lembrete')
  await pausa(300)
  conferir(!(await P.evaluate(() => window.mesaTeste.lembrarCopia)), 'e o lembrete some')
  await P.evaluate(() => window.mesaTeste.abrirCopia(window.copiaTeste))
  conferir((await cenas()).endsWith('/Porão,/Cena 1,Casa/Sótão') && (await cenas()).split(',').length === 6, 'a cópia guarda pastas e ordem')
})

await parte('Pinos', async () => {
  await tecla('k')
  await clicar(P, 770, 350)
  await P.getByLabel('Título', { exact: true }).fill('Porta')
  await botao('Pronto').click()
  await botao('Ver todos').click()
  await clicar(P, 980, 350)
  await P.getByLabel('Título', { exact: true }).fill('Altar')
  await botao('Começar com um modelo').click()
  await P.getByLabel('Ligar a outro pino').selectOption('Porta')
  await botao('Pronto').click()
  await botao('Mostrar aos jogadores').click()
  await foto('pino')
  await A.locator('[data-pino]').click()
  await A.getByText('O que se vê:').waitFor()
  conferir(!JSON.stringify(await cena(A)).includes('acontece'), 'o que é só do mestre não vai')
  conferir((await A.locator('.anotacao .ligacao').count()) === 0, 'ligação para pino escondido vira texto')
  await P.locator('.anotacao .ligacao').click()
  conferir((await P.locator('.cartao-mesa strong').textContent()) === 'Porta', 'a ligação leva ao outro pino')
  await tecla('Escape', A)
})

await parte('Diário', async () => {
  await tecla('j')
  await P.keyboard.type('O vulto é o padre')
  await tecla('Enter')
  await botao('Do grupo').click()
  await P.getByLabel('Nota rápida').fill('Chegaram à vila')
  await tecla('Enter')
  await foto('diario')
  await tecla('j', A)
  await A.locator('.diario').getByText('Chegaram à vila').waitFor()
  conferir((await A.locator('.diario summary').textContent()).startsWith('Sessão de '), 'a sessão ganha o título com a data')
  conferir(!(await A.locator('.diario').textContent()).includes('padre'), 'as notas do mestre não aparecem')
  await tecla('Escape', A)
})

await parte('Régua com curvas e atalhos', async () => {
  await alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await tecla('r')
  const ir = async (x, y) => P.mouse.move(...(await naTela(P, x, y)), { steps: 4 })
  await ir(560, 350)
  await P.mouse.down()
  await ir(770, 350)
  await tecla('Space')
  await ir(770, 630)
  await pausa(300)
  const medida = () => A.locator('.distancia.de-outro').textContent()
  conferir((await medida()).includes('7 quadrados'), `soma os trechos, também para a jogadora: ${await medida()}`)
  await P.mouse.down({ button: 'right' })
  await P.mouse.up({ button: 'right' })
  await ir(840, 630)
  await pausa(300)
  conferir((await medida()).includes('8 quadrados'), 'botão direito também faz a curva')
  await foto('regua', A)
  await P.mouse.up()
  await tecla('Escape')
  await tecla('?')
  await P.getByRole('dialog').getByText('Ir para o campo de dano').waitFor()
  await foto('atalhos')
  await tecla('Escape')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
