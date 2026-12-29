// Apontar (clique marca, arrastar deixa rastro) e virar a imagem dos tokens, no mestre, num jogador no
// computador e em outro no celular. Com uma pasta no fim da linha, guarda as fotos nela.
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const { defaultBrowserType: _, ...celular } = pw.devices['Pixel 7']
const M = await abrirMestre(navegador, { erros })
const P = M.pagina
const [A, B] = (await Promise.all([abrirJogador(navegador, M.codigo, 'Ana', { erros }), abrirJogador(navegador, M.codigo, 'Beto', { erros, opcoes: { ...celular, viewport: { width: 360, height: 700 } } })])).map((j) => j.pagina)
for (const p of [P, A, B]) p.setDefaultTimeout(8000)
const foto = (nome, p) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const botao = (nome, p) => p.getByRole('button', { name: nome, exact: true })

// Uma seta: dá para ver para que lado está virada.
const seta = await P.evaluate(() => {
  const c = Object.assign(document.createElement('canvas'), { width: 200, height: 200 })
  const g = c.getContext('2d')
  g.fillStyle = '#26415f'
  g.fillRect(0, 0, 200, 200)
  g.fillStyle = '#ffd166'
  g.beginPath()
  for (const [x, y] of [[30, 80], [110, 80], [110, 45], [175, 100], [110, 155], [110, 120], [30, 120]]) g.lineTo(x, y)
  g.fill()
  g.fillRect(30, 40, 30, 40)
  return c.toDataURL('image/png').split(',')[1]
})
const mapa = await mapaDeTeste(P)
const [ana, orc] = await P.evaluate(
  async ([mapa, seta]) => {
    const s = window.mesaTeste
    const arquivo = (b64, nome) => new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], nome, { type: 'image/png' })
    await s.usarMapa(await s.guardarNaBiblioteca(arquivo(mapa, 'mapa.png'), 'mapa', 'mapa'))
    const { hash } = await s.guardarNaBiblioteca(arquivo(seta, 'seta.png'), 'seta', 'token')
    const ana = await s.adicionarToken({ nome: 'Ana', imagem: hash, mais: { dono: 'Ana' } }, 385, 385)
    const orc = await s.adicionarToken({ nome: 'Orc', imagem: hash, mais: { jogadorMove: false } }, 805, 525)
    return [ana, orc]
  },
  [mapa.buffer.toString('base64'), seta],
)
for (const p of [A, B]) await esperar(p, 'tokens com imagem', () => document.querySelectorAll('[data-token] img').length === 2)

/** Ponto do mapa → ponto da tela. */
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const m = document.querySelector('.mapa')
    const r = m.getBoundingClientRect()
    const z = r.width / m.offsetWidth
    return [r.left + x * z, r.top + y * z]
  }, [x, y])

console.log('Marcar um lugar')
await P.keyboard.press('x')
await P.mouse.click(...(await naTela(P, 700, 700)))
for (const [p, quem] of [[P, 'mestre'], [A, 'Ana'], [B, 'Beto']]) {
  await esperar(p, `sinal para ${quem}`, () => document.querySelector('.sinal .quem')?.textContent === 'Mestre')
  const { left, top } = await p.evaluate(() => ({ left: parseFloat(document.querySelector('.sinal').style.left), top: parseFloat(document.querySelector('.sinal').style.top) }))
  conferir(Math.hypot(left - 700, top - 700) < 4, `o sinal aparece no lugar certo para ${quem}`)
}
await A.waitForTimeout(250)
await foto('ping-computador', A)
await foto('ping-celular', B)
conferir(!(await P.evaluate(() => window.mesaTeste.rastros.length)), 'um clique não deixa rastro')
await P.mouse.click(...(await naTela(P, 805, 525)))
await esperar(P, 'sinal em cima do token', () => document.querySelectorAll('.sinal').length === 2)
conferir(!(await P.locator('.token.selecionado').count()), 'marcar em cima de um token não abre o cartão dele')

console.log('Rastro')
await botao('Apontar', A).click()
const voltas = async (p, soltar = true) => {
  for (let i = 0; i <= 30; i++) {
    const [x, y] = await naTela(p, 650 + 200 * Math.cos(i / 5), 600 + 130 * Math.sin(i / 5))
    await p.mouse.move(x, y)
    if (!i) await p.mouse.down()
    await p.waitForTimeout(15)
  }
  if (soltar) await p.mouse.up()
}
await voltas(A, false)
for (const [p, quem] of [[P, 'mestre'], [A, 'a própria Ana'], [B, 'Beto']]) {
  await esperar(p, `rastro para ${quem}`, () => document.querySelectorAll('.rastros line').length > 3)
  const n = await p.evaluate(() => document.querySelectorAll('.rastros circle').length)
  conferir(n === 1, `${quem} vê o rastro e o ponteiro`)
}
await voltas(A, false)
await Promise.all([foto('rastro-mestre', P), foto('rastro-celular', B)])
await A.waitForTimeout(3600)
conferir((await B.locator('.rastros circle').count()) === 1, 'com o ponteiro parado, ele continua na tela dos outros')
conferir((await B.locator('.rastros line').count()) <= 1, 'e o rastro já sumiu')
const cor = (p, sel) => p.evaluate((sel) => getComputedStyle(document.querySelector(sel)).getPropertyValue('--cor'), sel)
conferir((await cor(P, '.rastros g')) === (await cor(B, '.rastros g')) && (await cor(P, '.rastros g')) === (await cor(A, '.rastros g')), 'a cor da Ana é a mesma em todas as telas')
await A.mouse.up()
for (const p of [P, A, B]) await esperar(p, 'rastro sumir ao soltar', () => !document.querySelector('.rastros'), null, 3000)
conferir(true, 'ao soltar, some para todos')

