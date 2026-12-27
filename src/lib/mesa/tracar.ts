// Transforma o que o reconhecedor pintou (faixas de parede e de passagem) em riscos retos e portas.
// Puro, testado no Vitest.

import type { Achado } from './reconhecer'
import type { Segmento } from './visao'

/** Uma parede achada; `passagem` = vão ou porta entre duas paredes. */
export interface Risco extends Segmento {
  passagem: boolean
}
interface Ponto {
  x: number
  y: number
}
/** Caminho entre dois nós; os pontos das pontas são os próprios nós, divididos com os vizinhos. */
type Linha = Ponto[]

const longe = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)

/** Marca o que passa do limite forte e o que, passando do fraco, encosta nele. */
function marcar(p: Uint8Array, l: number, a: number, forte: number, fraco: number): Uint8Array {
  const m = new Uint8Array(p.length)
  const fila: number[] = []
  const por = (i: number) => {
    if (!m[i] && p[i] >= fraco) {
      m[i] = 1
      fila.push(i)
    }
  }
  for (let i = 0; i < p.length; i++) if (p[i] >= forte) por(i)
  while (fila.length) {
    const i = fila.pop()!
    const x = i % l
    if (x) por(i - 1)
    if (x < l - 1) por(i + 1)
    if (i >= l) por(i - l)
    if (i < l * (a - 1)) por(i + l)
  }
  return m
}

/** Fecha furos pequenos dentro das faixas, que virariam voltas no traço. */
function taparFuros(m: Uint8Array, l: number, a: number, maximo: number) {
  const visto = new Uint8Array(m.length)
  for (let i = 0; i < m.length; i++) {
    if (m[i] || visto[i]) continue
    const furo = [i]
    visto[i] = 1
    let beirada = false
    for (let k = 0; k < furo.length; k++) {
      const p = furo[k]
      const x = p % l
      if (!x || x === l - 1 || p < l || p >= l * (a - 1)) beirada = true
      for (const q of [x ? p - 1 : p, x < l - 1 ? p + 1 : p, p >= l ? p - l : p, p < l * (a - 1) ? p + l : p]) {
        if (!m[q] && !visto[q]) {
          visto[q] = 1
          furo.push(q)
        }
      }
    }
    if (!beirada && furo.length <= maximo) for (const p of furo) m[p] = 1
  }
}

/** Afina as faixas até um pixel de largura (Zhang-Suen). Devolve também a grossura mais comum delas. */
function afinar(m: Uint8Array, l: number, a: number): { linha: Uint8Array; grossura: number } {
  // Uma margem vazia em volta dispensa conferir a beirada.
  const n = l + 2
  const g = new Uint8Array(n * (a + 2))
  for (let y = 0; y < a; y++) g.set(m.subarray(y * l, (y + 1) * l), (y + 1) * n + 1)
  const cheia = g.reduce((s, v) => s + v, 0)
  const V = [-n, -n + 1, 1, n + 1, n, n - 1, -1, -n - 1]
  let vivos: number[] = []
  for (let i = 0; i < g.length; i++) if (g[i]) vivos.push(i)
  for (let mudou = true; mudou; ) {
    mudou = false
    for (const fase of [0, 1]) {
      const sai = vivos.filter((i) => {
        let [soma, trocas] = [0, 0]
        for (let k = 0; k < 8; k++) {
          const v = g[i + V[k]]
          soma += v
          if (!v && g[i + V[(k + 1) & 7]]) trocas++
        }
        if (soma < 2 || soma > 6 || trocas !== 1) return false
        const [c, d, b, e] = [g[i - n], g[i + 1], g[i + n], g[i - 1]]
        return fase ? !(c && d && e) && !(c && b && e) : !(c && d && b) && !(d && b && e)
      })
      for (const i of sai) g[i] = 0
      if (sai.length) mudou = true
      vivos = vivos.filter((i) => g[i])
    }
  }
  // Escadinhas: sobra um canto que não liga nada.
  for (const i of vivos) {
    const [c, d, b, e] = [g[i - n], g[i + 1], g[i + n], g[i - 1]]
    if ((c && d && !g[i + n - 1] && !b && !e) || (d && b && !g[i - n - 1] && !c && !e) || (b && e && !g[i - n + 1] && !c && !d) || (e && c && !g[i + n + 1] && !b && !d)) g[i] = 0
  }
  const linha = new Uint8Array(l * a)
  let comprimento = 0
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) if (g[(y + 1) * n + x + 1]) linha[y * l + x] = ++comprimento && 1
  }
  return { linha, grossura: comprimento ? cheia / comprimento : 0 }
}

