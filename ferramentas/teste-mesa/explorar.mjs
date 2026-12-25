// Explorar o mapa: mapa pronto com paredes e luzes, paredes que seguram, vez de mover, pino que avisa,
// telhado e conferir o que um jogador vê.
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

const foto = async (nome, p = P) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const arrastar = async (p, de, ...pontos) => {
  await p.mouse.move(...(await naTela(p, ...de)))
  await p.mouse.down()
  for (const q of pontos) await p.mouse.move(...(await naTela(p, ...q)), { steps: 6 })
  await p.mouse.up()
}
const onde = async (nome, p = P) => (await cena(p)).tokens.filter((t) => t.nome === nome).map((t) => `${t.x},${t.y}`)[0]

await parte('Mapa pronto', async () => {
  const { buffer } = await mapaDeTeste(P)
  const linha = (...p) => p.map(([x, y]) => ({ x, y }))
  const arquivo = {
    format: 0.3,
    resolution: { map_origin: { x: 0, y: 0 }, map_size: { x: 20, y: 15 }, pixels_per_grid: 70 },
    line_of_sight: [linha([10, 0], [10, 3], [10, 6]), linha([10, 8], [10, 15])],
    portals: [{ position: { x: 10, y: 7 }, bounds: linha([10, 6], [10, 8]), closed: true }],
    lights: [{ position: { x: 15, y: 3 }, range: 4 }],
    image: buffer.toString('base64'),
  }
  await tecla('m')
  await P.getByLabel('Escolher a imagem do mapa').setInputFiles({ name: 'Casa_velha.dd2vtt', mimeType: '', buffer: Buffer.from(JSON.stringify(arquivo)) })
  await esperar(P, 'paredes do arquivo', () => window.mesaTeste.cena.paredes.length === 3)
  const c = await cena()
  conferir(c.grade.tamanho === 70 && c.luzes.length === 1 && c.paredes.filter((p) => p.porta === 'fechada').length === 1, 'grade, porta e luz vieram junto')
  await tecla('p')
  await pausa()
  await foto('mapa-pronto')
  await botao('Luz').click()
  await clicar(P, 350, 875)
  conferir((await cena()).luzes.length === 2, 'um clique põe uma luz')
  await botao('Apagar').click()
  await clicar(P, 350, 875)
  conferir((await cena()).luzes.length === 1, 'apagar tira a luz')
})

await P.evaluate(async () => {
  const s = window.mesaTeste
  const novo = (t) => s.adicionarToken({ nome: t.nome, imagem: null }, t.x, t.y)
  await novo({ nome: 'Ana', x: 245, y: 525 })
  await novo({ nome: 'Monstro', x: 1085, y: 245 })
  s.alterar((c) => {
    Object.assign(c.tokens.find((t) => t.nome === 'Ana'), { dono: 'Ana' })
    c.paredesSeguram = true
  })
})
await esperar(A, 'Ana na mesa dela', () => window.mesaTeste.cena.tokens.length === 2)

await parte('Paredes que seguram', async () => {
  await arrastar(A, [245, 525], [500, 525], [900, 525])
  await pausa(500)
  conferir((await onde('Ana')) === (await onde('Ana', A)) && Number((await onde('Ana')).split(',')[0]) < 700, `a porta fechada segura (${await onde('Ana')})`)
  const [x, y] = (await onde('Ana', A)).split(',').map(Number)
  for (let i = 0; i < 8; i++) await tecla('ArrowRight', A)
  await pausa(300)
  conferir(Number((await onde('Ana')).split(',')[0]) < 700, 'as setas também')
  await alterar("(c) => { c.paredes.find((p) => p.porta).porta = 'aberta' }")
  await pausa(400)
  const [x2, y2] = (await onde('Ana', A)).split(',').map(Number)
  // Pela porta aberta e logo virando a esquina.
  await arrastar(A, [x2, y2], [735, 490], [735, 245])
  await pausa(500)
  conferir((await onde('Ana')) === '735,245' && (await onde('Ana', A)) === '735,245', `passa pela porta aberta e vira a esquina (${x},${y} → ${await onde('Ana')})`)
  await arrastar(P, [735, 245], [245, 525])
  await pausa(300)
  conferir((await onde('Ana')) === '245,525', 'o mestre atravessa')
})