console.log('Celular')
const cdp = await B.context().newCDPSession(B)
const toque = (type, ...pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ x, y, id })) })
await botao('Apontar', B).tap()
await foto('ferramenta-celular', B)
await P.waitForFunction(() => !window.mesaTeste.sinais.length)
await toque('touchStart', [180, 330])
await toque('touchMove', [184, 333])
await toque('touchEnd')
await esperar(P, 'toque do celular vira sinal', () => window.mesaTeste.sinais.some((s) => s.nome === 'Beto'))
conferir(!(await P.evaluate(() => window.mesaTeste.rastros.length)), 'um toque tremido ainda é um sinal, não um rastro')
await toque('touchStart', [120, 330])
for (let x = 130; x < 240; x += 10) await toque('touchMove', [x, 330])
await esperar(P, 'rastro do celular', () => window.mesaTeste.rastros.some((r) => r.nome === 'Beto'))
await toque('touchStart', [230, 330], [100, 400])
await esperar(P, 'dois dedos param de apontar', () => !window.mesaTeste.rastros.length, null, 3000)
await toque('touchEnd')
conferir(true, 'dois dedos param de apontar e movem o mapa')
// O caso mais cheio: com personagem e com o desenho liberado.
await P.evaluate(() => (window.mesaTeste.jogadoresDesenham = true, window.mesaTeste.alterar((c) => (c.tokens[1].dono = 'Beto'))))
await botao('Achar meu personagem', B).waitFor()
await B.waitForTimeout(200)
await foto('barras-celular', B)
const larguraBarras = await B.evaluate(() => [...document.querySelectorAll('.barra')].map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right]))
conferir(larguraBarras[0][1] <= larguraBarras[1][0] && larguraBarras[1][1] <= 360, `os botões cabem no celular ${JSON.stringify(larguraBarras)}`)

console.log('Cena em preparo e mesa pausada')
await P.evaluate(() => window.mesaTeste.pausar(true))
await P.evaluate(() => (window.mesaTeste.riscar(100, 100), window.mesaTeste.riscar(200, 200)))
await A.waitForTimeout(400)
conferir(!(await A.evaluate(() => window.mesaTeste.rastros.length)), 'com a mesa pausada, o rastro do mestre não sai')
await P.evaluate(() => (window.mesaTeste.pararRastro(), window.mesaTeste.pausar(false)))

console.log('Virar')
for (const p of [P, A]) await p.keyboard.press('Escape')
await B.locator('.dica button').tap()
const virada = (p, id) => p.evaluate((id) => document.querySelector(`[data-token="${id}"] img`).style.transform, id)
const espera = async (id, valor, oque) => {
  for (const p of [P, A, B]) await esperar(p, oque, ([id, v]) => document.querySelector(`[data-token="${id}"] img`)?.style.transform === v, [id, valor])
  conferir(true, oque)
}
await P.locator(`[data-token="${orc}"]`).click()
await foto('virar-mestre', P)
await botao('Virar na horizontal', P).click()
await espera(orc, 'scale(-1, 1)', 'o mestre vira o Orc e todos veem')
await foto('virado-mestre', P)
await P.keyboard.press('Shift+V')
await espera(orc, 'scale(-1, -1)', 'Shift+V vira de cima para baixo')
await P.keyboard.press('Control+z')
await espera(orc, 'scale(-1, 1)', 'Desfazer volta')
await A.locator(`[data-token="${ana}"]`).click()
await foto('virar-jogador', A)
await botao('Virar na horizontal', A).click()
await espera(ana, 'scale(-1, 1)', 'a Ana vira o personagem dela e todos veem')
await A.keyboard.press('Shift+F')
await espera(ana, '', 'Shift+F desvira')
await A.locator(`[data-token="${orc}"]`).click()
conferir(!(await botao('Virar na horizontal', A).count()), 'a Ana não tem o botão no Orc')
await A.evaluate((id) => window.mesaTeste.ligacao.enviar({ t: 'virar', id, eixo: 'vertical' }), orc)
await A.waitForTimeout(400)
conferir((await virada(P, orc)) === 'scale(-1, 1)', 'e o mestre recusa se ela pedir mesmo assim')
await P.keyboard.press('Escape')
await P.evaluate(() => window.mesaTeste.alterar((c) => (c.tokens[0].angulo = 90)))
await P.locator(`[data-token="${ana}"]`).click({ modifiers: ['Shift'] })
await P.locator(`[data-token="${orc}"]`).click({ modifiers: ['Shift'] })
await botao('Virar na horizontal', P).click()
await espera(ana, 'rotate(270deg) scale(-1, 1)', 'vários de uma vez, também com a imagem girada')
await espera(orc, '', 'e o Orc volta ao normal')

console.log('Barra do mestre')
await P.keyboard.press('Escape')
for (const width of [1000, 1100, 1219, 1220, 1280, 1330, 1400, 1401]) {
  await P.setViewportSize({ width, height: 700 })
  await P.waitForTimeout(150)
  const b = await P.evaluate(() => [...document.querySelectorAll('.barra')].map((b) => b.getBoundingClientRect()).map((r) => [r.left, r.right]))
  conferir(b[0][1] <= b[1][0] && b[1][1] <= width, `cabe em ${width} px ${JSON.stringify(b)}`)
  await foto(`barra-${width}`, P)
}

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