/** Segue o traço fino de nó em nó. */
function seguir(m: Uint8Array, l: number, a: number): Linha[] {
  const V = [-l, 1, l, -1, -l + 1, l + 1, l - 1, -l - 1]
  const vizinhos = (i: number) => {
    const x = i % l
    const r: number[] = []
    for (let k = 0; k < 8; k++) {
      const q = i + V[k]
      if (q < 0 || q >= l * a || !m[q] || Math.abs((q % l) - x) > 1) continue
      // Na diagonal, só se não der para ir pelos lados: senão cada canto viraria um triângulo.
      if (k > 3) {
        const [qx, qy, y] = [q % l, Math.floor(q / l), Math.floor(i / l)]
        if (m[y * l + qx] || m[qy * l + x]) continue
      }
      r.push(q)
    }
    return r
  }
  const nos = new Map<number, Ponto>()
  const ponto = (i: number) => ({ x: (i % l) + 0.5, y: Math.floor(i / l) + 0.5 })
  const ligados = new Map<number, number[]>()
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue
    const v = vizinhos(i)
    ligados.set(i, v)
    if (v.length !== 2) nos.set(i, ponto(i))
  }
  const feitos = new Set<string>()
  const visto = new Uint8Array(m.length)
  const linhas: Linha[] = []
  const andar = (de: number, para: number) => {
    const linha = [nos.get(de)!]
    let [antes, i] = [de, para]
    while (!nos.has(i)) {
      visto[i] = 1
      linha.push(ponto(i))
      const adiante = ligados.get(i)!.find((q) => q !== antes)!
      ;[antes, i] = [i, adiante]
    }
    linha.push(nos.get(i)!)
    feitos.add(`${i} ${antes}`)
    linhas.push(linha)
  }
  for (const i of nos.keys()) for (const q of ligados.get(i)!) if (!feitos.has(`${i} ${q}`)) feitos.add(`${i} ${q}`) && andar(i, q)
  // Voltas sem nó nenhum: qualquer ponto serve de começo.
  for (const i of ligados.keys()) {
    if (visto[i] || nos.has(i)) continue
    nos.set(i, ponto(i))
    andar(i, ligados.get(i)![0])
  }
  return linhas
}

/** Quantas linhas chegam em cada ponto de ponta. */
function graus(linhas: Linha[]): Map<Ponto, number> {
  const r = new Map<Ponto, number>()
  for (const s of linhas) for (const p of [s[0], s[s.length - 1]]) r.set(p, (r.get(p) ?? 0) + 1)
  return r
}

const comprimento = (s: Linha) => s.slice(1).reduce((t, p, i) => t + longe(s[i], p), 0)

/** Emenda as linhas que se encontram num nó de duas pontas. */
function emendar(linhas: Linha[]): Linha[] {
  const pontas = new Map<Ponto, Set<Linha>>()
  const vivas = new Set(linhas)
  const anotar = (s: Linha) => {
    for (const p of [s[0], s[s.length - 1]]) pontas.set(p, (pontas.get(p) ?? new Set()).add(s))
  }
  linhas.forEach(anotar)
  const grau = graus(linhas)
  for (const [p, n] of grau) {
    const juntas = [...pontas.get(p)!]
    if (n !== 2 || juntas.length !== 2) continue
    const [a, b] = juntas
    const nova = [...(a[0] === p ? [...a].reverse() : a), ...(b[0] === p ? b : [...b].reverse()).slice(1)]
    for (const s of juntas) {
      vivas.delete(s)
      pontas.get(s[0])!.delete(s)
      pontas.get(s[s.length - 1])!.delete(s)
    }
    vivas.add(nova)
    anotar(nova)
  }
  return [...vivas]
}

