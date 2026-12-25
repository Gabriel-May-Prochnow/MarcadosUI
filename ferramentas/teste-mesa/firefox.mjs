// A mesa em outros motores, por WebDriver: mestre num navegador e jogador no outro, dos dois lados.
//   FIREFOX=/caminho/firefox GECKODRIVER=/caminho/geckodriver node ferramentas/teste-mesa/firefox.mjs
//   MOTOR=webkit node ...   WebKitGTK (pacote webkit2gtk-driver do Ubuntu, com DISPLAY do Xvfb): o motor do
//                           Safari, mas não o Safari. Sem WebRTC, testa só a tela do mestre.
// `TELAS=pasta` guarda as imagens das telas, para comparar os motores a olho.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const MOTOR = process.env.MOTOR ?? 'firefox'
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))

const portaLivre = () => new Promise((ok) => {
  const s = createServer().listen(0, () => {
    const { port } = s.address()
    s.close(() => ok(port))
  })
})

/** Página por WebDriver, só com o que `apoio.mjs` usa do Playwright. */
class Pagina {
  static abertas = []
  constructor(processo, base) {
    this.processo = processo
    this.base = base
    this.ouvintes = {}
  }
  static async abrir() {
    const p = await portaLivre()
    const processo =
      MOTOR === 'webkit'
        ? spawn(process.env.WEBKITDRIVER ?? 'WebKitWebDriver', [`--port=${p}`], { stdio: 'ignore' })
        : spawn(process.env.GECKODRIVER ?? 'geckodriver', ['--port', String(p)], { stdio: 'ignore' })
    const opcoes =
      MOTOR === 'webkit'
        ? { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER ?? '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation', ...(process.env.WEBKIT_ARGS?.split(' ') ?? [])] } }
        : { browserName: 'firefox', 'moz:firefoxOptions': { binary: process.env.FIREFOX, args: ['-headless', '--width=1280', '--height=885'], prefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } } }
    const pagina = (Pagina.ultima = new Pagina(processo, `http://127.0.0.1:${p}`))
    Pagina.abertas.push(pagina)
    for (let i = 0; ; i++) {
      try {
        const r = await pagina.pedir('POST', '/session', { capabilities: { alwaysMatch: { ...opcoes, pageLoadStrategy: 'normal' } } })
        pagina.base += `/session/${r.sessionId}`
        pagina.versao = `${r.capabilities.browserName} ${r.capabilities.browserVersion}`
        await pagina.pedir('POST', '/timeouts', { script: 60_000 })
        return pagina
      } catch (e) {
        if (i > 40 || !/fetch failed/.test(e.message)) throw e
        await espera(100)
      }
    }
  }
  async pedir(metodo, caminho, corpo) {
    const r = await fetch(this.base + caminho, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: corpo && JSON.stringify(corpo) })
    const { value } = await r.json()
    if (!r.ok) throw new Error(`${caminho}: ${value?.message ?? r.status}`)
    return value
  }
  on(evento, fn) {
    this.ouvintes[evento] = fn
  }
  async goto(url) {
    await this.pedir('POST', '/url', { url })
    await this.vigiarErros()
  }
  async reload() {
    await this.pedir('POST', '/refresh', {})
    await this.vigiarErros()
  }
  vigiarErros() {
    return this.evaluate(() => {
      if (window.errosTeste) return
      window.errosTeste = []
      addEventListener('error', (e) => window.errosTeste.push(e.message))
      addEventListener('unhandledrejection', (e) => window.errosTeste.push(String(e.reason)))
      const antigo = console.error
      console.error = (...a) => (window.errosTeste.push(a.map(String).join(' ')), antigo(...a))
    })
  }
  async evaluate(fn, arg = null) {
    const r = await this.pedir('POST', '/execute/async', {
      script: `const ok = arguments[1]; Promise.resolve().then(() => ${typeof fn === 'string' ? fn : `(${fn})(arguments[0])`}).then((v) => ok({ v: v === undefined ? null : v }), (e) => ok({ e: String(e?.stack ?? e) }))`,
      args: [arg],
    })
    if (r.e) throw new Error(r.e)
    return r.v
  }
  async waitForFunction(fn, arg, { timeout = 20_000 } = {}) {
    const fim = Date.now() + timeout
    while (Date.now() < fim) {
      if (await this.evaluate(`!!(${fn})(arguments[0])`, arg)) return
      await espera(100)
    }
    throw new Error('tempo esgotado')
  }
  async achar(usando, valor) {
    for (let i = 0; i < 50; i++) {
      try {
        return Object.values(await this.pedir('POST', '/element', { using: usando, value: valor }))[0]
      } catch {
        await espera(100)
      }
    }
    throw new Error(`Não achei ${valor}`)
  }
  getByLabel(nome) {
    const xp = `//label[contains(normalize-space(.), "${nome}")]//input | //*[@aria-label="${nome}"]`
    return { fill: async (texto) => {
      const e = await this.achar('xpath', xp)
      await this.pedir('POST', `/element/${e}/clear`, {})
      await this.pedir('POST', `/element/${e}/value`, { text: texto })
    } }
  }
  getByRole(_papel, { name }) {
    return { click: async () => this.pedir('POST', `/element/${await this.achar('xpath', `//button[contains(normalize-space(.), "${name}") or @aria-label="${name}"]`)}/click`, {}) }
  }
  /** Arrasto de verdade, com o ponteiro do navegador. */
  arrastar(de, ate, passos = 8) {
    const mover = (p, duration = 16) => ({ type: 'pointerMove', duration, x: Math.round(p.x), y: Math.round(p.y), origin: 'viewport' })
    return this.pedir('POST', '/actions', { actions: [{ type: 'pointer', id: 'rato', parameters: { pointerType: 'mouse' }, actions: [mover(de), { type: 'pointerDown', button: 0 }, ...Array.from({ length: passos }, (_, i) => mover({ x: de.x + ((ate.x - de.x) * (i + 1)) / passos, y: de.y + ((ate.y - de.y) * (i + 1)) / passos })), { type: 'pointerUp', button: 0 }] }] })
  }
  roda(p, deltaY) {
    return this.pedir('POST', '/actions', { actions: [{ type: 'wheel', id: 'roda', actions: [{ type: 'scroll', x: Math.round(p.x), y: Math.round(p.y), deltaX: 0, deltaY, duration: 0, origin: 'viewport' }] }] })
  }
  async screenshot({ path }) {
    writeFileSync(path, Buffer.from(await this.pedir('GET', '/screenshot'), 'base64'))
  }
  async erros() {
    return this.evaluate(() => window.errosTeste ?? [])
  }
  async fechar() {
    await this.pedir('DELETE', '').catch(() => {})
    this.processo.kill()
  }
}

const outro = { newContext: async () => ({ newPage: () => Pagina.abrir() }) }
const chromium = await playwright().chromium.launch()
// O Playwright manda os cliques de outro jeito; aqui os dois lados falam igual.
const doChromium = (p) => Object.assign(p, {
  arrastar: async (de, ate) => {
    await p.mouse.move(de.x, de.y)
    await p.mouse.down()
    await p.mouse.move(ate.x, ate.y, { steps: 8 })
    await p.mouse.up()
  },
  erros: async () => [],
})
const telas = process.env.TELAS
if (telas) mkdirSync(telas, { recursive: true })
const tela = (p, nome) => telas && p.screenshot({ path: `${telas}/${MOTOR}-${nome}.png` })

/** Mapa com dois tokens, névoa, paredes, porta, luz e desenho: tudo que depende do motor de desenho. */
async function montarCena(pagina) {
  const png = (await mapaDeTeste(pagina)).buffer.toString('base64')
  return pagina.evaluate(async (b64) => {
    const s = window.mesaTeste
    const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' })
    await s.usarMapa(await s.guardarNaBiblioteca(blob, 'Mapa', 'mapa'))
    const ana = await s.adicionarToken({ nome: 'Ana' }, 245, 245)
    const lobo = await s.adicionarToken({ nome: 'Lobo' }, 1155, 735)
    s.alterar((c) => {
      c.grade.tamanho = 70
      c.tokens.find((t) => t.id === ana).dono = 'Ana'
      c.desenhos.push({ id: 'd1', cor: '#e5484d', largura: 8, pontos: [100, 900, 300, 800, 500, 950], autor: null })
      c.efeitos.push({ id: 'e1', tipo: 'circulo', cor: '#3fa7d6', x: 420, y: 560, x2: 560, y2: 560 })
    })
    return { ana, lobo }
  }, png)
}

const lugar = (p, id) => p.evaluate((id) => {
  const r = document.querySelector(`[data-token="${id}"]`).getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}, id)

const NEVOA = (c) => {
  c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 100, y: 100, l: 800, a: 600 }, { modo: 'cobrir', pontos: [300, 300, 500, 300, 400, 450] }, { modo: 'revelar', pontos: [900, 800, 1200, 900], largura: 150 }] }
}
const VISAO = (c) => {
  c.nevoa.ligada = false
  c.visaoLigada = c.escuro = true
  c.tokens.find((t) => t.nome === 'Ana').alcance = 6
  c.tokens.find((t) => t.nome === 'Lobo').luz = 4
  c.paredes = [{ id: 'p1', x1: 600, y1: 0, x2: 600, y2: 420, porta: null }, { id: 'p2', x1: 600, y1: 560, x2: 600, y2: 1050, porta: null }, { id: 'p3', x1: 600, y1: 420, x2: 600, y2: 560, porta: 'aberta' }]
}
const alterar = (p, mudar) => p.evaluate(`window.mesaTeste.alterar(${mudar})`)

