// Névoa automática: ler o mapa, conferir a proposta, usar e revelar salas com um toque; o jogador só recebe o que foi aberto.
// `node ferramentas/teste-mesa/nevoa.mjs [pasta das fotos]`, com os emuladores ligados. Mapa inventado.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const navegador = await playwright().chromium.launch()
const erros = []
const falhas = []
const conferir = (certo, oque) => {
  if (!certo) falhas.push(oque)
  console.log(certo ? '  ok' : '  FALHOU', oque)
}

/** Duas salas lado a lado, com uma porta no meio, sobre fundo escuro. */
async function mapaDeSalas(pagina) {
  const b64 = await pagina.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 800 })
    const g = c.getContext('2d')
    g.fillStyle = '#0c0c0e'
    g.fillRect(0, 0, 1200, 800)
    let s = 7
    const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647
    for (let y = 150; y < 650; y += 25)
      for (let x = 150; x < 1050; x += 25) {
        const v = 120 + acaso() * 30 + (x < 600 ? 0 : 30)
        g.fillStyle = `rgb(${v} ${v * 0.85} ${v * 0.65})`
        g.fillRect(x, y, 25, 25)
      }
    g.fillStyle = '#4a4640'
    g.strokeStyle = '#15130f'
    g.lineWidth = 2
    for (const [x, y, l, a] of [[140, 140, 920, 14], [140, 646, 920, 14], [140, 140, 14, 520], [1046, 140, 14, 520], [593, 140, 14, 210], [593, 430, 14, 230]]) {
      g.fillRect(x, y, l, a)
      g.strokeRect(x, y, l, a)
    }
    g.fillStyle = '#7a4a22'
    for (const [x, y, l, a] of [[250, 250, 110, 60], [800, 480, 60, 60]]) {
      g.fillRect(x, y, l, a)
      g.strokeRect(x, y, l, a)
    }
    return c.toDataURL('image/png').split(',')[1]
  })
  return { name: 'salas.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') }
}

