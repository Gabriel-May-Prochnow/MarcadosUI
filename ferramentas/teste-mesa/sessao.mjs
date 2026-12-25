// Sessão longa: investigação, combate, escada para outra cena, quedas de conexão e um celular na mesa, em
// ciclos. No fim, memória, elementos na tela e velocidade devem estar como no começo.
//   CICLOS=12 (padrão)
import { abrirJogador, abrirMestre, esperar, mapaDeTeste, playwright } from './apoio.mjs'

const CICLOS = Number(process.env.CICLOS ?? 12)
const pw = playwright()
const navegador = await pw.chromium.launch()
const erros = []
const falhas = []
const m = await abrirMestre(navegador, { erros })
const P = m.pagina
const nomes = ['Ana', 'Beto', 'Caio', 'Duda']
const mapa = await mapaDeTeste(P, 2800, 2100, 70)

// Duas cenas ligadas por uma escada: a casa, com paredes e visão, e a rua, só com névoa.
await P.evaluate(
  async ({ mapa, nomes }) => {
    const s = window.mesaTeste
    const blob = await (await fetch(`data:image/png;base64,${mapa}`)).blob()
    const item = await s.guardarNaBiblioteca(blob, 'Casa', 'mapa')
    const casa = s.cenaId
    await s.usarMapa(item)
    for (const [i, nome] of nomes.entries()) {
      const id = await s.adicionarToken({ nome }, 385 + i * 140, 385)
      s.alterar((c) => Object.assign(c.tokens.find((t) => t.id === id), { dono: nome, pv: { atual: 30, max: 30 }, luz: i ? null : 9 }))
    }
    for (let i = 0; i < 12; i++) await s.adicionarToken({ nome: `Zumbi ${i}` }, 300 + (i % 6) * 380, 1000 + Math.floor(i / 6) * 500)
    s.alterar((c) => {
      for (const t of c.tokens) t.pv ??= { atual: 20, max: 20 }
      Object.assign(c, { visaoLigada: true, lembrarVisto: true, paredesSeguram: false })
      for (let i = 0; i < 80; i++) {
        const [x, y] = [(i % 10) * 280 + 70, Math.floor(i / 10) * 280 + 140]
        c.paredes.push({ id: `p${i}`, x1: x, y1: y, x2: x + (i % 2 ? 210 : 0), y2: y + (i % 2 ? 0 : 210), porta: i % 9 ? null : 'fechada' })
      }
    })
    await s.duplicarCena('Rua')
    const rua = s.cenas.find((c) => c.id !== casa).id
    const pino = (cena) => (c) => c.pinos.push({ id: `escada-${cena}`, x: 1400, y: 1050, titulo: 'Escada', texto: '', segredo: '', visivel: true, avisar: null, cena })
    s.alterar(pino(casa))
    s.alterar((c) => Object.assign(c, { visaoLigada: false, paredes: [], tokens: [], nevoa: { ligada: true, areas: [] } }))
    await s.trocarCena(casa)
    s.alterar(pino(rua))
    await s.mostrarAosJogadores()
    Object.assign(window, { casa, rua })
  },
  { mapa: mapa.buffer.toString('base64'), nomes },
)

const jogadores = await Promise.all(nomes.map((n, i) => abrirJogador(navegador, m.codigo, n, { erros, opcoes: i === 3 ? pw.devices['iPhone 13'] : {} })))
const [ana, beto, , duda] = jogadores.map((j) => j.pagina)
for (const p of [P, ...jogadores.map((j) => j.pagina)]) {
  p.setDefaultTimeout(8000)
  await p.evaluate(() => {
    window.arquivos = new Set()
    const [criar, soltar] = [URL.createObjectURL, URL.revokeObjectURL]
    URL.createObjectURL = (b) => (window.arquivos.add(criar.call(URL, b)), [...window.arquivos].at(-1))
    URL.revokeObjectURL = (u) => (window.arquivos.delete(u), soltar.call(URL, u))
  })
}