/** O que não depende dos jogadores: roda do mouse, imagem reduzida e a vista de jogador. */
async function soMestre(p) {
  const ids = await montarCena(p)
  await esperar(p, 'mapa na tela do mestre', () => document.querySelector('img.fundo')?.naturalWidth === 1400)
  const de = await lugar(p, ids.ana)
  await p.arrastar(de, { x: de.x + 160, y: de.y + 90 })
  await esperar(p, 'arrasto do mestre', (id) => window.mesaTeste.cena.tokens.find((t) => t.id === id).x > 300, ids.ana)
  const zoom = () => p.evaluate(() => document.querySelector('.mapa').style.transform)
  const antes = await zoom()
  await p.roda({ x: 640, y: 400 }, -240).catch((e) => console.log('sem roda neste driver:', e.message))
  await espera(200)
  console.log('roda dá zoom:', antes !== (await zoom()))
  console.log(
    'imagem grande reduzida:',
    await p.evaluate(async () => {
      const { prepararImagem } = await import('/src/lib/mesa/imagemMesa.ts')
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [5000, 3000]
      const g = c.getContext('2d')
      for (let i = 0; i < 4000; i++) (g.fillStyle = `hsl(${i * 7} 60% 50%)`), g.fillRect((i * 131) % 5000, (i * 77) % 3000, 90, 60)
      const r = await prepararImagem(await new Promise((ok) => c.toBlob(ok, 'image/png')), 4096)
      return `${r.largura}x${r.altura} ${r.blob.type} ${Math.round(r.blob.size / 1024)} KB`
    }),
  )
  await p.evaluate(async () => {
    document.querySelector('[aria-label="Mais"]').click()
    await new Promise((ok) => setTimeout(ok, 100))
    ;[...document.querySelectorAll('.menu button')].find((b) => b.textContent.includes('Ver como os jogadores')).click()
  })
  await alterar(p, NEVOA)
  await espera(300)
  await tela(p, 'mestre-nevoa')
  await alterar(p, VISAO)
  await espera(300)
  await tela(p, 'mestre-visao')
}

