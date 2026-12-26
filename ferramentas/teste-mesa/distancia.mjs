// A distância longe do dedo: na régua, nas áreas e ao arrastar um token, no celular e no computador. E os
// botões "Adicionar", que no celular podem virar só "+".
import { abrirMestre, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const { defaultBrowserType: _, ...celular } = pw.devices['Pixel 7']
const [M, C] = await Promise.all([{ ...celular, viewport: { width: 360, height: 700 } }, {}].map((opcoes) => abrirMestre(navegador, { erros, opcoes })))
const P = M.pagina
const D = C.pagina
for (const p of [P, D]) {
  p.setDefaultTimeout(5000)
  await p.evaluate(() => window.mesaTeste.adicionarToken({ nome: 'Ana', imagem: null }, 525, 525))
}
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const foto = async (nome, p = P, dedo) => {
  if (!process.argv[2]) return
  // Um círculo no lugar do dedo, só para a foto.
  if (dedo) await p.evaluate(([x, y]) => document.body.insertAdjacentHTML('beforeend', `<i id="dedo" style="position:fixed;z-index:99;left:${x - 24}px;top:${y - 24}px;width:48px;height:48px;border-radius:50%;background:#fff8"></i>`), dedo)
  await p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
  if (dedo) await p.evaluate(() => document.querySelector('#dedo').remove())
}
const cdp = await M.contexto.newCDPSession(P)
const toque = (type, ...pontos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pontos.map(([x, y], id) => ({ x, y, id })) })
const rotulo = (p = P) => p.locator('.distancia.propria')
const longe = async (nome, [x, y]) => {
  await P.waitForTimeout(80)
  const r = await rotulo().boundingBox()
  const { width, height } = P.viewportSize()
  conferir(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, `${nome}: cabe na tela`)
  conferir(y - (r.y + r.height) >= 40 || r.x - x >= 40 || x - (r.x + r.width) >= 40, `${nome}: longe do dedo (${await rotulo().innerText()})`.replace('\n', ' '))
}

console.log('Celular')
for (const [ferramenta, forma] of [['Régua'], ['Área', 'Círculo'], ['Área', 'Cone'], ['Área', 'Linha']]) {
  await botao('Ferramentas').tap()
  await botao(ferramenta).tap()
  if (forma) await botao(forma).tap()
  await toque('touchStart', [180, 300])
  for (const [i, ponto] of [[90, 260], [355, 330], [5, 330], [180, 90], [340, 60], [230, 240]].entries()) {
    await toque('touchMove', ponto)
    await longe(`${forma ?? ferramenta} em ${ponto}`, ponto)
    if (i === 5) await foto(`distancia-${forma ?? ferramenta}`, P, ponto)
  }
  await toque('touchEnd')
  await P.waitForTimeout(80)
  conferir((await rotulo().count()) === (forma ? 0 : 1), `${forma ?? ferramenta}: ao soltar ${forma ? 'some' : 'continua'}`)
  await P.keyboard.press('Escape')
  // A área pronta fica no caminho do próximo toque.
  await P.evaluate(() => window.mesaTeste.alterar((c) => (c.efeitos = [])))
}
{
  const t = await P.locator('[data-token][aria-label=Ana]').boundingBox()
  const [x, y] = [t.x + t.width / 2, t.y + t.height / 2]
  await toque('touchStart', [x, y])
  await toque('touchMove', [x + 10, y - 30])
  await toque('touchMove', [x - 40, y - 80])
  await longe('Token', [x - 40, y - 80])
  await foto('distancia-token', P, [x - 40, y - 80])
  await toque('touchEnd')
  await P.waitForTimeout(80)
  conferir(!(await rotulo().count()), 'Token: ao soltar some')
}

console.log('Computador')
await D.keyboard.press('r')
await D.mouse.move(500, 400)
await D.mouse.down()
await D.mouse.move(700, 400)
await D.waitForTimeout(80)
const r = await rotulo(D).boundingBox()
conferir(r.x > 700 && r.x < 720 && r.y < 400 && r.y > 350, 'ao lado do ponteiro, como antes')
await foto('distancia-computador', D)
await D.mouse.up()
await D.keyboard.press('Escape')

console.log('Adicionar')
for (const [p, celular] of [[P, true], [D, false]]) {
  if (celular) await botao('Ferramentas').tap()
  await botao('Token', p).click()
  await foto(`adicionar-token-${celular ? 'celular' : 'computador'}`, p)
  await botao('Ameaças dos livros', p).click()
  const por = p.getByRole('button', { name: /^Adicionar .* à mesa$/ }).first()
  await por.waitFor()
  conferir((await por.locator('.nome').isVisible()) === !celular, celular ? 'no celular, só o "+"' : 'no computador, "Adicionar"')
  await foto(`adicionar-ameaca-${celular ? 'celular' : 'computador'}`, p)
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await p.locator('[data-token][aria-label=Ana]').click()
  await p.waitForTimeout(100)
  const cortados = await p.evaluate(() => [...document.querySelectorAll('button, label.arquivo')].filter((e) => /Adicionar/.test(e.textContent) && e.offsetWidth && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > 50)).map((e) => e.textContent.trim()))
  conferir(!cortados.length, `os botões cabem numa linha ${cortados}`)
  await foto(`adicionar-cartao-${celular ? 'celular' : 'computador'}`, p)
}

console.log(erros.length ? `Erros no console:\n${erros.join('\n')}` : 'Sem erros no console')
await navegador.close()
if (falhas.length || erros.length) {
  console.log(`${falhas.length} falha(s)`)
  process.exit(1)
}
console.log('Tudo certo')
process.exit(0)