/** Tira os fiapos: pontas soltas mais curtas que a parede é grossa. */
function semFiapos(linhas: Linha[], minimo: number): Linha[] {
  for (let volta = 0; volta < 3; volta++) {
    const grau = graus(linhas)
    const fica = linhas.filter((s) => {
      const soltas = [s[0], s[s.length - 1]].filter((p) => grau.get(p) === 1).length
      return !(soltas === 1 && comprimento(s) < minimo) && !(s[0] === s[s.length - 1] && comprimento(s) < minimo * 2)
    })
    if (fica.length === linhas.length) break
    linhas = emendar(fica)
  }
  return linhas
}

/** Menos pontos, sem sair mais que `folga` do traço (Douglas-Peucker). */
function simplificar(pontos: Linha, folga: number): Linha {
  if (pontos.length < 3) return pontos
  const [a, b] = [pontos[0], pontos[pontos.length - 1]]
  const tamanho = longe(a, b)
  let [onde, maior] = [0, 0]
  for (let i = 1; i < pontos.length - 1; i++) {
    const p = pontos[i]
    const d = tamanho ? Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / tamanho : longe(p, a)
    if (d > maior) [onde, maior] = [i, d]
  }
  if (maior <= folga) return [a, b]
  return [...simplificar(pontos.slice(0, onde + 1), folga).slice(0, -1), ...simplificar(pontos.slice(onde), folga)]
}

/** Refaz a quina que o traço fino cortou: um pedaço curto entre dois compridos vira o encontro deles. */
function comQuinas(s: Linha, curto: number): Linha {
  const r = [...s]
  if (r[0] === r[r.length - 1] && r.length > 3) {
    // Volta fechada: começa no meio do lado mais comprido, para a quina do começo também ser refeita.
    const lados = r.slice(1).map((p, i) => longe(r[i], p))
    const k = lados.indexOf(Math.max(...lados))
    const meio = { x: (r[k].x + r[k + 1].x) / 2, y: (r[k].y + r[k + 1].y) / 2 }
    r.splice(0, r.length, meio, ...r.slice(k + 1, -1), ...r.slice(0, k + 1), meio)
  }
  for (let i = 1; i + 2 < r.length; i++) {
    const [a, b, c, d] = [r[i - 1], r[i], r[i + 1], r[i + 2]]
    const n = longe(b, c)
    if (n > curto || longe(a, b) < n * 1.5 || longe(c, d) < n * 1.5) continue
    const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y]
    const det = ux * vy - uy * vx
    // Só em quinas de verdade: numa curva suave, cada trecho faz pouco ângulo com o seguinte.
    if (Math.abs(det) < 0.6 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) continue
    const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / det
    const q = { x: a.x + ux * t, y: a.y + uy * t }
    if (longe(q, b) <= curto && longe(q, c) <= curto) r.splice(i, 2, q)
  }
  return r
}

