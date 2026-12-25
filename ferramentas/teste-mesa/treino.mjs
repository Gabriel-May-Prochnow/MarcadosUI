// Paredes e luz para quem nunca usou: a sombra no mapa do mestre, "Ver a tela dos jogadores" e a cena de treino.
// `node ferramentas/teste-mesa/treino.mjs [pasta das fotos]`, com os emuladores ligados. Mestre sozinho, sem jogadores.
import { abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}

async function rodada(nome, opcoes) {
  console.log(nome)
  const { pagina: P, contexto } = await abrirMestre(navegador, { erros, opcoes })
  P.setDefaultTimeout(6000)
  const celular = !!opcoes.isMobile
  const foto = (n) => process.argv[2] && P.screenshot({ path: `${process.argv[2]}/${celular ? 'celular' : 'computador'}-${n}.png` })
  const botao = (n) => P.getByRole('button', { name: n, exact: true })
  const cena = () => P.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
  const painel = P.getByRole('region', { name: 'Paredes' })
  const abrirPainel = async () => {
    if (celular) await botao('Ferramentas').click()
    await botao('Paredes').click()
  }
  const naTela = (x, y) =>
    P.evaluate(([x, y]) => {
      const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
      return [x * t.a + t.e, y * t.d + t.f]
    }, [x, y])
  /** 0 = à vista, 255 = na sombra; null = sem sombra desenhada. */
  const sombra = (x, y) =>
    P.evaluate(([x, y]) => {
      const figura = document.querySelector('[data-camada=visao] > *')
      if (!figura) return null
      const { largura, altura } = window.mesaTeste.cena.mapa
      const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
      g.drawImage(figura, -(x + 4), -(y + 4), largura + 8, altura + 8)
      return g.getImageData(0, 0, 1, 1).data[3]
    }, [x, y])
  const pausa = () => P.waitForTimeout(400)

  // Uma cena comum, sem jogadores nem donos.
  if (celular) await botao('Ferramentas').click()
  await botao('Mapa').click()
  await P.locator('input[type=file]').first().setInputFiles(await mapaDeTeste(P))
  await esperar(P, 'mapa na mesa', () => !!window.mesaTeste.cena.mapa)
  await P.evaluate(() => window.mesaTeste.adicionarToken({ nome: 'Lia' }, 300, 500))
  await P.keyboard.press('Escape')
  const antes = await P.evaluate(() => window.mesaTeste.cenaId)
  await abrirPainel()
  await P.evaluate(() => window.mesaTeste.alterar((c) => c.paredes.push({ id: 'p', x1: 600, y1: 100, x2: 600, y2: 900, porta: null })))
  await painel.getByText('Assim as paredes não escondem nada.').waitFor()
  conferir((await sombra(900, 500)) === null, 'sem a visão, nada escurece')
  await P.getByLabel('Só o que o token dele enxerga').check()
  await pausa()
  conferir((await sombra(900, 500)) > 200 && (await sombra(400, 500)) === 0, 'sem dono nenhum, a sombra aparece pelos olhos do token')
  conferir(await painel.getByText(/Nenhum token tem dono/).isVisible(), 'e o painel avisa que falta o dono')
  conferir((await painel.getByLabel('Mostrar pelos olhos de').evaluate((s) => s.selectedOptions[0]?.label)) === 'Lia', 'a lista mostra de quem é a vista')
  await foto('1-painel')
  await botao('Fechar o painel').click()
  conferir((await sombra(900, 500)) === null, 'com o painel fechado, o mestre vê tudo claro')

  // Treino, do começo ao fim, com a mão.
  await abrirPainel()
  await botao('Treinar numa cena pronta').click()
  await painel.getByText('passo 1 de 4').waitFor()
  await pausa()
  conferir((await sombra(840, 320)) > 200 && (await sombra(480, 480)) === 0, 'começo: a sala do Monstro na sombra')
  await foto('2-treino')
  await P.mouse.click(...(await naTela(560, 320)))
  await painel.getByText('passo 2 de 4').waitFor()
  await pausa()
  conferir((await sombra(840, 320)) === 0, 'passo 1: o Monstro à vista pela porta')
  await foto('3-porta')
  await P.mouse.move(...(await naTela(280, 320)))
  await P.mouse.down()
  await P.mouse.move(...(await naTela(500, 320)), { steps: 5 })
  await P.mouse.move(...(await naTela(680, 440)), { steps: 5 })
  await P.mouse.up()
  await painel.getByText('passo 3 de 4').waitFor()
  await pausa()
  conferir((await sombra(600, 500)) === 0 && (await sombra(120, 120)) > 200, 'passo 2: a outra sala clareia e a primeira escurece')
  await foto('4-andou')
  await P.getByLabel(/O mesmo, no escuro/).check()
  await painel.getByText('passo 4 de 4').waitFor()
  await pausa()
  conferir((await sombra(840, 220)) === 0 && (await sombra(1000, 520)) > 200, 'passo 3: só a luz clareia')
  await foto('5-escuro')
  await botao('Ver a tela dos jogadores').click()
  await P.getByLabel('Você está vendo como').waitFor()
  await pausa()
  conferir((await painel.count()) === 0 && (await sombra(1000, 520)) > 200, 'passo 4: a tela dos jogadores')
  await foto('6-tela')
  await botao('Voltar').click()
  await painel.getByText('Treino, terminado').waitFor()
  conferir(true, '"Voltar" abre o painel de novo, com o treino terminado')
  const { biblioteca } = await P.evaluate(() => ({ biblioteca: window.mesaTeste.biblioteca.length }))
  await painel.getByRole('button', { name: 'Terminar o treino' }).click()
  await esperar(P, 'volta à cena de antes', (id) => window.mesaTeste.cenaId === id && window.mesaTeste.cenas.length === 1, antes)
  await esperar(P, 'o mapa do treino sai da lista', (n) => window.mesaTeste.biblioteca.length === n - 1, biblioteca)
  conferir((await cena()).paredes.length === 1, 'sair do treino apaga só a cena dele')
  await contexto.close()
}

try {
  await rodada('Computador', { viewport: { width: 1366, height: 768 } })
  await rodada('Celular', { viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true })
} catch (e) {
  falhas.push(e.message.split('\n').slice(0, 3).join(' '))
}
await navegador.close()
console.log(erros.length ? `Erros nas páginas:\n${erros.join('\n')}` : 'Sem erros nas páginas.')
console.log(falhas.length ? `FALHAS:\n${falhas.join('\n')}` : 'Tudo certo.')
process.exit(falhas.length || erros.length ? 1 : 0)
