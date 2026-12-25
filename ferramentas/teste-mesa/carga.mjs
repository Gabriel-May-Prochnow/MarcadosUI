// Mesa cheia: mede o que pesa no mestre e nos jogadores. Só compare números tirados em seguida, na mesma máquina.
//   LENTO=4 (padrão): quantas vezes o processador do jogador fica mais lento, como num celular.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const LENTO = Number(process.env.LENTO ?? 4)
const JOGADORES = Number(process.env.JOGADORES ?? 10)
const CASOS = {
  vazia: () => {},
  '200 tokens': (c) => {
    for (let i = 0; i < 195; i++) c.tokens.push({ ...c.tokens[0], id: `t${i}`, dono: null, nome: `Token ${i}`, x: 100 + (i % 20) * 190, y: 100 + Math.floor(i / 20) * 380 })
  },
  '500 áreas de névoa': (c) => {
    c.nevoa = { ligada: true, areas: Array.from({ length: 500 }, (_, i) => ({ modo: i % 5 ? 'revelar' : 'cobrir', largura: 150, pontos: Array.from({ length: 60 }, (_, k) => Math.round(2048 + (k % 2 ? 1500 * Math.sin(i + k / 9) : 1500 * Math.cos(i + k / 9)))) })) }
  },
  '1000 paredes e visão': (c) => {
    c.visaoLigada = true
    for (let i = 0; i < 1000; i++) {
      const [x, y] = [(i % 32) * 128 + 40, Math.floor(i / 32) * 128 + 40]
      c.paredes.push({ id: `p${i}`, x1: x, y1: y, x2: x + (i % 3 ? 90 : 0), y2: y + (i % 3 ? 0 : 90), porta: null })
    }
  },
  '200 desenhos longos': (c) => {
    for (let i = 0; i < 200; i++) c.desenhos.push({ id: `d${i}`, cor: '#e5484d', largura: 8, autor: null, pontos: Array.from({ length: 1200 }, (_, k) => Math.round(2048 + (k % 2 ? Math.sin(i + k / 60) : Math.cos(i * 2 + k / 60)) * (300 + i * 8))) })
  },
}

const navegador = await playwright().chromium.launch()
const erros = []
const m = await abrirMestre(navegador, { erros })
const inicio = await m.pagina.evaluate(async () => {
  const c = document.createElement('canvas')
  c.width = c.height = 4096
  const g = c.getContext('2d')
  for (let i = 0; i < 60_000; i++) {
    g.fillStyle = `hsl(${(i * 47) % 360} ${20 + (i % 50)}% ${15 + (i % 60)}%)`
    g.fillRect((i * 1931) % 4096, (i * 3253) % 4096, 10 + (i % 70), 10 + (i % 50))
  }
  const s = window.mesaTeste
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.9))
  await s.usarMapa(await s.guardarNaBiblioteca(blob, 'Grande', 'mapa'))
  for (const [i, nome] of ['Ana', 'Beto', 'Caio', 'Duda', 'Eva'].entries()) {
    const id = await s.adicionarToken({ nome }, 900 + i * 500, 1000 + i * 400)
    s.alterar((c) => (c.tokens.find((t) => t.id === id).dono = nome))
  }
  return blob.size
})
const antes = Date.now()
const nomes = ['Ana', 'Beto', 'Caio', 'Duda', 'Eva', 'Fabi', 'Gil', 'Hugo', 'Iris', 'Joca'].slice(0, JOGADORES)
const jogadores = await Promise.all(nomes.map((n) => abrirJogador(navegador, m.codigo, n, { erros })))
await Promise.all(jogadores.map((j) => esperar(j.pagina, 'mapa no jogador', () => document.querySelector('.fundo')?.naturalWidth === 4096 || document.querySelector('.partes img, .partes canvas'), null, 30_000)))
console.log(`mapa de ${(inicio / 1048576).toFixed(1)} MB em ${jogadores.length} jogadores: ${Date.now() - antes} ms, com a entrada na mesa`)
const ana = jogadores[0].pagina
const cdp = await ana.context().newCDPSession(ana)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTO })

/** Arrasta um token por ~1,5 s com o ponteiro e mede os quadros. */
async function arrastar(p, nome) {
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
  const fim = Date.now() + 1500
  for (let i = 0; Date.now() < fim; i++) await p.mouse.move(de.x + 60 * Math.sin(i / 8), de.y + 60 * Math.cos(i / 8))
  await p.mouse.up()
  return p.evaluate(() => {
    window.medindo = false
    const q = window.quadros.slice(2).sort((a, b) => a - b)
    return { qps: Math.round((1000 * q.length) / q.reduce((s, v) => s + v, 0)), pior: Math.round(q.at(-1) ?? 0) }
  })
}

const base = await m.pagina.evaluate(() => JSON.stringify(window.mesaTeste.cena))
const linhas = []
for (const [caso, montar] of Object.entries(CASOS)) {
  const envio = await m.pagina.evaluate(`(() => {
    const s = window.mesaTeste
    const c = JSON.parse(${JSON.stringify(base)})
    ;(${montar})(c)
    const t0 = performance.now()
    s.alterar((x) => Object.assign(x, c))
    s.enviarCena()
    const ms = performance.now() - t0
    return { tamanho: JSON.stringify(c).length, ms, partes: [c.nevoa.ligada || c.visaoLigada ? [] : c.tokens, c.nevoa.areas, c.desenhos].map((l) => l.length).join() }
  })()`)
  // Com névoa ou visão, os tokens que ela não vê não chegam.
  await esperar(ana, caso, (n) => { const c = window.mesaTeste.cena; return [c.nevoa.ligada || c.visaoLigada ? [] : c.tokens, c.nevoa.areas, c.desenhos].map((l) => l.length).join() === n }, envio.partes, 20_000)
  await new Promise((ok) => setTimeout(ok, 1200))
  const leitura = await ana.evaluate(async () => {
    const { lerDoMestre } = await import('/src/lib/mesa/protocolo.ts')
    const texto = JSON.stringify({ t: 'cena', cena: window.mesaTeste.cena })
    const t0 = performance.now()
    lerDoMestre(texto)
    return performance.now() - t0
  })
  const [jog, mes] = [await arrastar(ana, 'Ana'), await arrastar(m.pagina, 'Beto')]
  linhas.push({ caso, 'cena (KB)': Math.round(envio.tamanho / 1024), 'enviar a todos (ms)': Math.round(envio.ms), 'ler no jogador (ms)': Math.round(leitura), 'jogador (qps)': jog.qps, 'pior quadro jog. (ms)': jog.pior, 'mestre (qps)': mes.qps, 'pior quadro mes. (ms)': mes.pior })
}
console.table(linhas)

// Trocar de cena muitas vezes não pode acumular memória.
const memoria = async (p) => {
  const c = await p.context().newCDPSession(p)
  await c.send('HeapProfiler.collectGarbage')
  return Math.round((await c.send('Runtime.getHeapUsage')).usedSize / 1048576)
}
const m0 = await memoria(m.pagina)
await m.pagina.evaluate(async (base) => {
  const s = window.mesaTeste
  s.alterar((c) => Object.assign(c, JSON.parse(base)))
  await s.duplicarCena('Outra')
  for (let i = 0; i < 20; i++) {
    await s.trocarCena(s.cenas[i % 2].id)
    await s.mostrarAosJogadores()
  }
}, base)
console.log(`memória do mestre: ${m0} MB, depois de 20 trocas de cena: ${await memoria(m.pagina)} MB`)
await navegador.close()
if (erros.length) throw new Error(erros.join('\n'))