/** Endireita o que está quase na horizontal ou na vertical: as paredes seguidas ficam na mesma reta. */
function endireitar(linhas: Linha[], folga: number) {
  for (const [ao, contra] of [['x', 'y'], ['y', 'x']] as const) {
    const pai = new Map<Ponto, Ponto>()
    const raiz = (p: Ponto): Ponto => {
      let r = p
      while (pai.has(r)) r = pai.get(r)!
      return r
    }
    const peso = new Map<Ponto, number>()
    for (const s of linhas) {
      for (let i = 1; i < s.length; i++) {
        const [a, b] = [s[i - 1], s[i]]
        const [d, c] = [Math.abs(a[ao] - b[ao]), Math.abs(a[contra] - b[contra])]
        if (c > Math.min(folga, d * 0.2)) continue
        for (const p of [a, b]) peso.set(p, (peso.get(p) ?? 0) + d)
        const [ra, rb] = [raiz(a), raiz(b)]
        if (ra !== rb) pai.set(ra, rb)
      }
    }
    const grupos = new Map<Ponto, Ponto[]>()
    for (const p of peso.keys()) grupos.set(raiz(p), [...(grupos.get(raiz(p)) ?? []), p])
    for (const g of grupos.values()) {
      const total = g.reduce((t, p) => t + peso.get(p)!, 0)
      const meio = g.reduce((t, p) => t + p[contra] * peso.get(p)!, 0) / total
      // Muitos trechos quase retos, um puxando o outro, podem ser uma curva: essa fica como está.
      if (g.every((p) => Math.abs(p[contra] - meio) <= folga * 1.5)) for (const p of g) p[contra] = meio
    }
  }
}

/** Onde a reta que sai de `p` na direção `d` encontra o segmento; null = não encontra. */
function encontro(p: Ponto, d: Ponto, a: Ponto, b: Ponto): number | null {
  const [sx, sy] = [b.x - a.x, b.y - a.y]
  const det = d.x * sy - d.y * sx
  if (Math.abs(det) < 1e-6) return null
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / det
  const u = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / det
  return u >= -1e-6 && u <= 1 + 1e-6 && t > 0 ? t : null
}