const pausa = (ms) => P.waitForTimeout(ms)
const sessoes = new Map()
async function pesar(p) {
  if (!sessoes.has(p)) sessoes.set(p, await p.context().newCDPSession(p))
  const c = sessoes.get(p)
  await c.send('HeapProfiler.collectGarbage')
  const { usedSize } = await c.send('Runtime.getHeapUsage')
  const { nodes, jsEventListeners } = await c.send('Memory.getDOMCounters')
  return { mb: Math.round(usedSize / 104857.6) / 10, nos: nodes, ouvintes: jsEventListeners, arquivos: await p.evaluate(() => window.arquivos?.size) }
}

/** Arrasta o token por 1 s; quadros por segundo e o pior quadro. */
async function andar(p, nome, dx, dy) {
  // O token leva a tela até ele: a vista pode ter mudado.
  const de = await p.evaluate((nome) => {
    const t = window.mesaTeste.cena.tokens.find((x) => x.nome === nome)
    const r = document.querySelector(`[data-token="${t.id}"]`).getBoundingClientRect()
    window.quadros = []
    window.medindo = true
    let u = performance.now()
    const f = (a) => (window.quadros.push(a - u), (u = a), window.medindo && requestAnimationFrame(f))
    requestAnimationFrame(f)
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }, nome)
  await p.mouse.move(de.x, de.y)
  await p.mouse.down()
  const fim = Date.now() + 900
  for (let i = 0; Date.now() < fim; i++) await p.mouse.move(de.x + dx * Math.min(1, i / 30) + 4 * Math.sin(i), de.y + dy * Math.min(1, i / 30))
  await p.mouse.up()
  return p.evaluate(() => {
    window.medindo = false
    const q = window.quadros.slice(2).sort((a, b) => a - b)
    return { qps: Math.round((1000 * q.length) / q.reduce((s, v) => s + v, 0)), pior: Math.round(q.at(-1) ?? 0) }
  })
}

async function investigar(n) {
  await P.evaluate(
    async (n) => {
      const s = window.mesaTeste
      s.alterar((c) => {
        const porta = c.paredes.filter((p) => p.porta)[n % 9]
        if (porta) porta.porta = porta.porta === 'aberta' ? 'fechada' : 'aberta'
        if (c.nevoa.ligada) c.nevoa.areas.push({ modo: 'revelar', x: 200 + ((n * 170) % 1800), y: 200 + ((n * 130) % 1200), l: 600, a: 500 })
      })
      const c = document.createElement('canvas')
      c.width = c.height = 600
      const g = c.getContext('2d')
      g.fillStyle = `hsl(${n * 40} 50% 40%)`
      g.fillRect(0, 0, 600, 600)
      const blob = await new Promise((ok) => c.toBlob(ok))
      const pista = await s.guardarNaBiblioteca(blob, `Pista ${n}`, 'mapa')
      await s.mostrarATodos(pista.hash)
      s.mandarBilhete('Ana', `Você reconhece o símbolo ${n}.`)
      s.mudarDiario(`${s.diario}\nPista ${n} achada.`)
    },
    n,
  )
  await pausa(500)
  await P.evaluate(() => window.mesaTeste.mostrarATodos(null))
  await ana.evaluate(() => {
    const s = window.mesaTeste
    for (const b of [...s.bilhetes]) s.fecharBilhete(b.id)
    s.abrirPistas()
  })
  for (const [i, nome] of ['Ana', 'Beto', 'Caio'].entries()) {
    // Anda de verdade (muda o que cada um vê) e volta para perto do grupo.
    for (let k = 0; k < 4; k++) {
      await jogadores[i].pagina.evaluate(([nome, n, k, i]) => {
        const s = window.mesaTeste
        const t = s.cena.tokens.find((x) => x.nome === nome)
        if (!t) return
        s.arrastar(t.id, 300 + ((n * 7 + k * 5 + i * 3) % 30) * 70 + 35, 300 + ((n * 5 + k * 3 + i) % 20) * 70 + 35)
        s.soltar(t.id)
      }, [nome, n, k, i])
      await pausa(120)
    }
  }
}

