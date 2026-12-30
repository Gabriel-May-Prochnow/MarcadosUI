// As condições em cada token (um selo para cada, sem nomes à vista) e a colinha: painel da mesa, cartão do token e
// ficha. Uso: SITE=... PLAYWRIGHT=... node ferramentas/teste-mesa/condicoes.mjs [pasta das fotos]
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const pasta = process.argv[2]
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}
const m = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: pasta ? 2 : 1 } })
const P = m.pagina
const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros, opcoes: { ...pw.devices['Pixel 7'] } })).pagina
for (const p of [P, A]) p.setDefaultTimeout(6000)
const foto = async (p, nome) => pasta && (await p.waitForTimeout(400), await p.screenshot({ path: `${pasta}/${nome}.png` }))
const naTela = (p, id) =>
  p.evaluate((id) => {
    const r = document.querySelector(`[data-token=${id}]`).getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }, id)
const selos = (p, id) => p.locator(`[data-token=${id}] [data-condicao]`).evaluateAll((l) => l.map((x) => x.dataset.condicao).join())

await P.keyboard.press('m')
await P.getByLabel('Escolher a imagem do mapa').setInputFiles(await mapaDeTeste(P))
await esperar(P, 'o mapa chegou', () => window.mesaTeste.cena.mapa)
await P.keyboard.press('Escape')
await P.evaluate(async () => {
  const s = window.mesaTeste
  s.alterar((c) => Object.assign(c.grade, { tamanho: 70, x: 0, y: 0 }))
  await s.adicionarToken({ nome: 'Modelo' }, 385, 525)
  const modelo = JSON.parse(JSON.stringify(s.cena.tokens[0]))
  const token = (id, nome, col, mais) => ({ ...modelo, id, nome, x: 35 + 70 * col, y: 525, ...mais })
  s.alterar((c) => {
    c.tokens = [
      token('ana', 'Ana', 6, { dono: 'Ana', condicoes: ['caido', 'abalado', 'sangrando', 'lento', 'cego', 'fatigado'], cor: '#4f9dde' }),
      token('beto', 'Beto', 8, { condicoes: ['agarrado'], cor: '#52b788' }),
      token('z1', 'Zumbi', 10, { condicoes: ['em-chamas', 'Marcado pelo culto'], cor: '#c77dff', pv: { atual: 4, max: 20 } }),
      token('vulto', 'Vulto', 12, { condicoes: ['petrificado'], oculto: true }),
      token('livre', 'Dora', 14, {}),
    ]
  })
})
await esperar(A, 'os tokens chegaram', () => window.mesaTeste.cena.tokens.length === 4)

console.log('Selos nos tokens')
conferir((await selos(P, 'ana')) === 'caido,abalado,sangrando,lento,cego,fatigado', 'todas as condições, cada uma com o selo dela')
conferir((await selos(A, 'ana')) === (await selos(P, 'ana')), 'o jogador vê os mesmos')
conferir((await selos(P, 'livre')) === '', 'quem não tem condição fica limpo')
conferir(!(await P.locator('[data-token=ana] .por-extenso').isVisible()), 'os nomes ficam guardados')
await foto(P, '1-tokens')
await P.mouse.move(...(await naTela(P, 'ana')))
conferir(await P.locator('[data-token=ana] .por-extenso').isVisible(), 'e aparecem ao passar o mouse')
conferir((await P.locator('[data-token=z1] .machucado').count()) === 1 && (await selos(P, 'z1')) === 'em-chamas,Marcado pelo culto', 'machucado continua só como a gota')
await P.mouse.move(5, 700)

for (let i = 0; i < 12; i++) await P.mouse.wheel(0, 300)
await esperar(P, 'o mapa ficou longe', () => document.querySelector('.mapa.de-longe'))
conferir((await P.locator('[data-token=ana] .quantas').innerText()) === '6' && !(await P.locator('[data-token=ana] .selos').isVisible()), 'de longe, fica só quantas são')
await foto(P, '7-de-longe')
await P.getByRole('button', { name: 'Ver o mapa inteiro' }).click()
await esperar(P, 'o mapa voltou', () => !document.querySelector('.mapa.de-longe'))