/** Junta riscos seguidos na mesma reta, também através de um encontro com outra parede. */
function juntarRetos(riscos: Risco[]): Risco[] {
  const chave = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`
  const porPonta = new Map<string, Set<Risco>>()
  const vivos = new Set(riscos)
  const anotar = (r: Risco, por: boolean) => {
    for (const k of [chave(r.x1, r.y1), chave(r.x2, r.y2)]) {
      if (!porPonta.has(k)) porPonta.set(k, new Set())
      if (por) porPonta.get(k)!.add(r)
      else porPonta.get(k)!.delete(r)
    }
  }
  riscos.forEach((r) => anotar(r, true))
  for (const inicial of riscos) {
    let r = inicial
    if (!vivos.has(r) || r.passagem) continue
    for (let achou = true; achou; ) {
      achou = false
      for (const [px, py, qx, qy] of [[r.x2, r.y2, r.x1, r.y1], [r.x1, r.y1, r.x2, r.y2]]) {
        for (const o of porPonta.get(chave(px, py))!) {
          if (o === r || o.passagem) continue
          const [fx, fy] = chave(o.x1, o.y1) === chave(px, py) ? [o.x2, o.y2] : [o.x1, o.y1]
          const [ax, ay, bx, by] = [px - qx, py - qy, fx - px, fy - py]
          if (ax * bx + ay * by <= 0 || Math.abs(ax * by - ay * bx) > 0.01 * Math.hypot(ax, ay) * Math.hypot(bx, by)) continue
          for (const velho of [r, o]) {
            vivos.delete(velho)
            anotar(velho, false)
          }
          r = { x1: qx, y1: qy, x2: fx, y2: fy, passagem: false }
          vivos.add(r)
          anotar(r, true)
          achou = true
          break
        }
        if (achou) break
      }
    }
  }
  return [...vivos]
}

export interface Ajuste {
  /** De 0 (só o que é certo) a 1 (também o duvidoso). */
  sensibilidade: number
  /** Lado do quadrado da grade, em pontos da imagem; só serve para o tamanho das passagens. */
  quadrado: number
}

/** Paredes e passagens da imagem reconhecida, em pontos dela. */
export function tracar({ parede, passagem }: Achado, l: number, a: number, { sensibilidade, quadrado }: Ajuste): Risco[] {
  const forte = 255 * (0.85 - 0.6 * sensibilidade)
  const m = marcar(parede, l, a, forte, forte * 0.6)
  taparFuros(m, l, a, 40)
  const { linha, grossura } = afinar(m, l, a)
  if (!grossura) return []
  let linhas = semFiapos(seguir(linha, l, a), grossura * 1.6)

  // Pedaços soltos e curtos são móveis, letras ou sujeira.
  const minimo = Math.max(grossura * 3.5, (1 - sensibilidade) * quadrado * 6)
  const grupos = new Map<Ponto, number>()
  const pai = new Map<Ponto, Ponto>()
  const raiz = (p: Ponto): Ponto => {
    let r = p
    while (pai.has(r)) r = pai.get(r)!
    return r
  }
  for (const s of linhas) {
    const [p, q] = [raiz(s[0]), raiz(s[s.length - 1])]
    if (p !== q) pai.set(p, q)
  }
  for (const s of linhas) grupos.set(raiz(s[0]), (grupos.get(raiz(s[0])) ?? 0) + comprimento(s))
  linhas = linhas.filter((s) => grupos.get(raiz(s[0]))! >= minimo)

  linhas = linhas.map((s) => comQuinas(simplificar(s, Math.max(1, grossura * 0.3)), grossura * 1.5))
  endireitar(linhas, Math.max(1.5, grossura * 0.5))
  linhas = linhas.map((s) => (s[0] === s[s.length - 1] ? s : simplificar(s, 0.75)))

  // Afinar também encurta as pontas soltas: cada uma volta até onde a faixa acaba.
  const grau = graus(linhas)
  for (const s of linhas) {
    for (const [p, antes] of [[s[0], s[1]], [s[s.length - 1], s[s.length - 2]]]) {
      const n = longe(p, antes)
      if (grau.get(p) !== 1 || !n) continue
      const [dx, dy] = [(p.x - antes.x) / n, (p.y - antes.y) / n]
      for (let k = 0; k < grossura * 1.5; k++) {
        const [x, y] = [p.x + dx, p.y + dy].map(Math.floor)
        if (x < 0 || x >= l || y < 0 || y >= a || !m[y * l + x]) break
        p.x += dx
        p.y += dy
      }
    }
  }

  const riscos: Risco[] = linhas.flatMap((s) => s.slice(1).map((p, i) => ({ x1: s[i].x, y1: s[i].y, x2: p.x, y2: p.y, passagem: false })))
  // Pontas soltas: seguem reto até a parede ou a beirada mais próxima, ou atravessam uma passagem até o outro lado.
  const soltas = linhas.flatMap((s) =>
    [[s[0], s[1]], [s[s.length - 1], s[s.length - 2]]].filter(([p]) => grau.get(p) === 1).map(([p, antes]) => {
      const n = longe(p, antes) || 1
      return { p, d: { x: (p.x - antes.x) / n, y: (p.y - antes.y) / n } }
    }),
  )
  const usadas = new Set<Ponto>()
  const vao = Math.max(quadrado * 2.6, grossura * 6)
  const clareza = (p: Ponto, q: Ponto) => {
    const n = Math.max(2, Math.round(longe(p, q)))
    let soma = 0
    for (let i = 0; i <= n; i++) {
      const [x, y] = [p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n].map(Math.floor)
      soma += passagem[Math.min(a - 1, Math.max(0, y)) * l + Math.min(l - 1, Math.max(0, x))]
    }
    return soma / (n + 1) / 255
  }
  const novos: Risco[] = []
  const ligar = (p: Ponto, q: Ponto, porta: boolean) => novos.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y, passagem: porta })
  for (const { p, d } of soltas) {
    if (usadas.has(p)) continue
    // Outra ponta solta, de frente.
    const par = soltas
      .filter((o) => o.p !== p && !usadas.has(o.p) && o.d.x * d.x + o.d.y * d.y < -0.8)
      .map((o) => ({ o, n: longe(p, o.p), ao: (o.p.x - p.x) * d.x + (o.p.y - p.y) * d.y }))
      .filter(({ n, ao }) => n <= vao && ao > 0 && Math.sqrt(Math.max(0, n * n - ao * ao)) <= Math.max(grossura, n * 0.12))
      .sort((x, y) => x.n - y.n)[0]
    let parede: { t: number; q: Ponto } | null = null
    for (const r of riscos) {
      const [i, j] = [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }]
      const t = encontro(p, d, i, j)
      if (t !== null && t > 0.01 && t <= vao && (!parede || t < parede.t)) parede = { t, q: { x: p.x + d.x * t, y: p.y + d.y * t } }
    }
    const alvo = par && (!parede || par.n <= parede.t) ? { q: par.o.p, n: par.n } : parede && { q: parede.q, n: parede.t }
    // Perto da beirada do mapa, a parede vai até ela.
    const beirada = Math.min(...[d.x < -0.5 ? p.x / -d.x : Infinity, d.x > 0.5 ? (l - p.x) / d.x : Infinity, d.y < -0.5 ? p.y / -d.y : Infinity, d.y > 0.5 ? (a - p.y) / d.y : Infinity])
    if (beirada <= grossura * 2 && (!alvo || beirada < alvo.n)) {
      ligar(p, { x: p.x + d.x * beirada, y: p.y + d.y * beirada }, false)
      usadas.add(p)
      continue
    }
    if (!alvo) continue
    const curto = alvo.n <= grossura * 1.8
    const claro = clareza(p, alvo.q)
    if (!curto && claro < 0.45 - 0.35 * sensibilidade - (par && alvo.q === par.o.p ? 0.1 : 0)) continue
    ligar(p, alvo.q, !curto || claro > 0.6)
    usadas.add(p)
    if (par && alvo.q === par.o.p) usadas.add(par.o.p)
  }
  const inteiras = juntarRetos([...riscos, ...novos.filter((r) => !r.passagem)])
  return [...inteiras, ...novos.filter((r) => r.passagem)].filter((r) => Math.hypot(r.x2 - r.x1, r.y2 - r.y1) >= 1)
}

/** O que o mestre apagou da proposta: um toque numa parede ou um retângulo em volta do que não é parede. */
export type Borracha = { x: number; y: number; folga: number } | { x: number; y: number; l: number; a: number }

/** Os riscos sem o que foi apagado; do que passa pelo retângulo, sobra a parte de fora. */
export function apagar(riscos: Risco[], borrachas: Borracha[]): Risco[] {
  return borrachas.reduce((restam, b) => {
    if ('folga' in b) {
      const perto = restam.map((r) => ({ r, d: distancia(r, b) })).sort((p, q) => p.d - q.d)[0]
      return perto && perto.d <= b.folga ? restam.filter((r) => r !== perto.r) : restam
    }
    return restam.flatMap((r) => {
      const [dx, dy] = [r.x2 - r.x1, r.y2 - r.y1]
      let [de, ate] = [0, 1]
      for (const [p, q] of [[-dx, r.x1 - b.x], [dx, b.x + b.l - r.x1], [-dy, r.y1 - b.y], [dy, b.y + b.a - r.y1]]) {
        if (!p && q < 0) return [r]
        if (p < 0) de = Math.max(de, q / p)
        if (p > 0) ate = Math.min(ate, q / p)
      }
      if (de >= ate) return [r]
      // Uma porta pela metade não serve.
      if (r.passagem) return []
      return [[0, de], [ate, 1]]
        .filter(([i, f]) => (f - i) * Math.hypot(dx, dy) >= 2)
        .map(([i, f]) => ({ x1: r.x1 + dx * i, y1: r.y1 + dy * i, x2: r.x1 + dx * f, y2: r.y1 + dy * f, passagem: false }))
    })
  }, riscos)
}

function distancia(r: Risco, p: Ponto): number {
  const [dx, dy] = [r.x2 - r.x1, r.y2 - r.y1]
  const u = Math.max(0, Math.min(1, ((p.x - r.x1) * dx + (p.y - r.y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - r.x1 - dx * u, p.y - r.y1 - dy * u)
}