async function combater(n) {
  await P.evaluate((n) => {
    const s = window.mesaTeste
    s.porNaOrdem(s.cena.tokens.map((t) => t.id))
    s.rolarIniciativas()
    s.alterar((c) => c.efeitos.push({ id: `e${n}`, tipo: 'circulo', cor: '#e5484d', x: 700, y: 700, x2: 980, y2: 700 }))
  }, n)
  for (let v = 0; v < 24; v++) {
    await P.evaluate(async (v) => {
      const s = window.mesaTeste
      s.passarVez(1)
      const t = s.cena.tokens[v % s.cena.tokens.length]
      await s.somarPv([t.id], v % 3 ? -4 : 6)
      await s.mudarCondicao([t.id], 'abalado', !(v % 2), 2)
      s.rolar({ tipo: 'soma', expressao: '2d6+3' })
    }, v)
    if (v % 4 === 0) await beto.evaluate(() => { const s = window.mesaTeste; s.mirar(s.cena.tokens.find((t) => t.nome.startsWith('Zumbi'))?.id ?? s.cena.tokens[0].id); s.rolar({ tipo: 'soma', expressao: '1d20+5' }) })
    await pausa(60)
  }
  await P.evaluate(() => window.mesaTeste.alterar((c) => ((c.iniciativa = null), (c.efeitos = []))))
}

async function cair(n) {
  // Uma vez a internet pisca; na outra, o celular volta de uma página recarregada.
  if (n % 2) {
    await beto.evaluate(() => window.mesaTeste.ligacao.fechar())
    await esperar(beto, 'Beto de volta', () => window.mesaTeste.situacao === 'conectado' && window.mesaTeste.cena.mapa, null, 30_000)
  } else {
    sessoes.delete(duda)
    await duda.reload()
    await duda.getByRole('button', { name: 'Entrar na mesa' }).click()
    await esperar(duda, 'celular de volta', () => window.mesaTeste?.situacao === 'conectado', null, 30_000)
  }
  await esperar(P, 'os quatro na mesa', () => window.mesaTeste.pessoas.length === 4, null, 40_000)
}

const linhas = []
for (let n = 0; n < CICLOS; n++) {
  const t0 = Date.now()
  await investigar(n)
  await combater(n)
  await cair(n)
  // Escada: os quatro personagens e os jogadores vão para a outra cena.
  await P.evaluate(() => window.mesaTeste.levarGrupo(window.mesaTeste.cenaId === window.casa ? window.rua : window.casa))
  await investigar(n + 100)
  await P.evaluate(() => window.mesaTeste.levarGrupo(window.mesaTeste.cenaId === window.casa ? window.rua : window.casa))
  await pausa(700)
  await ana.evaluate(() => document.querySelector('[aria-label="Ver o mapa inteiro"]').click())
  await pausa(200)
  const [mestre, jogadora, celular, passo] = [await pesar(P), await pesar(ana), await pesar(duda), await andar(ana, 'Ana', 40, 30)]
  const conferencia = await Promise.all([P, ana].map((p) => p.evaluate(() => { const t = window.mesaTeste.cena.tokens.find((t) => t.nome === 'Ana'); return `${t.x},${t.y}` })))
  await pausa(300)
  linhas.push({ ciclo: n + 1, segundos: Math.round((Date.now() - t0) / 1000), 'mestre MB': mestre.mb, 'nós': mestre.nos, ouvintes: mestre.ouvintes, arquivos: mestre.arquivos, 'Ana MB': jogadora.mb, 'nós Ana': jogadora.nos, 'arquivos Ana': jogadora.arquivos, 'celular MB': celular.mb, qps: passo.qps, 'pior ms': passo.pior })
  console.log(JSON.stringify(linhas.at(-1)), conferencia.join(' | '))
}
console.table(linhas)
const [a, z] = [linhas[Math.min(2, linhas.length - 1)], linhas.at(-1)]
if (z['mestre MB'] > a['mestre MB'] * 1.5 + 5) falhas.push('a memória do mestre cresceu')
if (z['Ana MB'] > a['Ana MB'] * 1.5 + 5) falhas.push('a memória da jogadora cresceu')
if (z.qps < a.qps * 0.6) falhas.push('a mesa ficou mais lenta')
await navegador.close()
if (erros.length || falhas.length) throw new Error([...falhas, ...erros].join('\n'))
console.log('ok')
