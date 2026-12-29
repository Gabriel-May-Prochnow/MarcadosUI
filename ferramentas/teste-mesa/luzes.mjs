// Luz dos tokens: tipos prontos, ajuste, lista editada, facho que aponta, e o jogador que acende e apaga.
// Mestre no computador, um jogador no celular e outro no computador. Com uma pasta no fim da linha, guarda as fotos.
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
const M = await abrirMestre(navegador, { erros, opcoes: { deviceScaleFactor: 2 } })
const P = M.pagina
const [A, B] = (
  await Promise.all([
    abrirJogador(navegador, M.codigo, 'Ana', { erros, opcoes: { ...celular, viewport: { width: 390, height: 780 } } }),
    abrirJogador(navegador, M.codigo, 'Beto', { erros, opcoes: { deviceScaleFactor: 2 } }),
  ])
).map((j) => j.pagina)
for (const p of [P, A, B]) p.setDefaultTimeout(8000)
const foto = (nome, p) => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${nome}.png` })
const botao = (nome, p = P) => p.getByRole('button', { name: nome, exact: true })
const pausa = (ms = 500) => P.waitForTimeout(ms)
const dado = (p, id) => p.evaluate((id) => JSON.parse(JSON.stringify(window.mesaTeste.cena.tokens.find((t) => t.id === id) ?? null)), id)
const naTela = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const m = document.querySelector('.area > .mapa')
    const r = m.getBoundingClientRect()
    const z = r.width / m.offsetWidth
    return [r.left + x * z, r.top + y * z]
  }, [x, y])
async function arrastar(p, de, ate) {
  await p.mouse.move(...(await naTela(p, ...de)))
  await p.mouse.down()
  await p.mouse.move(...(await naTela(p, ...ate)), { steps: 8 })
  await p.mouse.up()
}
/** Quanto de preto há por cima desse ponto do mapa, de 0 a 255, na tela da pessoa. */
const escuro = (p, x, y) =>
  p.evaluate(([x, y]) => {
    const f = document.querySelector('[data-camada=visao] > *')
    const { largura, altura } = window.mesaTeste.cena.mapa
    const g = Object.assign(document.createElement('canvas'), { width: largura, height: altura }).getContext('2d')
    g.drawImage(f, -4, -4, largura + 8, altura + 8)
    return g.getImageData(x, y, 1, 1).data[3]
  }, [x, y])

const mapa = await mapaDeTeste(P)
const [ana, beto] = await P.evaluate(async (mapa) => {
  const s = window.mesaTeste
  const arquivo = new File([Uint8Array.from(atob(mapa), (c) => c.charCodeAt(0))], 'mapa.png', { type: 'image/png' })
  await s.usarMapa(await s.guardarNaBiblioteca(arquivo, 'mapa', 'mapa'))
  const ana = await s.adicionarToken({ nome: 'Ana', imagem: null, mais: { dono: 'Ana' } }, 385, 525)
  const beto = await s.adicionarToken({ nome: 'Beto', imagem: null, mais: { dono: 'Beto' } }, 1015, 525)
  return [ana, beto]
}, mapa.buffer.toString('base64'))
for (const p of [A, B]) await esperar(p, 'tokens', () => document.querySelectorAll('[data-token]').length === 2)
const ficha = (nome, p = P) => p.locator('[data-token]').and(p.getByLabel(nome, { exact: true }))

console.log('O mestre dá a luz')
await ficha('Ana').click()
conferir(!(await P.getByLabel('Emite luz').isChecked()), 'o token começa sem luz')
await P.getByLabel('Emite luz').check()
let t = await dado(P, ana)
conferir(t.luz === 18 && t.fonte.nome === 'Lanterna' && t.fonte.abertura === 60, 'marcar "Emite luz" já dá uma lanterna')
await botao('Deixar o mapa escuro').click()
await esperar(A, 'escuro', () => document.querySelector('[data-camada=visao] > *'))
await pausa()
conferir((await escuro(A, 600, 525)) < 40, 'Ana vê à direita, para onde a lanterna aponta')
conferir((await escuro(A, 150, 525)) > 200, 'e não vê atrás dela')
await foto('mestre-lanterna', P)
await P.getByLabel('Tipo de luz').selectOption({ label: 'Lamparina' })
await pausa()
conferir((await dado(P, ana)).luz === 6 && (await escuro(A, 250, 525)) < 40, 'a lamparina ilumina em volta')
await P.getByLabel('Tipo de luz').selectOption({ label: 'Lanterna' })

console.log('O que cada jogador recebe')
await pausa()
const [minha, outra] = [await dado(A, ana), await dado(B, ana)]
conferir(minha.fonte.nome === 'Lanterna', 'a dona sabe o que leva')
conferir(!outra || (outra.fonte.nome === '' && outra.fonte.tipo === null), 'o outro jogador vê a luz, sem saber o nome')

console.log('A jogadora no celular')
await ficha('Ana', A).tap()
await foto('jogador-cartao', A)
await botao('Apagar: Lanterna', A).tap()
await esperar(P, 'a luz apagar no mestre', (id) => window.mesaTeste.cena.tokens.find((t) => t.id === id).luz === null, ana)
await pausa()
conferir((await dado(P, ana)).fonte.metros === 18, 'apagada, ela continua com a lanterna')
conferir((await escuro(A, 600, 525)) > 130, 'apagada, fica tudo escuro')
const apagada = await dado(B, ana)
conferir(!apagada || !apagada.fonte, 'o outro jogador não sabe da lanterna apagada')
await botao('Acender: Lanterna', A).tap()
await esperar(P, 'acender', (id) => window.mesaTeste.cena.tokens.find((t) => t.id === id).luz === 18, ana)
await A.evaluate((id) => window.mesaTeste.enviar?.({ t: 'luz', id, acesa: false }), beto).catch(() => {})

console.log('Apontar')
await pausa()
const bola = await A.locator('[data-facho]').first().boundingBox()
conferir(!!bola, 'a bolinha aparece para quem leva a lanterna')
// O token encaixa na grade ao entrar: o lugar dele é o do mapa.
const lugar = await dado(P, ana)
const [cx, cy] = await naTela(A, lugar.x, lugar.y)
// Um pouco fora da bolinha: o dedo não é exato.
await A.mouse.move(bola.x + bola.width + 6, bola.y + bola.height / 2)
await A.mouse.down()
await A.mouse.move(cx, cy + 60, { steps: 8 })
await A.mouse.up()
await esperar(P, 'apontar para baixo no mestre', (id) => Math.abs(window.mesaTeste.cena.tokens.find((t) => t.id === id).fonte.rumo - 90) < 8, ana)
await pausa()
conferir((await escuro(A, 385, 800)) < 40 && (await escuro(A, 650, 525)) > 130, 'a jogadora ilumina embaixo e não mais à direita')
await foto('jogador-lanterna', A)
await botao('Fechar', A).first().tap().catch(() => {})
await arrastar(A, [lugar.x, lugar.y], [lugar.x, lugar.y - 210])
await esperar(P, 'a lanterna virar para onde ela andou', (id) => Math.abs(window.mesaTeste.cena.tokens.find((t) => t.id === id).fonte.rumo - 270) < 8, ana)
await pausa(800)
conferir(Math.abs((await dado(A, ana)).fonte.rumo - 270) < 8, 'e continua assim na tela dela')

console.log('Desfazer do mestre')
await ficha('Beto').click()
await P.getByLabel('Emite luz').check()
await P.getByLabel('Tipo de luz').selectOption({ label: 'Vela' })
const antes = await dado(P, beto)
await arrastar(P, [antes.x, antes.y], [antes.x, antes.y - 210])
await pausa(300)
const depois = await dado(P, beto)
await P.keyboard.press('Control+z')
await pausa(200)
conferir(depois.y < antes.y && (await dado(P, beto)).y === antes.y && (await dado(P, beto)).fonte.nome === 'Vela', 'desfazer volta o passo')

console.log('Editar os tipos')
await botao('Editar os tipos de luz').click()
const janela = P.getByRole('dialog')
await janela.getByRole('button', { name: /^Vela/ }).click()
await foto('mestre-tipos', P)
await janela.getByLabel('Ilumina até, em metros').fill('4,5'.replace(',', '.'))
await pausa(300)
conferir((await dado(P, beto)).luz === 4.5, 'mudar a vela muda quem está com uma')
await botao('Adicionar tipo').click()
await janela.getByLabel('Nome').fill('Abajur')
await janela.getByLabel('Cor da luz').fill('#ff8080')
await janela.getByRole('button', { name: /^Abajur/ }).click()
await P.keyboard.press('Escape')
await P.getByLabel('Tipo de luz').selectOption({ label: 'Abajur' })
conferir((await dado(P, beto)).fonte.cor === '#ff8080', 'o tipo novo serve no token')
await pausa()
await foto('mestre-duas-luzes', P)
await foto('beto', B)
await P.getByText('Ajustar só neste token').click()
await P.getByLabel('Ilumina até, em metros').fill('9')
conferir((await dado(P, beto)).luz === 9, 'o ajuste só no token vale')
await P.getByLabel('Emite luz').uncheck()
conferir((await dado(P, beto)).luz === null, 'desmarcar apaga')
await pausa(800)
await P.reload()
await esperar(P, 'a mesa voltar', () => window.mesaTeste?.mestre !== undefined && window.mesaTeste?.cena.tokens.length === 2, null, 20_000)
conferir(await P.evaluate(() => window.mesaTeste.tiposDeLuz.some((t) => t.nome === 'Abajur') && window.mesaTeste.tiposDeLuz.find((t) => t.nome === 'Vela').metros === 4.5), 'os tipos continuam depois de recarregar')


conferir(!erros.length, `sem erros no console ${erros.join(' | ')}`)
console.log(falhas.length ? `\n${falhas.length} FALHAS:\n${falhas.join('\n')}` : '\nTudo certo')
await navegador.close()
process.exit(falhas.length ? 1 : 0)
