// Paredes, portas e o que cada token enxerga. Puro, testado no Vitest.

import { dimensoes, TOKEN_MIN, tokenSchema, type Cena, type Parede, type Token } from './cena'

export interface Segmento {
  x1: number
  y1: number
  x2: number
  y2: number
}
interface Ponto {
  x: number
  y: number
}

/** Em quantas direções os segmentos são separados. */
const FATIAS = 360

/** Área que se vê de um ponto: a luz para em cada segmento. O contorno fecha a conta (a beirada do mapa). */
export function areaVisivel(de: Ponto, segmentos: Segmento[], contorno: { largura: number; altura: number }): Ponto[] {
  const { largura: l, altura: a } = contorno
  const todos = [
    ...segmentos,
    { x1: 0, y1: 0, x2: l, y2: 0 },
    { x1: l, y1: 0, x2: l, y2: a },
    { x1: l, y1: a, x2: 0, y2: a },
    { x1: 0, y1: a, x2: 0, y2: 0 },
  ]
  // Cada raio só confere os segmentos que ficam na direção dele: com centenas de paredes, a conta inteira travaria o arrasto.
  const fatias: Segmento[][] = Array.from({ length: FATIAS }, () => [])
  const fatia = (ang: number) => Math.floor(((ang + Math.PI) / (2 * Math.PI)) * FATIAS)
  for (const s of todos) {
    const a1 = Math.atan2(s.y1 - de.y, s.x1 - de.x)
    let abertura = Math.atan2(s.y2 - de.y, s.x2 - de.x) - a1
    if (abertura > Math.PI) abertura -= 2 * Math.PI
    if (abertura < -Math.PI) abertura += 2 * Math.PI
    // Em cima da parede (ou quase), a direção das pontas não diz nada: vale para todos os lados.
    const tudo = projetar(de, s).distancia < 1
    const [i, f] = tudo ? [0, FATIAS - 1] : [fatia(Math.min(a1, a1 + abertura)) - 1, fatia(Math.max(a1, a1 + abertura)) + 1]
    for (let k = i; k <= f; k++) fatias[((k % FATIAS) + FATIAS) % FATIAS].push(s)
  }
  // Um raio em cada ponta e outros dois logo ao lado, para passar rente à quina.
  const angulos: number[] = []
  for (const s of todos) {
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      const ang = Math.atan2(y - de.y, x - de.x)
      angulos.push(ang - 1e-4, ang, ang + 1e-4)
    }
  }
  angulos.sort((x, y) => x - y)
  const pontos: Ponto[] = []
  for (const ang of angulos) {
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    let perto = Infinity
    for (const s of fatias[((fatia(ang) % FATIAS) + FATIAS) % FATIAS]) {
      const sx = s.x2 - s.x1
      const sy = s.y2 - s.y1
      const det = dx * sy - dy * sx
      if (Math.abs(det) < 1e-9) continue
      const t = ((s.x1 - de.x) * sy - (s.y1 - de.y) * sx) / det
      const u = ((s.x1 - de.x) * dy - (s.y1 - de.y) * dx) / det
      if (t >= 0 && t < perto && u >= -1e-6 && u <= 1 + 1e-6) perto = t
    }
    if (perto < Infinity) pontos.push({ x: Math.round((de.x + dx * perto) * 10) / 10, y: Math.round((de.y + dy * perto) * 10) / 10 })
  }
  return semSobras(pontos)
}

/** Tira os pontos no meio de uma reta: sobram só as quinas, e a tela desenha bem menos. */
function semSobras(pontos: Ponto[]): Ponto[] {
  const r: Ponto[] = []
  for (const p of pontos) {
    for (let n = r.length; n > 1; n--) {
      const [a, b] = [r[n - 2], r[n - 1]]
      const tamanho = Math.hypot(p.x - a.x, p.y - a.y)
      const segue = (b.x - a.x) * (p.x - b.x) + (b.y - a.y) * (p.y - b.y) >= 0
      if (!segue || Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) > 0.1 * tamanho) break
      r.pop()
    }
    if (!r.length || r[r.length - 1].x !== p.x || r[r.length - 1].y !== p.y) r.push(p)
  }
  return r
}

/** O ponto está dentro da área vista? */
export function enxerga(area: Ponto[], p: Ponto): boolean {
  let dentro = false
  area.forEach((a, i) => {
    const b = area[(i + 1) % area.length]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  })
  return dentro
}

/** O que segura a visão: paredes e portas fechadas. */
export const bloqueios = (cena: Pick<Cena, 'paredes'>): Parede[] => cena.paredes.filter((p) => p.porta !== 'aberta')

/** Quem vai de `a` até `b` em linha reta passa por algum destes? Sair de cima da parede pode; parar em cima, não. */
export function atravessa(paredes: Segmento[], a: Ponto, b: Ponto): boolean {
  const lado = (s: Segmento, p: Ponto) => Math.sign((s.x2 - s.x1) * (p.y - s.y1) - (s.y2 - s.y1) * (p.x - s.x1))
  const doCaminho = (x: number, y: number) => Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x))
  return paredes.some((s) => {
    const de = lado(s, a)
    return de !== 0 && lado(s, b) !== de && doCaminho(s.x1, s.y1) * doCaminho(s.x2, s.y2) <= 0
  })
}