await parte('Parede que o jogador não vê', async () => {
  await alterar("(c) => { c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 1400, a: 1050 }] }; c.paredes.find((p) => p.porta).porta = 'fechada' }")
  await pausa(500)
  await arrastar(A, [245, 525], [800, 525])
  await pausa(900)
  conferir((await onde('Ana')) === (await onde('Ana', A)) && Number((await onde('Ana')).split(',')[0]) < 700, `o token volta para o lugar certo (${await onde('Ana')}; na tela dela ${await onde('Ana', A)})`)
  await alterar("(c) => { c.nevoa = { ligada: false, areas: [] }; Object.assign(c.tokens.find((t) => t.nome === 'Ana'), { x: 245, y: 525 }) }")
})

await parte('Pino que avisa', async () => {
  await tecla('k')
  await clicar(P, 455, 525)
  await P.getByRole('textbox', { name: 'Título' }).fill('Armadilha')
  await P.getByLabel('Me avisar quando um personagem chegar perto').check()
  await P.getByLabel('A que distância, em metros').fill('3')
  await foto('pino')
  await tecla('Escape')
  await esperar(A, 'Ana no lugar', () => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Ana').x === 245)
  await arrastar(A, [245, 525], [245, 700], [245, 805])
  await pausa(300)
  conferir(!(await P.getByText('Ana chegou perto de Armadilha').count()), 'longe, não avisa')
  await arrastar(A, [245, 805], [385, 525])
  await P.getByText('Ana chegou perto de Armadilha').waitFor()
  await foto('pino-aviso')
  conferir((await cena(A)).pinos.length === 0 && !(await A.getByText('Armadilha').count()), 'o jogador não fica sabendo')
})

await parte('Mover só na vez', async () => {
  await botao('Quem está na mesa').click()
  await P.getByLabel('Os jogadores movem os tokens').selectOption('parado')
  await A.getByText('O mestre segurou os tokens').waitFor()
  const antes = await onde('Ana')
  await arrastar(A, [385, 525], [385, 805])
  await pausa(300)
  conferir((await onde('Ana')) === antes, 'segurados, ninguém move')
  await foto('segurados', A)
  await P.getByLabel('Os jogadores movem os tokens').selectOption('vez')
  const vez = (nome) => alterar(`(c) => { const id = (n) => c.tokens.find((t) => t.nome === n).id; c.iniciativa = { rodada: 1, vez: id('${nome}'), ordem: [{ id: id('Ana'), valor: 12 }, { id: id('Monstro'), valor: 10 }] } }`)
  await vez('Monstro')
  await pausa(300)
  // Arrastar um token preso move o mapa.
  await botao('Ver o mapa inteiro', A).click()
  await arrastar(A, [385, 525], [385, 805])
  await pausa(300)
  conferir((await onde('Ana')) === antes, 'fora da vez, não move')
  await vez('Ana')
  await botao('Ver o mapa inteiro', A).click()
  await pausa(300)
  await arrastar(A, [385, 525], [385, 805])
  await pausa(400)
  await foto('na-vez', A)
  conferir((await onde('Ana')) === '385,805', `na vez, move (${await onde('Ana')})`)
  await P.evaluate(() => window.mesaTeste.mudarMovimento('livre'))
  await botao('Ver o mapa inteiro', A).click()
  await alterar('(c) => { c.iniciativa = null }')
})

await parte('Escuro, luz e ver como um jogador', async () => {
  await alterar("(c) => { Object.assign(c, { visaoLigada: true, escuro: true }); c.paredes.find((p) => p.porta).porta = 'aberta'; Object.assign(c.tokens.find((t) => t.nome === 'Ana'), { x: 805, y: 245 }); }")
  await P.evaluate(async () => {
    await window.mesaTeste.adicionarToken({ nome: 'Beto', imagem: null }, 245, 245)
    window.mesaTeste.alterar((c) => { c.tokens.find((t) => t.nome === 'Beto').dono = 'Beto' })
  })
  await esperar(A, 'o monstro iluminado', () => window.mesaTeste.cena.tokens.some((t) => t.nome === 'Monstro') && window.mesaTeste.luzes.length === 1)
  conferir((await cena(A)).luzes.length === 0, 'a lista de luzes não vai para os jogadores')
  await pausa(500)
  await foto('escuro', A)
  await botao('Mais').click()
  await botao('Ver como os jogadores').click()
  const tokens = () => P.locator('[data-token]').evaluateAll((l) => l.map((t) => t.getAttribute('aria-label')).sort().join())
  conferir((await tokens()) === 'Ana,Beto,Monstro', `juntos: ${await tokens()}`)
  await P.getByLabel('Você está vendo como').selectOption('Beto')
  await pausa()
  conferir((await tokens()) === 'Beto', `como o Beto: ${await tokens()}`)
  await P.getByLabel('Você está vendo como').selectOption('Ana')
  await pausa()
  conferir((await tokens()) === 'Ana,Monstro', `como a Ana: ${await tokens()}`)
  await foto('como-ana')
  await botao('Voltar').click()
  await alterar('(c) => { Object.assign(c, { visaoLigada: false, escuro: false }) }')
})

await parte('Telhado', async () => {
  await P.evaluate(async () => {
    await window.mesaTeste.adicionarToken({ nome: 'Telhado', imagem: null }, 350, 350)
    window.mesaTeste.alterar((c) => Object.assign(c.tokens.find((t) => t.nome === 'Telhado'), { tamanho: 4, objeto: true, porCima: true, x: 350, y: 350 }))
  })
  const opaco = (p) => p.locator('[data-token][aria-label=Telhado]').evaluate((t) => Number(getComputedStyle(t).opacity))
  await pausa(500)
  conferir((await opaco(A)) === 1, 'de fora, cobre')
  await alterar("(c) => { Object.assign(c.tokens.find((t) => t.nome === 'Ana'), { x: 385, y: 385 }) }")
  await pausa(600)
  conferir((await opaco(A)) < 0.2, 'de dentro, some')
  await foto('telhado', A)
})

await parte('Mirar', async () => {
  await alterar("(c) => { Object.assign(c.tokens.find((t) => t.nome === 'Monstro'), { pv: { atual: 20, max: 20 } }) }")
  await pausa()
  await clicar(A, 1085, 245)
  await botao('Mirar', A).click()
  await P.getByRole('img', { name: 'Na mira de Ana' }).waitFor()
  await A.getByRole('button', { name: 'Deixar de mirar' }).waitFor()
  await foto('mira', A)
  await tecla('Escape', A)
  await A.evaluate(() => window.mesaTeste.rolar({ tipo: 'expressao', expressao: '5' }))
  await pausa(300)
  await P.evaluate(() => window.mesaTeste.danoRolado || window.mesaTeste.separarDano({ nome: 'Ana', titulo: 'Faca', tokens: [] }, 5))
  await foto('mira-dano')
  await botao('Tirar 5').click()
  await pausa()
  conferir((await cena()).tokens.find((t) => t.nome === 'Monstro').pv.atual === 15, 'o dano vai em quem ela mirava')
})

await parte('Trazer os personagens', async () => {
  await P.evaluate(() => window.mesaTeste.criarCena('Porão'))
  await botao('Trazer os personagens').click()
  await esperar(P, 'dois personagens', () => window.mesaTeste.cena.tokens.length === 2)
  const nomes = (await cena()).tokens.map((t) => `${t.nome} de ${t.dono}`).sort().join()
  conferir(nomes === 'Ana de Ana,Beto de Beto', nomes)
  await foto('trazer')
  await botao('Trazer os personagens').click()
  await P.getByText('Os personagens já estão aqui').waitFor()
  conferir((await cena()).tokens.length === 2 && (await cena(A)).tokens.length === 4, 'não repete, e os jogadores ainda não veem')
  await botao('Mostrar aos jogadores').click()
  await esperar(A, 'a cena nova', () => window.mesaTeste.cena.tokens.length === 2)
})

await parte('Escada entre andares', async () => {
  // Porão ↔ térreo, com um pino em cada um.
  const terreo = await P.evaluate(async () => {
    const s = window.mesaTeste
    const porao = s.cenaId
    const terreo = s.cenas.find((c) => c.id !== porao).id
    const pino = (cena, x, y) => ({ id: `escada${x}`, x, y, titulo: '', texto: '', segredo: '', visivel: false, imagem: null, cena, avisar: null })
    s.alterar((c) => c.pinos.push(pino(terreo, 1500, 900)))
    await s.trocarCena(terreo)
    s.alterar((c) => c.pinos.push(pino(porao, 800, 500)))
    await s.trocarCena(porao)
    return terreo
  })
  await tecla('k')
  await P.locator('[data-pino=escada1500]').click()
  await P.getByRole('button', { name: /^Levar o grupo para/ }).click()
  await esperar(A, 'o térreo', () => window.mesaTeste.cena.tokens.length === 4)
  const { tokens } = await cena()
  const longe = tokens.filter((t) => t.dono).map((t) => Math.round(Math.hypot(t.x - 800, t.y - 500)))
  conferir((await P.evaluate(() => window.mesaTeste.cenaId)) === terreo && longe.length === 2 && longe.every((d) => d < 200), `o grupo chega na escada: ${longe}`)
  conferir(new Set(tokens.map((t) => `${t.x} ${t.y}`)).size === 4, 'ninguém em cima de ninguém')
})

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
