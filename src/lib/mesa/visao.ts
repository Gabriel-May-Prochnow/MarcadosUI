// Paredes, portas e o que cada token enxerga. Puro, testado no Vitest.

import type { Cena, Parede } from './cena'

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
    for (const s of todos) {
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
  return pontos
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
export const bloqueios = (cena: Cena): Parede[] => cena.paredes.filter((p) => p.porta !== 'aberta')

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
