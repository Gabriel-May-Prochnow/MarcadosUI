// O que chega mesmo no aparelho do jogador com névoa e visão por personagem: pedaços do mapa, tokens
// e paredes. `--fotos <pasta>` guarda as telas; `--carga` mede o mestre com 5 jogadores andando.
import { abrirJogador, abrirMestre, esperar, playwright } from './apoio.mjs'

const fotos = process.argv.includes('--fotos') ? process.argv[process.argv.indexOf('--fotos') + 1] : null
const navegador = await playwright().chromium.launch()
const erros = []
const conferir = (sim, oque) => {
  if (!sim) throw new Error(`Falhou: ${oque}`)
  console.log(`ok: ${oque}`)
}

/** Põe na mesa um mapa que varia aos poucos, com um disco colorido em cada quadrado. */
const porMapa = (pagina, l, a) =>
  pagina.evaluate(
    async ([l, a]) => {
      const c = new OffscreenCanvas(l, a)
      const g = c.getContext('2d')
      const d = g.createLinearGradient(0, 0, l, a)
      d.addColorStop(0, '#d8c090')
      d.addColorStop(1, '#6090b0')
      g.fillStyle = d
      g.fillRect(0, 0, l, a)
      for (let y = 35; y < a; y += 70)
        for (let x = 35; x < l; x += 70) {
          g.fillStyle = `hsl(${(x * 7 + y * 3) % 360} 60% 45%)`
          g.beginPath()
          g.arc(x, y, 22, 0, 7)
          g.fill()
        }
      const s = window.mesaTeste
      window.original = g.getImageData(0, 0, l, a)
      await s.usarMapa(await s.guardarNaBiblioteca(await c.convertToBlob({ type: 'image/png' }), `Mapa ${l}`, 'mapa'))
      s.alterar((c) => (c.grade.tamanho = 70))
      return s.cena.mapa.imagem
    },
    [l, a],
  )

/** Pontos do mapa que o jogador tem na memória: devolve a cor em cada um ou null. */
const pixels = (pagina, pontos) =>
  pagina.evaluate((pontos) => {
    const [leva] = [...window.mesaTeste.pedacos.levas.values()].slice(-1)
    return pontos.map(([x, y]) => {
      const g = leva?.blocos.get(`${Math.floor(x / 1024)},${Math.floor(y / 1024)}`)
      const [r, v, b, a] = g ? g.getImageData(x % 1024, y % 1024, 1, 1).data : [0, 0, 0, 0]
      return a ? [r, v, b] : null
    })
  }, pontos)

/** Retângulo que envolve tudo o que já chegou, e quantos pixels são. */
const chegou = (pagina) =>
  pagina.evaluate(() => {
    const [leva] = [...window.mesaTeste.pedacos.levas.values()].slice(-1)
    const r = { x0: Infinity, y0: Infinity, x1: -1, y1: -1, n: 0 }
    for (const [k, g] of leva?.blocos ?? []) {
      const [i, j] = k.split(',').map((n) => n * 1024)
      const { width: l, height: a } = g.canvas
      const { data } = g.getImageData(0, 0, Math.min(l, 1024), Math.min(a, 1024))
      const [w] = [Math.min(l, 1024)]
      for (let p = 0; p < data.length / 4; p++) {
        if (!data[p * 4 + 3]) continue
        const [x, y] = [i + (p % w), j + Math.floor(p / w)]
        Object.assign(r, { x0: Math.min(r.x0, x), y0: Math.min(r.y0, y), x1: Math.max(r.x1, x), y1: Math.max(r.y1, y), n: r.n + 1 })
      }
    }
    return r
  })

/** Espera os pedaços pararem de chegar. */
const parado = async (pagina) => {
  await esperar(pagina, 'os pedaços do mapa chegam', () => window.mesaTeste.pedacos.levas.size > 0)
  for (let antes = -1; ; ) {
    const { n } = await chegou(pagina)
    if (n === antes) return
    antes = n
    await pagina.waitForTimeout(400)
  }
}
const mexer = (fn, arg) => m.pagina.evaluate(fn, arg)
const foto = (pagina, nome) => fotos && pagina.screenshot({ path: `${fotos}/${nome}.png` })

const m = await abrirMestre(navegador, { erros })

if (process.argv.includes('--carga')) {
  await carga()
  await navegador.close()
  process.exit(0)
}

