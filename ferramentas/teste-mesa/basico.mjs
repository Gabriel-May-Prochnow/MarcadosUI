// Caminho principal: mapa, token, dois jogadores, mover dos dois lados.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const m = await abrirMestre(navegador, { erros })
const arquivo = await mapaDeTeste(m.pagina)
await m.pagina.evaluate(async (b64) => {
  const s = window.mesaTeste
  const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
  await s.usarMapa(await s.guardarNaBiblioteca(blob, 'Mapa', 'mapa'))
  const id = await s.adicionarToken({ nome: 'Ana' }, 300, 300)
  s.alterar((c) => (c.tokens.find((t) => t.id === id).dono = 'Ana'))
}, arquivo.buffer.toString('base64'))
const [a, b] = await Promise.all(['Ana', 'Beto'].map((n) => abrirJogador(navegador, m.codigo, n, { erros })))
for (const j of [a, b]) await esperar(j.pagina, 'mapa na tela do jogador', () => document.querySelector('img.fundo')?.naturalWidth === 1400)
await a.pagina.evaluate(() => {
  const s = window.mesaTeste
  const t = s.cena.tokens[0]
  s.arrastar(t.id, 800, 500)
  s.soltar(t.id)
})
const la = await a.pagina.evaluate(() => ({ x: window.mesaTeste.cena.tokens[0].x, y: window.mesaTeste.cena.tokens[0].y }))
for (const p of [m.pagina, b.pagina]) await esperar(p, 'token no lugar novo', (q) => window.mesaTeste.cena.tokens[0].x === q.x && window.mesaTeste.cena.tokens[0].y === q.y, la)
if (await b.pagina.evaluate(() => window.mesaTeste.podeMover(window.mesaTeste.cena.tokens[0]))) throw new Error('Beto não deveria mover a Ana')
if (erros.length) throw new Error(erros.join('\n'))
console.log('basico: ok')
await navegador.close()