async function sessao(nome, navMestre, navJogador, ajustarM, ajustarJ) {
  const m = await abrirMestre(navMestre, { opcoes: {} })
  const pm = ajustarM(m.pagina)
  const ids = await montarCena(pm)
  const inicio = Date.now()
  const j = await abrirJogador(navJogador, m.codigo, 'Ana')
  const pj = ajustarJ(j.pagina)
  const conexao = Date.now() - inicio
  await esperar(pj, 'mapa na tela do jogador', () => document.querySelector('img.fundo')?.naturalWidth === 1400, null, 20_000)
  // Jogador arrasta o próprio token; o mestre arrasta o lobo.
  const de = await lugar(pj, ids.ana)
  await pj.arrastar(de, { x: de.x + 160, y: de.y + 90 })
  const la = await pj.evaluate((id) => ({ ...window.mesaTeste.cena.tokens.find((t) => t.id === id) }), ids.ana)
  if (la.x === 245) throw new Error(`${nome}: o arrasto do jogador não andou`)
  const conferir = (p, t) => esperar(p, `${nome}: token ${t.nome} no lugar`, (q) => window.mesaTeste.cena.tokens.some((t) => t.id === q.id && Math.abs(t.x - q.x) < 1 && Math.abs(t.y - q.y) < 1), { id: t.id, x: t.x, y: t.y })
  await conferir(pm, la)
  const lobo = await lugar(pm, ids.lobo)
  await pm.arrastar(lobo, { x: lobo.x - 100, y: lobo.y - 60 })
  await conferir(pj, await pm.evaluate((id) => ({ ...window.mesaTeste.cena.tokens.find((t) => t.id === id) }), ids.lobo))
  await tela(pj, `${nome}-aberta`)
  await alterar(pm, NEVOA)
  await esperar(pj, `${nome}: névoa`, () => !!document.querySelector('[data-camada=nevoa]'))
  await tela(pj, `${nome}-nevoa`)
  await alterar(pm, VISAO)
  await esperar(pj, `${nome}: visão`, () => !!document.querySelector('[data-camada=visao]'))
  await tela(pj, `${nome}-visao`)
  const erros = [...(await pm.erros()), ...(await pj.erros())]
  if (erros.length) throw new Error(`${nome}: ${erros.join('\n')}`)
  console.log(`${nome}: ok (jogador dentro em ${conexao} ms)`)
  for (const p of [pm, pj]) await (p.fechar?.() ?? p.context().close())
}

try {
  const primeira = await Pagina.abrir()
  console.log(primeira.versao)
  await primeira.goto('about:blank')
  const temRtc = await primeira.evaluate(() => typeof RTCPeerConnection !== 'undefined')
  await primeira.fechar()
  const igual = (p) => p
  if (temRtc) {
    await sessao('jogador', chromium, outro, doChromium, igual)
    await sessao('mestre', outro, chromium, igual, doChromium)
  } else {
    console.log('Este navegador não tem WebRTC: só a tela do mestre.')
    // O WebKitGTK às vezes demora demais na primeira conversa com o emulador: tenta de novo do zero.
    let m
    for (let i = 0; !m; i++) m = await abrirMestre(outro).catch((e) => i > 2 ? Promise.reject(e) : Pagina.ultima.fechar())
    await soMestre(m.pagina)
    if ((await m.pagina.erros()).length) throw new Error((await m.pagina.erros()).join('\n'))
    console.log('mestre sozinho: ok')
    await m.pagina.fechar()
  }
} catch (e) {
  if (telas && Pagina.ultima) await tela(Pagina.ultima, 'falha').catch(() => {})
  throw e
} finally {
  await Promise.all(Pagina.abertas.map((p) => p.fechar()))
  await chromium.close()
}