// ---------- Névoa ----------
const hash = await porMapa(m.pagina, 2100, 1400)
await mexer(() => window.mesaTeste.alterar((c) => (c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 280, y: 280, l: 420, a: 350 }] })))
await mexer(async () => {
  const s = window.mesaTeste
  const ids = []
  for (const [nome, x, y] of [['Ana', 350, 350], ['Vilão', 1500, 1000]]) ids.push(await s.adicionarToken({ nome }, x, y))
  s.alterar((c) => (c.tokens.find((t) => t.id === ids[0]).dono = 'Ana'))
})
const ana = await abrirJogador(navegador, m.codigo, 'Ana', { erros })
const p = ana.pagina
await parado(p)
const celula = Math.ceil(2100 / 128)
const c1 = await chegou(p)
conferir(c1.x0 >= 280 - celula * 1.3 && c1.y0 >= 280 - celula * 1.3 && c1.x1 <= 700 + celula * 1.3 && c1.y1 <= 630 + celula * 1.3 && c1.n >= 420 * 350, `com névoa, só a parte revelada chega (${JSON.stringify(c1)})`)
conferir((await p.evaluate(() => window.mesaTeste.cena.tokens.map((t) => t.nome).join())) === 'Ana', 'o token embaixo da névoa não chega')
const certo = (await mexer(([x, y]) => [...window.original.data.slice((y * 2100 + x) * 4, (y * 2100 + x) * 4 + 3)], [525, 455]))
const veio = (await pixels(p, [[525, 455]]))[0]
conferir(veio && veio.every((v, i) => Math.abs(v - certo[i]) < 12), `o pedaço é o do lugar certo (${veio} = ${certo})`)

await p.evaluate((h) => window.mesaTeste.ligacao.enviar({ t: 'pedir', imagem: h }), hash)
await p.waitForTimeout(800)
conferir(await p.evaluate((h) => !window.mesaTeste.imagens[h], hash), 'pedir o mapa inteiro à força não adianta')
await foto(p, '1-nevoa')

const vilao = () => mexer(() => window.mesaTeste.cena.tokens.find((t) => t.nome === 'Vilão').id)
const idVilao = await vilao()
await p.evaluate(() => {
  window.recebidas = []
  const s = window.mesaTeste
  const receber = s.receber.bind(s)
  s.receber = (msg) => (window.recebidas.push(msg), receber(msg))
})
// Anda embaixo da névoa e aparece.
await mexer(async (id) => {
  const s = window.mesaTeste
  for (let i = 0; i < 10; i++) {
    s.arrastar(id, 1500 - i * 20, 1000)
    await new Promise((ok) => setTimeout(ok, 30))
  }
  s.soltar(id)
}, idVilao)
await p.waitForTimeout(300)
conferir(await p.evaluate((id) => !JSON.stringify(window.recebidas).includes(id) && !window.mesaTeste.reguas.length, idVilao), 'o movimento embaixo da névoa não chega, nem a medida do arrasto')
await mexer((id) => (window.mesaTeste.arrastar(id, 600, 500), window.mesaTeste.soltar(id)), idVilao)
await esperar(p, 'o token que saiu da névoa aparece', () => window.mesaTeste.cena.tokens.length === 2)
await mexer((id) => (window.mesaTeste.arrastar(id, 1500, 1000), window.mesaTeste.soltar(id)), idVilao)
await esperar(p, 'o token que voltou para a névoa some', () => window.mesaTeste.cena.tokens.length === 1)

