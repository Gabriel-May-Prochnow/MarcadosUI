// Ameaças prontas e a ordem de iniciativa no alto: mestre no computador, uma jogadora no computador e
// outra no celular. Com uma pasta como argumento, guarda as telas.
import { abrirJogador, abrirMestre, playwright } from './apoio.mjs'

const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const pasta = process.argv[2]
const foto = (p, nome) => pasta && p.screenshot({ path: `${pasta}/${nome}.png` })
const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: 2 } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina
const C = (await abrirJogador(navegador, m.codigo, 'Bia', { erros, opcoes: { ...pw.devices['Pixel 7'] } })).pagina
for (const p of [P, A, C]) p.setDefaultTimeout(5000)
const cena = (p = P) => p.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const pausa = (ms = 300) => P.waitForTimeout(ms)
const figuras = (p) => p.locator('.faixa .figura')
/** O que passa da tela, para os lados. */
const fora = (p) => p.evaluate(() => [...document.querySelectorAll('.faixa, .faixa .placa, .faixa .placa button')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth }).length)
/** A ordem no alto embaixo de outra coisa aberta? */
const cobre = (p, seletor) =>
  p.evaluate((s) => {
    const caixas = [...document.querySelectorAll('.faixa .placa, .faixa ol')].map((e) => e.getBoundingClientRect())
    return [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return caixas.some((c) => r.width && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top) })
  }, seletor)

await P.evaluate(async () => {
  const s = window.mesaTeste
  for (const [nome, x] of [['Ana', 245], ['Bia', 385]]) await s.adicionarToken({ nome }, x, 525)
  s.alterar((c) => c.tokens.forEach((t) => (t.dono = t.nome)))
})

console.log('Ameaças')
await P.keyboard.press('t')
if (!(await botao('Ameaças dos livros').count())) await botao('Token').click()
await botao('Ameaças dos livros').click()
await P.getByLabel('Procurar ameaça').fill('zumbi de sangue')
await foto(P, 'ameacas')
await P.getByRole('button', { name: /^Zumbi de Sangue VD/ }).click()
await P.getByText('2d20+5, 1d6+5 corte').waitFor()
await foto(P, 'ameacas-aberta')
await botao('Adicionar Zumbi de Sangue à mesa').click()
await botao('Adicionar Zumbi de Sangue à mesa').click()
await P.getByLabel('Entra escondida dos jogadores').check()
await P.getByLabel('Procurar ameaça').fill('aberracao de carne')
await botao('Adicionar Aberração de Carne à mesa').click()
await pausa()
await P.keyboard.press('Escape')
let c = await cena()
const de = (nome) => c.tokens.find((t) => t.nome === nome)
const z = de('Zumbi de Sangue')
conferir(z?.pv.max === 45 && z.defesa === 17 && z.acoes[0].dano === '1d6+5' && z.acoes[0].teste.dados === 2 && z.acoes[0].teste.bonus === 5, 'entra com PV, defesa e ataque')
conferir(!!de('Zumbi de Sangue 2'), 'a segunda vem numerada')
conferir(de('Aberração de Carne')?.tamanho === 2 && de('Aberração de Carne').oculto, 'criatura grande, escondida')
conferir(c.iniciativa.ordem.length === 3 && c.iniciativa.ordem.every((o) => o.valor !== null), 'já na iniciativa, com valor')
conferir(!/Aberração|ameaca":"|"defesa":\d/.test(JSON.stringify(await cena(A))), 'a jogadora não recebe a escondida nem os números')

console.log('Ordem no alto')
await P.keyboard.press('i')
await P.getByLabel('Adicionar à iniciativa').selectOption('todos')
for (const [nome, v] of [['Ana', 40], ['Bia', 39]]) {
  await P.getByLabel(`Iniciativa de ${nome}`).fill(String(v))
  await P.keyboard.press('Tab')
}
await P.keyboard.press('Escape')
await botao('Começar').click()
await pausa(500)
conferir((await figuras(P).count()) === 5 && (await figuras(A).count()) === 4, 'mestre vê 5 figuras; a jogadora, 4')
for (const [p, nome] of [[P, 'mestre'], [A, 'jogadora'], [C, 'celular']]) {
  const caixa = await p.locator('.faixa').boundingBox()
  conferir(caixa.y < 120 && !(await fora(p)), `no alto e dentro da tela (${nome})`)
  conferir((await p.locator('.faixa [aria-current]').getAttribute('title')) === 'Ana' && (await p.locator('.faixa').getByText('Vez de Ana').count()) === 1, `vez da Ana (${nome})`)
  conferir(!(await cobre(p, '.barra, .avisos > *')), `nada por cima (${nome})`)
}
await foto(P, 'ordem-mestre')
await foto(A, 'ordem-jogadora')
await foto(C, 'ordem-celular')
await botao('Próximo').click()
await pausa(500)
conferir((await C.locator('.faixa [aria-current]').getAttribute('title')) === 'Bia' && (await C.getByRole('region', { name: 'Sua vez' }).count()) === 1, 'a vez passa no celular')
await foto(C, 'ordem-celular-vez')

console.log('Cartão da criatura')
await P.evaluate(() => document.querySelector('[data-token][aria-label="Zumbi de Sangue"]')?.focus())
await P.locator('[data-token][aria-label="Zumbi de Sangue"]').click()
await P.getByText('Testes e resistências').click()
await P.getByRole('button', { name: /^Fortitude/ }).click()
await pausa()
conferir(await P.locator('.rolagens').getByText('Fortitude').count(), 'rola o teste pelo cartão')
conferir(!(await cobre(P, '.cartao-mesa')), 'o cartão não cobre a ordem')
await foto(P, 'cartao-ameaca')
await P.keyboard.press('Escape')

console.log('Muita gente')
await P.evaluate(async () => {
  const s = window.mesaTeste
  const ids = []
  for (let i = 0; i < 20; i++) ids.push(await s.adicionarToken({ nome: `Capanga ${i}` }, 700, 700))
  s.porNaOrdem(ids)
  s.rolarIniciativas()
  s.alterar((c) => (c.iniciativa.vez = c.iniciativa.ordem.at(-1).id))
})
await pausa(900)
for (const [p, nome] of [[P, 'mestre'], [C, 'celular']]) {
  const vista = await p.evaluate(() => { const l = document.querySelector('.faixa ol').getBoundingClientRect(), a = document.querySelector('.faixa [aria-current]').getBoundingClientRect(); return a.left >= l.left - 1 && a.right <= l.right + 1 })
  conferir(vista && !(await fora(p)), `25 na ordem: quem é a vez aparece (${nome})`)
}
await foto(P, 'ordem-cheia')

conferir(!erros.length, `sem erros na página ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `${falhas.length} falhas` : 'Tudo certo')
process.exit(falhas.length ? 1 : 0)