console.log('Colinha na mesa')
await P.keyboard.press('c')
const painel = P.getByRole('region', { name: 'Condições' })
await painel.getByText('Valendo agora').waitFor()
conferir((await painel.locator('.quem').allTextContents()).includes('Vulto'), 'o mestre vê também quem está escondido')
await foto(P, '2-colinha-mestre')
await painel.getByLabel('Procurar condição').fill('caido')
conferir((await painel.locator('li strong').first().textContent()) === 'Caído', 'a busca acha sem acento')
await painel.getByLabel('Procurar condição').fill('')
await painel.getByRole('button', { name: 'Medo' }).click()
conferir((await painel.locator('li strong').allTextContents()).join() === 'Abalado,Apavorado', 'e filtra por tipo')
await painel.getByRole('button', { name: 'Fechar o painel' }).click()

if (pasta) {
  await P.setViewportSize({ width: 1280, height: 4600 })
  await P.keyboard.press('c')
  await foto(P, '8-todas')
  await P.keyboard.press('c')
  await P.setViewportSize({ width: 1280, height: 800 })
  await P.getByRole('button', { name: 'Ver o mapa inteiro' }).click()
  await P.waitForTimeout(400)
}

console.log('Cartão do token')
await P.mouse.click(...(await naTela(P, 'beto')))
await P.getByRole('button', { name: 'Agarrado', exact: true }).click()
await P.getByRole('note', { name: 'Agarrado' }).waitFor()
await foto(P, '3-cartao-mestre')
conferir((await selos(P, 'beto')) === 'agarrado', 'tocar no nome explica, sem tirar')
await P.getByLabel(/^Nova condição/).fill('pasmo')
await P.getByRole('button', { name: 'Tirar Agarrado' }).click()
conferir((await selos(P, 'beto')) === '', 'o X tira')
conferir(await P.getByRole('note', { name: 'Pasmo' }).isVisible(), 'ao escolher uma para adicionar, já aparece o que ela faz')
await P.keyboard.press('Escape')

console.log('No celular')
const larguras = await A.evaluate(() => {
  const [e, d] = ['.barra.esquerda', '.barra.direita'].map((s) => document.querySelector(s).getBoundingClientRect())
  return { cabe: e.right <= d.left && d.right <= innerWidth, e: e.right, d: d.left }
})
conferir(larguras.cabe, `os botões cabem (${JSON.stringify(larguras)})`)
for (const [largura, desenho] of [[360, false], [360, true], [390, true], [412, true]]) {
  await P.evaluate((d) => window.mesaTeste.mudarJogadoresDesenham?.(d), desenho)
  await A.setViewportSize({ width: largura, height: 740 })
  await A.waitForTimeout(300)
  const c = await A.evaluate(() => {
    const [e, d] = ['.barra.esquerda', '.barra.direita'].map((s) => document.querySelector(s).getBoundingClientRect())
    return { botoes: document.querySelectorAll('.barra .botao').length, folga: Math.round(d.left - e.right) }
  })
  conferir(c.folga >= 0, `com ${largura} de largura${desenho ? ' e desenho' : ''}: ${JSON.stringify(c)}`)
}
await A.setViewportSize({ width: 412, height: 839 })
await foto(A, '4-celular')
await A.getByRole('button', { name: 'Condições', exact: true }).tap()
const doJogador = A.getByRole('region', { name: 'Condições' })
await doJogador.getByText('Valendo agora').waitFor()
conferir(!(await doJogador.textContent()).includes('Vulto') && !(await A.evaluate(() => JSON.stringify(window.mesaTeste.cena).includes('petrificado'))), 'o jogador não fica sabendo do escondido')
await foto(A, '5-colinha-celular')
await doJogador.getByRole('button', { name: 'Fechar o painel' }).tap()
await A.touchscreen.tap(...(await naTela(A, 'ana')))
await A.getByRole('button', { name: 'Sangrando', exact: true }).tap()
await A.getByRole('note', { name: 'Sangrando' }).waitFor()
await foto(A, '6-cartao-celular')
conferir(!(await A.locator('[data-token=ana] .por-extenso').isVisible()), 'com o cartão aberto, os nomes não se repetem no mapa')
await A.getByRole('button', { name: 'Colinha', exact: true }).tap()
await A.getByRole('dialog').getByText('Vulnerável', { exact: true }).waitFor()
conferir(true, 'do cartão também se chega à colinha inteira')

conferir(!erros.length, `sem erros na página ${erros.join(' | ')}`)
await navegador.close()
console.log(falhas.length ? `\n${falhas.length} falha(s)` : '\nTudo certo')
process.exit(falhas.length ? 1 : 0)