await mexer(() => window.mesaTeste.alterar((c) => c.nevoa.areas.push({ modo: 'revelar', x: 0, y: 0, l: 2100, a: 1400 })))
await esperar(p, 'revelado, o token aparece', () => window.mesaTeste.cena.tokens.length === 2)
await parado(p)
const c2 = await chegou(p)
conferir(c2.n === 2100 * 1400, `revelar tudo completa o mapa (${c2.n} pixels)`)
// Compara com o original: sem falha nem risco entre os pedaços.
const diferenca = await p.evaluate(() => {
  const [leva] = window.mesaTeste.pedacos.levas.values()
  const c = new OffscreenCanvas(leva.largura, leva.altura)
  const g = c.getContext('2d')
  for (const [k, b] of leva.blocos) g.drawImage(b.canvas, k.split(',')[0] * 1024, k.split(',')[1] * 1024)
  return [...new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer)].length && c.convertToBlob().then(async (b) => btoa(Array.from(new Uint8Array(await b.arrayBuffer()), (n) => String.fromCharCode(n)).join('')))
})
const erro = await mexer(async (b64) => {
  const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
  const g = new OffscreenCanvas(b.width, b.height).getContext('2d')
  g.drawImage(b, 0, 0)
  const [x, y] = [g.getImageData(0, 0, b.width, b.height).data, window.original.data]
  let [soma, maior] = [0, 0]
  // Média por bloco de 5 × 5: um risco entre pedaços sobressai mais que o ruído da compressão.
  for (let j = 0; j + 5 <= b.height; j += 5)
    for (let i = 0; i + 5 <= b.width; i += 5) {
      let d = 0
      for (let k = 0; k < 25; k++) {
        const n = ((j + Math.floor(k / 5)) * b.width + i + (k % 5)) * 4
        d += x[n] - y[n]
      }
      soma += Math.abs(d / 25)
      maior = Math.max(maior, Math.abs(d / 25))
    }
  return { media: soma / ((b.width * b.height) / 25), maior }
}, diferenca)
conferir(erro.media < 3 && erro.maior < 25, `o mapa montado é igual ao original (média ${erro.media.toFixed(2)}, maior ${erro.maior.toFixed(1)})`)
await foto(p, '2-revelado')
const area = p.locator('.area')
await area.hover({ position: { x: 640, y: 400 } })
for (let i = 0; i < 14; i++) await p.mouse.wheel(0, -200)
await p.waitForTimeout(300)
await foto(p, '3-revelado-zoom')

// ---------- Visão ----------
const zoom = () => p.evaluate(() => document.querySelector('.mapa').style.transform)
const antesDaCena = await zoom()
await mexer(() =>
  window.mesaTeste.alterar((c) => {
    c.nevoa = { ligada: false, areas: [] }
    c.visaoLigada = true
    c.paredes = [
      { id: 'p1', x1: 1050, y1: 0, x2: 1050, y2: 600, porta: null },
      { id: 'segredo', x1: 1050, y1: 600, x2: 1050, y2: 800, porta: 'fechada' },
      { id: 'p2', x1: 1050, y1: 800, x2: 1050, y2: 1400, porta: null },
      { id: 'longe', x1: 1600, y1: 200, x2: 1600, y2: 900, porta: null },
    ]
  }),
)
await p.waitForTimeout(400)
conferir((await zoom()) === antesDaCena, 'uma mudança do mestre não mexe no zoom do jogador')
const cenaA = await mexer(() => window.mesaTeste.cenaId)
// Outra cena com o mesmo mapa: recomeça do zero, sem o que já tinha sido revelado.
await mexer(async () => {
  await window.mesaTeste.duplicarCena('Cópia')
  await window.mesaTeste.mostrarAosJogadores()
})
await p.waitForTimeout(500)
await parado(p)
const c3 = await chegou(p)
conferir(c3.x1 <= 1050 + celula * 1.3 && c3.n >= 1050 * 1400 * 0.98, `com visão, nada atrás da parede chega (${JSON.stringify(c3)})`)
const visao = await p.evaluate(() => ({ tokens: window.mesaTeste.cena.tokens.map((t) => t.nome), paredes: window.mesaTeste.cena.paredes }))
conferir(visao.tokens.join() === 'Ana', 'o token atrás da parede não chega')
conferir(visao.paredes.length === 1 && visao.paredes[0].porta === null && visao.paredes[0].y2 - visao.paredes[0].y1 === 1400, 'a porta secreta chega como parte da parede, e a parede de longe não chega')
await foto(p, '4-visao-zoom')
await p.getByRole('button', { name: 'Ver o mapa inteiro' }).click()
await foto(p, '5-visao')

// Arrasto do jogador: atravessar a parede sem soltar não mostra nada.
await p.evaluate(async () => {
  const s = window.mesaTeste
  const id = s.cena.tokens[0].id
  for (let i = 0; i <= 10; i++) {
    s.arrastar(id, 350 + i * 100, 350)
    await new Promise((ok) => setTimeout(ok, 60))
  }
})
await p.waitForTimeout(700)
conferir((await chegou(p)).x1 <= 1050 + celula * 1.3 && (await p.evaluate(() => window.mesaTeste.cena.tokens.length)) === 1, 'arrastar para trás da parede, sem soltar, não mostra nada')
await foto(p, '6-arrasto')
const solto = Date.now()
await p.evaluate(() => window.mesaTeste.soltar(window.mesaTeste.cena.tokens[0].id))
await esperar(p, 'ao soltar, o outro lado aparece', () => window.mesaTeste.cena.tokens.length === 2)
console.log(`do soltar até o outro lado aparecer: ${Date.now() - solto} ms`)
await parado(p)
conferir((await chegou(p)).x1 > 1500, 'ao soltar, os pedaços do outro lado chegam')
await foto(p, '7-outro-lado')
conferir((await chegou(p)).x0 === 0 && (await p.evaluate(() => document.querySelectorAll('#visao-mesa path[fill="#a0a0a0"]').length)) > 0, 'o lado de cá continua aparecendo, apagado')