/** Tudo que ilumina: tokens à mostra e as luzes paradas do mapa. */
export const fontesDeLuz = (cena: Pick<Cena, 'tokens' | 'luzes'>): Token[] => [
  ...cena.tokens.filter((t) => t.luz !== null && !t.oculto),
  ...cena.luzes.map((l) => tokenSchema.parse({ id: `luz-${l.id}`, nome: '', imagem: null, cor: '#ffffff', jogadorMove: false, x: l.x, y: l.y, tamanho: TOKEN_MIN, luz: l.metros })),
]

/** `areaVisivel` que lembra os lugares já calculados, enquanto as paredes forem as mesmas. */
export function comMemoria(paredes: Segmento[], contorno: { largura: number; altura: number }): (de: Ponto) => Ponto[] {
  const feitas = new Map<string, Ponto[]>()
  return (de) => {
    const chave = `${de.x} ${de.y}`
    let area = feitas.get(chave)
    if (!area) {
      if (feitas.size > 200) feitas.clear()
      feitas.set(chave, (area = areaVisivel(de, paredes, contorno)))
    }
    return area
  }
}

/** Parte do mapa que se enxerga (ou se ilumina) de um lugar. */
export interface Vista {
  id: string
  de: Ponto
  area: Ponto[]
  /** A mesma área em texto, para comparar duas vistas. */
  d: string
  /** Em pixels do mapa; null = sem limite. */
  raio: number | null
  /** Só vale o pedaço que esta luz também alcança. */
  luz?: Vista
}

/** O que estes tokens enxergam, contando as luzes da cena. `de` = de onde cada um olha. */
export function vistasDe(cena: Cena, olhos: string[], de: (t: Token) => Ponto, areaDe = comMemoria(bloqueios(cena), dimensoes(cena))): Vista[] {
  const pixels = (metros: number) => (metros / cena.grade.metros) * cena.grade.tamanho
  const vista = (t: Token, raio: number | null): Vista => {
    const p = de(t)
    const area = areaDe(p)
    return { id: t.id, de: { x: p.x, y: p.y }, area, raio, d: area.map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join('') + 'Z' }
  }
  const corpo = (t: Token) => (t.tamanho * cena.grade.tamanho) / 2
  const luzes = fontesDeLuz(cena).map((t) => vista(t, pixels(t.luz!) + corpo(t)))
  return olhos.flatMap((id) => {
    const t = cena.tokens.find((x) => x.id === id)
    if (!t) return []
    if (t.alcance === null && !cena.escuro) return [vista(t, null)]
    const propria = vista(t, Math.max(pixels(t.alcance ?? 0), corpo(t)))
    return [propria, ...luzes.map((luz) => ({ ...propria, id: `${id}-${luz.id}`, raio: null, luz }))]
  })
}

/** Alguma parte de um token (centro e meio lado) aparece nesta vista? */
export function naVista(v: Vista, p: Ponto, meioLado: number): boolean {
  return (v.raio === null || Math.hypot(p.x - v.de.x, p.y - v.de.y) <= v.raio + meioLado) && enxerga(v.area, p) && (!v.luz || naVista(v.luz, p, meioLado))
}

/** Distância do ponto ao segmento e a posição (0 a 1) do lugar mais perto nele. */
export function projetar(p: Ponto, s: Segmento): { distancia: number; u: number } {
  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  const tamanho = dx * dx + dy * dy
  const u = tamanho ? Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / tamanho)) : 0
  return { distancia: Math.hypot(p.x - (s.x1 + u * dx), p.y - (s.y1 + u * dy)), u }
}

/** Ponta de parede mais perto, para as paredes se encontrarem sem deixar fresta; sem nenhuma, o próprio ponto. */
export function grudar(paredes: Segmento[], p: Ponto, folga: number): Ponto {
  let melhor = p
  let menor = folga
  for (const s of paredes) {
    for (const q of [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]) {
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (d <= menor) [melhor, menor] = [q, d]
    }
  }
  return melhor
}

/** Põe uma porta. Marcada em cima de uma parede, abre o vão nela; fora de parede, fica solta. */
export function comPorta(paredes: Parede[], porta: Segmento, folga: number, novoId: () => string): Parede[] {
  const a = { x: porta.x1, y: porta.y1 }
  const b = { x: porta.x2, y: porta.y2 }
  const i = paredes.findIndex((s) => !s.porta && projetar(a, s).distancia <= folga && projetar(b, s).distancia <= folga)
  if (i < 0) return [...paredes, { id: novoId(), ...porta, porta: 'fechada' }]
  const s = paredes[i]
  const [u1, u2] = [projetar(a, s).u, projetar(b, s).u].sort((x, y) => x - y)
  const em = (u: number) => ({ x: s.x1 + (s.x2 - s.x1) * u, y: s.y1 + (s.y2 - s.y1) * u })
  const [p1, p2] = [em(u1), em(u2)]
  const partes: Parede[] = []
  if (u1 > 0) partes.push({ id: novoId(), x1: s.x1, y1: s.y1, x2: p1.x, y2: p1.y, porta: null })
  partes.push({ id: novoId(), x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, porta: 'fechada' })
  if (u2 < 1) partes.push({ id: novoId(), x1: p2.x, y1: p2.y, x2: s.x2, y2: s.y2, porta: null })
  return [...paredes.slice(0, i), ...partes, ...paredes.slice(i + 1)]
}

/** Parede ou porta mais perto do ponto. */
export function paredePerto(paredes: Parede[], p: Ponto, folga: number): Parede | undefined {
  return paredes
    .map((s) => ({ s, d: projetar(p, s).distancia }))
    .filter(({ d }) => d <= folga)
    .sort((x, y) => x.d - y.d)[0]?.s
}
