// Luz, paredes, portas e formatos do pincel da névoa, como mestre e como jogador.
// `node ferramentas/teste-mesa/paredes.mjs [pasta das fotos]`, com os emuladores ligados.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros, opcoes: { viewport: { width: 1600, height: 900 } } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
for (const p of [P, A]) p.setDefaultTimeout(5000)

const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const alterar = (fn) => P.evaluate(`window.mesaTeste.alterar(${fn})`)
const pausa = (ms = 300) => P.waitForTimeout(ms)
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const tecla = (t, p = P) => p.keyboard.press(t)
const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
    return [x * t.a + t.e, y * t.d + t.f]
  }, [x, y])
const clicar = async (x, y) => P.mouse.click(...(await naTela(P, x, y)))
const arrastar = async (...pontos) => {
  await P.mouse.move(...(await naTela(P, ...pontos[0])))
  await P.mouse.down()
  for (const q of pontos.slice(1)) await P.mouse.move(...(await naTela(P, ...q)), { steps: 6 })
  await P.mouse.up()
}
/** Quanto do escuro (ou da névoa) cobre este ponto do mapa: 0 = à vista, 255 = coberto. */
const cobertura = (p, camada, x, y) =>
  p.evaluate(([camada, x, y]) => {
    const { largura, altura } = window.mesaTeste.cena.mapa
    const figura = document.querySelector(`[data-camada=${camada}] > *`)
    const c = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
    const g = c.getContext('2d')
    // 4 = SOBRA de telas.ts.
    g.drawImage(figura, -(x + 4), -(y + 4), largura + 8, altura + 8)
    return g.getImageData(0, 0, 1, 1).data[3]
  }, [camada, x, y])
async function parte(nome, fazer) {
  console.log(nome)
  try {
    await fazer()
  } catch (e) {
    await foto('falha')
    conferir(false, `${nome}: ${e.message.split('\n').slice(0, 3).join(' ')}`)
  }
  await tecla('Escape')
}

await P.locator('input[type=file]').first().setInputFiles(await mapaDeTeste(P)).catch(() => {})
if (!(await cena()).mapa) {
  await tecla('m')
  await P.locator('input[type=file]').first().setInputFiles(await mapaDeTeste(P))
}
await esperar(P, 'mapa na mesa', () => !!window.mesaTeste.cena.mapa)
await alterar(`(c) => {
  Object.assign(c.grade, { tamanho: 70, x: 0, y: 0, visivel: true, encaixar: true, metros: 1.5 })
  const novo = (id, nome, x, y, mais) => ({ ...{ id, nome, imagem: null, cor: '#e5484d', x, y, tamanho: 1, jogadorMove: true, soDono: true, dono: null, formato: 'circulo', opacidade: 1, angulo: 0, fixo: false, presoA: null, objeto: false, porCima: false, aura: null, oculto: false, fichaId: null, pv: null, temporarios: 0, condicoes: [], prazos: [], pvVisivel: true, alcance: null, luz: null, defesa: null, acoes: [], machucado: false, semPv: false }, ...mais })
  c.tokens.push(novo('ana', 'Ana', 385, 525, { dono: 'Ana' }), novo('orc', 'Orc', 1015, 525, { jogadorMove: false }))
}`)
await tecla('Escape')