async function rodada(nome, opcoes) {
  console.log(nome)
  const m = await abrirMestre(navegador, { erros, opcoes })
  const P = m.pagina
  P.setDefaultTimeout(8000)
  const celular = !!opcoes.isMobile
  const foto = (n) => process.argv[2] && P.screenshot({ path: `${process.argv[2]}/${celular ? 'celular' : 'computador'}-${n}.png` })
  const botao = (n) => P.getByRole('button', { name: n, exact: true })
  const cena = () => P.evaluate(() => JSON.parse(JSON.stringify(window.mesaTeste.cena)))
  const abrir = async (n) => {
    if (celular) await botao('Ferramentas').click()
    await botao(n).click()
  }
  const tocar = async (x, y) => {
    const [a, b] = await P.evaluate(([x, y]) => {
      const t = new DOMMatrix(getComputedStyle(document.querySelector('.mapa')).transform)
      return [x * t.a + t.e, y * t.d + t.f]
    }, [x, y])
    await (celular ? P.touchscreen.tap(a, b) : P.mouse.click(a, b))
  }
  const A = (await abrirJogador(navegador, m.codigo, 'Ana', { erros })).pagina

  await abrir('Mapa')
  await P.locator('input[type=file]').first().setInputFiles(await mapaDeSalas(P))
  await esperar(P, 'mapa na mesa', () => !!window.mesaTeste.cena.mapa)
  await botao('Fechar o painel').click()
  await abrir('Névoa')
  await botao('Névoa automática').click()
  const painel = P.getByRole('region', { name: 'Névoa automática' })
  await painel.getByText('Lendo o mapa').waitFor()
  await foto('1-lendo')
  await botao('Usar estas paredes').waitFor({ timeout: 60_000 })
  conferir((await cena()).paredes.length === 0, 'antes de aceitar, nada muda na cena')
  conferir((await P.locator('.propostas line').count()) >= 6, 'a proposta aparece no mapa')
  await foto('2-proposta')
  const mostradas = () => P.locator('.propostas line').count()
  const n = await mostradas()
  await painel.getByRole('button', { name: 'Vãos livres' }).click()
  conferir((await mostradas()) < n, '"Vãos livres" tira as portas da proposta')
  await painel.getByRole('button', { name: 'Portas fechadas' }).click()
  // O que não é parede sai com um toque, ou com uma área em volta, e volta com o botão.
  await tocar(400, 147)
  await esperar(P, 'o toque tira a parede tocada', (n) => document.querySelectorAll('.propostas line').length === n - 1, n)
  await painel.getByRole('button', { name: 'Voltar o último que tirei' }).click()
  conferir((await mostradas()) === n, 'o que foi tirado volta')
  await painel.getByLabel(/Por mim/).check()
  await botao('Usar estas paredes').click()
  const depois = await cena()
  conferir(depois.paredes.length >= 6 && depois.paredes.some((p) => p.porta === 'fechada'), 'as paredes e a porta entram na cena')
  conferir(depois.nevoa.ligada && !depois.visaoLigada, 'a névoa cobre o mapa')
  conferir((await P.locator('.propostas').count()) === 0, 'a proposta some')

  // Já no modo "Sala": um toque revela a sala inteira e só ela.
  await tocar(400, 480)
  await esperar(P, 'uma área revelada', () => window.mesaTeste.cena.nevoa.areas.length === 1)
  const dentro = await P.evaluate(() => {
    const { pontos } = window.mesaTeste.cena.nevoa.areas[0]
    const xs = pontos.filter((_, i) => !(i % 2))
    const ys = pontos.filter((_, i) => i % 2)
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  })
  conferir(dentro.every((v, i) => Math.abs(v - [145, 145, 600, 655][i]) < 25), `a área revelada é a sala tocada (${dentro.map(Math.round)})`)
  await esperar(A, 'o jogador recebe a sala', () => window.mesaTeste.cena.nevoa.areas.length === 1)
  conferir((await A.evaluate(() => window.mesaTeste.cena.nevoa.ligada)), 'e o resto continua coberto para ele')
  await foto('3-sala')

  // Desfazer volta tudo; de novo, agora pelos olhos dos tokens.
  await P.evaluate(() => (window.mesaTeste.desfazer(), window.mesaTeste.desfazer()))
  conferir((await cena()).paredes.length === 0 && !(await cena()).nevoa.ligada, 'Desfazer volta as paredes e a névoa')
  await botao('Fechar o painel').click()
  await abrir('Paredes')
  await botao('Névoa automática: achar as paredes').click()
  await botao('Usar estas paredes').waitFor({ timeout: 60_000 })
  await botao('Usar estas paredes').click()
  const c = await cena()
  conferir(c.visaoLigada && c.paredes.length >= 6, 'sem mexer em nada, cada jogador vê pelo próprio token')
  conferir(await P.getByRole('region', { name: 'Paredes' }).isVisible(), 'e o painel Paredes abre para conferir')
  await foto('4-paredes')

  // Fechar no meio da leitura não deixa nada para trás.
  await botao('Névoa automática: achar as paredes').click()
  await botao('Fechar o painel').click()
  await P.waitForTimeout(celular ? 6000 : 4000)
  conferir((await P.locator('.propostas').count()) === 0, 'fechar durante a leitura desiste dela')

  // Com outro mapa ao lado, já girado, lê só ele e não mexe nas paredes do primeiro.
  const antes = (await cena()).paredes
  await P.evaluate(async () => {
    const s = window.mesaTeste
    const id = await s.adicionarMapa(s.biblioteca.find((b) => b.hash === s.cena.mapa.imagem))
    s.alterar((c) => {
      const m = c.mapas.find((q) => q.id === id)
      Object.assign(m, { giro: 1, largura: m.altura, altura: m.largura })
    })
  })
  if (await botao('Fechar o painel').isVisible()) await botao('Fechar o painel').click()
  await abrir('Paredes')
  await botao('Névoa automática: achar as paredes').click()
  await botao('Usar estas paredes').waitFor({ timeout: 60_000 })
  await foto('5-dois-mapas')
  await botao('Usar estas paredes').click()
  const dois = await cena()
  const novas = dois.paredes.slice(antes.length)
  const m2 = dois.mapas[0]
  conferir(JSON.stringify(dois.paredes.slice(0, antes.length)) === JSON.stringify(antes) && novas.length >= 6, `o segundo mapa ganha as paredes dele (${novas.length}) e o primeiro fica como estava`)
  // A caixa das duas salas, de 140 a 1060 por 140 a 660, girada um quarto de volta.
  const caixa = ['x', 'y'].flatMap((eixo) => {
    const v = novas.flatMap((p) => [p[`${eixo}1`], p[`${eixo}2`]]).map((n) => Math.round(n - (m2[eixo] ?? 0)))
    return [Math.min(...v), Math.max(...v)]
  })
  conferir(caixa.every((v, i) => Math.abs(v - [140, 660, 140, 1060][i]) < 30), `no lugar certo, com o mapa girado (${caixa})`)
  await m.contexto.close()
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