// ---------- A tela do jogador é a mesma de antes ----------
// "Ver como os jogadores" desenha com a cena inteira; o jogador, só com o que recebeu.
await mexer(() => window.mesaTeste.alterar((c) => (c.lembrarVisto = false)))
await m.pagina.getByRole('button', { name: 'Mais', exact: true }).click()
await m.pagina.getByRole('button', { name: 'Ver como os jogadores' }).click()
const semBotoes = '.barra, .avisos, .painel { visibility: hidden !important } .mapa button { outline: none !important }'
for (const pg of [m.pagina, p]) await pg.addStyleTag({ content: semBotoes })
const CASOS = {
  'visão com paredes': (c) => void Object.assign(c.tokens[0], { x: 805, y: 700 }),
  'escuro com tocha atrás da quina': (c) => {
    c.escuro = true
    c.paredes = [{ id: 'q1', x1: 1050, y1: 300, x2: 1050, y2: 1400, porta: null }, { id: 'q2', x1: 1050, y1: 300, x2: 1500, y2: 300, porta: null }, { id: 'q3', x1: 1500, y1: 0, x2: 1500, y2: 500, porta: null }]
    Object.assign(c.tokens[0], { x: 875, y: 385, alcance: 4 })
    Object.assign(c.tokens[1], { x: 1290, y: 110, luz: 9 })
  },
  'luz de quem não aparece': (c) => void Object.assign(c.tokens[1], { x: 1360, y: 400 }),
  'névoa em pincel, polígono e círculo, com visão': (c) => {
    c.escuro = false
    Object.assign(c.tokens[0], { x: 805, y: 700, alcance: null })
    Object.assign(c.tokens[1], { luz: null })
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', pontos: [200, 200, 700, 260, 900, 900], largura: 160 }, { modo: 'revelar', pontos: [100, 700, 600, 1300, 60, 1250] }, { modo: 'cobrir', pontos: [500, 240, 500, 240], largura: 120 }, { modo: 'revelar', pontos: [805, 700, 805, 700], largura: 300 }] }
  },
}
for (const [nome, mudar] of Object.entries(CASOS)) {
  await mexer((f) => window.mesaTeste.alterar(eval(f)), mudar.toString())
  await p.waitForTimeout(700)
  for (const pg of [m.pagina, p]) await pg.evaluate(() => document.querySelector('[aria-label="Ver o mapa inteiro"]').click())
  await p.waitForTimeout(200)
  const [a, b] = await Promise.all([m.pagina, p].map((pg) => pg.screenshot()))
  if (fotos) await Promise.all([[a, 'mestre'], [b, 'jogador']].map(([f, q]) => import('node:fs/promises').then((fs) => fs.writeFile(`${fotos}/8-${nome}-${q}.png`, f))))
  const diferentes = await p.evaluate(async (fs) => {
    const [x, y] = await Promise.all(
      fs.map(async (b64) => {
        const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
        const g = new OffscreenCanvas(b.width, b.height).getContext('2d')
        g.drawImage(b, 0, 0)
        return g.getImageData(0, 0, b.width, b.height).data
      }),
    )
    let n = 0
    for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 90) n++
    return n
  }, [a.toString('base64'), b.toString('base64')])
  conferir(diferentes < 400, `${nome}: tela igual à de quem tem tudo (${diferentes} pixels diferentes)`)
}
await mexer(() => window.mesaTeste.alterar((c) => (Object.assign(c, { lembrarVisto: true, escuro: false, paredes: [] }), (c.nevoa.ligada = false))))
await p.waitForTimeout(500)

// ---------- Queda, pausa e fim da névoa ----------
await mexer(() => [...window.mesaTeste.jogadores.values()].forEach((j) => j.ligacao.fechar()))
await esperar(p, 'o jogador volta sozinho', () => window.mesaTeste.situacao === 'conectado' && window.mesaTeste.pedacos.levas.size === 1, null, 30_000)
await parado(p)
const c4 = await chegou(p)
conferir(c4.x0 === 0 && c4.x1 > 1500, 'depois da queda, volta tudo o que já tinha sido visto')