await parte('Salas vizinhas e porta', async () => {
  await tecla('p')
  await botao('Sala').click()
  await arrastar([140, 210], [700, 840])
  // A segunda sala começa um pouco torta: encosta na primeira e não repete a parede.
  await arrastar([706, 214], [1260, 836])
  const { paredes } = await cena()
  conferir(paredes.length === 7, `salas vizinhas dividem a parede (${paredes.length})`)
  await botao('Porta').click()
  await arrastar([700, 490], [700, 560])
  conferir((await cena()).paredes.filter((p) => p.porta).length === 1, 'porta na parede das duas salas')
  await P.getByLabel(/Só o que o token dele/).click()
  await esperar(A, 'só a Ana', () => window.mesaTeste.cena.tokens.map((t) => t.nome).join() === 'Ana')
  await foto('1-porta-fechada')
  await clicar(700, 525)
  conferir((await cena()).paredes.find((p) => p.porta)?.porta === 'aberta', 'o clique abre a porta com o painel aberto')
  await esperar(A, 'o Orc pela porta aberta', () => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Orc'))
  await pausa()
  conferir((await cobertura(A, 'visao', 1015, 525)) === 0, 'a porta aberta deixa ver a outra sala')
  await foto('2-porta-aberta', A)
  await clicar(700, 525)
  await esperar(A, 'o Orc some', () => !window.mesaTeste.cena.tokens.some((t) => t.nome === 'Orc'))
  conferir(true, 'fechar a porta esconde de novo')
  await botao('Apagar').click()
  await clicar(700, 525)
  const depois = (await cena()).paredes
  conferir(!depois.some((p) => p.porta) && depois.length === 7, `apagar a porta devolve a parede (${depois.length})`)
  await tecla('Control+z')
})

await parte('Luz', async () => {
  await tecla('p')
  await botao('Luz').click()
  await arrastar([1155, 700], [1155, 280])
  conferir((await cena()).luzes.length === 1, 'arrastar põe a luz')
  await botao('Deixar o mapa escuro').click()
  conferir((await cena()).escuro, 'o aviso deixa o mapa escuro')
  await foto('3-luz-mestre')
  await arrastar([1155, 700], [1015, 595])
  let c = await cena()
  conferir(c.luzes.length === 1 && Math.abs(c.luzes[0].x - 1015) < 3, `a luz posta pode ser arrastada (${JSON.stringify(c.luzes)})`)
  await P.getByLabel(/Esta luz ilumina até/).fill('12')
  conferir((await cena()).luzes[0].metros === 12, 'alcance da luz pelo painel')
  // Na parede: fica de um lado só.
  await clicar(703, 280)
  c = await cena()
  conferir(c.luzes.length === 2 && c.luzes[1].x > 707, `luz na parede fica do lado em que foi posta (${c.luzes[1]?.x})`)
  await tecla('Control+z')
  await pausa(600)
  conferir((await cobertura(A, 'visao', 300, 300)) > 100, 'com a porta fechada, a luz da outra sala não passa pela parede')
  await alterar("(c) => (c.paredes.find((p) => p.porta).porta = 'aberta')")
  await pausa(600)
  conferir((await cobertura(A, 'visao', 1015, 525)) === 0, 'pela porta aberta se vê a sala iluminada')
  conferir((await cobertura(A, 'visao', 300, 300)) > 100, 'e o canto da própria sala continua escuro')
  await foto('4-luz-jogador', A)
  await alterar('(c) => { c.visaoLigada = c.escuro = false; c.luzes = [] }')
})

await parte('Formatos do pincel', async () => {
  await tecla('f')
  await P.getByLabel('Cobrir o mapa com névoa').click()
  await botao('Pincel').click()
  await P.getByLabel(/Largura do pincel/).fill('3')
  const ponto = { Redondo: [250, 250], Quadrado: [600, 250], Losango: [950, 250] }
  for (const [nome, [x, y]] of Object.entries(ponto)) {
    await botao(nome).click()
    await clicar(x, y)
  }
  await pausa(600)
  const quina = async (x, y, d) => (await cobertura(A, 'nevoa', x + d, y + d)) < 40
  conferir(!(await quina(250, 250, 95)) && (await quina(250, 250, 65)), 'redondo')
  conferir(await quina(600, 250, 95), 'quadrado')
  conferir(!(await quina(950, 250, 65)) && (await quina(950, 250, 40)), 'losango')
  await botao('Casas da grade').click()
  await P.getByLabel(/Largura do pincel/).fill('1')
  await arrastar([165, 600], [470, 600], [470, 800])
  await pausa(600)
  conferir((await quina(145, 565, 0)) && (await quina(205, 625, 0)) && (await quina(455, 835, 0)) && !(await quina(175, 640, 0)), 'casas da grade inteiras')
  await arrastar([700, 600], [1000, 800])
  await pausa()
  await foto('5-pinceis')
  await botao('Cobrir').click()
  await botao('Quadrado').click()
  await P.getByLabel(/Largura do pincel/).fill('1')
  await clicar(600, 250)
  await pausa(600)
  conferir((await cobertura(A, 'nevoa', 600, 250)) === 255, 'cobrir com o pincel')
  await foto('6-pinceis-jogador', A)
})

console.log(erros.length ? `Erros nas páginas:\n${erros.join('\n')}` : 'Sem erros nas páginas.')
console.log(falhas.length ? `${falhas.length} falha(s)` : 'Tudo certo.')
await navegador.close()
process.exit(falhas.length || erros.length ? 1 : 0)