await mexer(() => window.mesaTeste.pausar(true))
const beto = await abrirJogador(navegador, m.codigo, 'Beto', { erros })
await beto.pagina.waitForTimeout(500)
conferir(await beto.pagina.evaluate(() => !window.mesaTeste.pedacos.levas.size && !window.mesaTeste.cena.mapa), 'quem entra com a mesa pausada não recebe nada')
await mexer(() => window.mesaTeste.pausar(false))
await esperar(beto.pagina, 'ao continuar, os pedaços chegam', () => window.mesaTeste.pedacos.levas.size === 1)

await mexer(() => window.mesaTeste.alterar((c) => (c.visaoLigada = false)))
await esperar(p, 'sem névoa nem visão, o mapa vai inteiro', () => document.querySelector('img.fundo')?.naturalWidth === 2100)
conferir(await mexer((id) => JSON.stringify([...window.mesaTeste.salvas.values()]).includes('recortado') === false && !!id, cenaA), 'nada do recorte é gravado')
if (erros.length) throw new Error(erros.join('\n'))
console.log('esconder: ok')
await navegador.close()

async function carga() {
  await porMapa(m.pagina, 4096, 4096)
  await mexer(async () => {
    const s = window.mesaTeste
    const ids = []
    for (let i = 0; i < 5; i++) ids.push(await s.adicionarToken({ nome: `J${i}` }, 400 + i * 700, 2000))
    for (let i = 0; i < 20; i++) await s.adicionarToken({ nome: `M${i}` }, 200 + i * 190, 600)
    s.alterar((c) => {
      c.visaoLigada = true
      c.tokens.forEach((t) => /^J/.test(t.nome) && (t.dono = t.nome))
      for (let i = 0; i < 300; i++) {
        const [x, y] = [((i * 397) % 58) * 70 + 35, ((i * 211) % 57) * 70 + 35]
        c.paredes.push({ id: `w${i}`, x1: x, y1: y, x2: x + (i % 2 ? 140 : 0), y2: y + (i % 2 ? 0 : 140), porta: null })
      }
    })
  })
  const jogadores = await Promise.all([0, 1, 2, 3, 4].map((i) => abrirJogador(navegador, m.codigo, `J${i}`, { erros })))
  await jogadores[0].pagina.waitForTimeout(6000)
  await mexer(() => {
    window.longas = []
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.longas.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] })
    window.contas = []
    const s = window.mesaTeste
    const ver = s.enviarCenaPara.bind(s)
    s.enviarCenaPara = (...a) => {
      const t = performance.now()
      ver(...a)
      window.contas.push(performance.now() - t)
    }
  })
  const resumo = (l) => (l.sort((a, b) => a - b), { n: l.length, mediana: Math.round(l[l.length >> 1] ?? 0), maior: Math.round(l.at(-1) ?? 0) })
  const medir = async (oque, fazer) => {
    await mexer(() => ((window.longas = []), (window.contas = []), (window.quadros = []), (window.fim = false), requestAnimationFrame(function q(t) { window.quadros.push(t); if (!window.fim) requestAnimationFrame(q) })))
    await fazer()
    const r = await mexer(() => ((window.fim = true), { longas: window.longas, contas: window.contas, intervalos: window.quadros.slice(1).map((t, i) => t - window.quadros[i]) }))
    console.log(oque, JSON.stringify({ quadros: resumo(r.intervalos), contas: resumo(r.contas), tarefasLongas: resumo(r.longas) }))
  }
  await medir('5 jogadores andando 5 s', () =>
    Promise.all(
      jogadores.map((j) =>
        j.pagina.evaluate(async () => {
          const s = window.mesaTeste
          const id = s.cena.tokens.find((t) => s.podeMover(t)).id
          for (let i = 0; i < 12; i++) {
            s.passo(id, i % 4 < 2 ? 1 : 0, i % 4 < 2 ? 0 : 1)
            await new Promise((ok) => setTimeout(ok, 400))
          }
        }),
      ),
    ),
  )
  await medir('mestre arrastando um personagem 4 s', () =>
    mexer(async () => {
      const s = window.mesaTeste
      const { id } = s.cena.tokens[0]
      for (let i = 0; i < 240; i++) {
        s.arrastar(id, 400 + i * 8, 2000 + 300 * Math.sin(i / 20))
        await new Promise(requestAnimationFrame)
      }
      s.soltar(id)
    }),
  )
  if (erros.length) throw new Error(erros.join('\n'))
}
