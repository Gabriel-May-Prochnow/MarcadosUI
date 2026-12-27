// Acha a sala em volta de um ponto do mapa: o pedaço fechado por paredes e portas. Puro, testado no Vitest.

import type { Segmento } from './visao'

/** Lado maior, em casas, do desenho em que a conta é feita. */
const LADO = 900

/**
 * Contorno da sala em que `ponto` está, em pixels do mapa (x e y alternados), já com a parede em volta.
 * As portas contam como fechadas, e um vão estreito também para a sala. Salas inteiras cercadas por esta (o miolo de um corredor em volta) ficam de fora.
 */
export function salaNoPonto(ponto: { x: number; y: number }, paredes: Segmento[], mapa: { largura: number; altura: number }, quadrado: number, limite: number): number[] | null {
  // Uma casa vazia em volta: a beirada do mapa fecha a sala.
  const f = Math.min(1, LADO / Math.max(mapa.largura, mapa.altura))
  const [l, a] = [Math.ceil(mapa.largura * f) + 2, Math.ceil(mapa.altura * f) + 2]
  const casa = (v: number) => Math.floor(v * f) + 1
  const m = new Uint8Array(l * a)
  const PAREDE = 1
  const SALA = 2
  for (let x = 0; x < l; x++) m[x] = m[(a - 1) * l + x] = PAREDE
  for (let y = 0; y < a; y++) m[y * l] = m[y * l + l - 1] = PAREDE
  for (const s of paredes) riscar(m, l, a, casa(s.x1), casa(s.y1), casa(s.x2), casa(s.y2))

  const inicio = casa(ponto.y) * l + casa(ponto.x)
  if (m[inicio] !== 0) return null
  // Vão estreito também separa salas, mesmo sem porta: a sala é por onde passa uma roda desta largura.
  // Num corredor apertado ela não cabe, e aí vale uma menor.
  const espaco = distancias(m, l, a)
  let sala: number[] = []
  for (const r of [0.6, 0.4, 0.2, 0]) {
    const raio = Math.round(quadrado * f * r)
    // O toque pode ser num canto, onde a roda não encosta.
    const centro = espalhar(m, l, a, [inicio], raio * 1.5).find((q) => espaco[q] > raio)
    if (centro === undefined) continue
    const cabe = Uint8Array.from(espaco, (d) => +(d <= raio))
    // Da roda até as paredes, e o lugar tocado, se ele ficou num canto.
    sala = espalhar(m, l, a, [...espalhar(cabe, l, a, [centro]), inicio], raio)
    break
  }
  for (const q of sala) m[q] = SALA
  // Colunas e móveis: o que ficou solto no meio e é pequeno vai junto.
  const visto = new Uint8Array(m.length)
  for (let i = 0; i < m.length; i++) {
    if (m[i] === SALA || visto[i]) continue
    const ilha = [i]
    visto[i] = 1
    for (let k = 0; k < ilha.length; k++) {
      const [x, y] = [ilha[k] % l, Math.floor(ilha[k] / l)]
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const q = ilha[k] + dy * l + dx
          if (x + dx < 0 || x + dx >= l || y + dy < 0 || y + dy >= a || visto[q] || m[q] === SALA) continue
          visto[q] = 1
          ilha.push(q)
        }
      }
    }
    // A primeira ilha começa no canto: é o lado de fora.
    if (i && ilha.length < (quadrado * f) ** 2 * 6) for (const q of ilha) m[q] = SALA
  }
  // A própria parede aparece junto com a sala: até onde ela costuma ter de grossura.
  const cresce = Math.max(1, Math.round(quadrado * f * 0.12))
  let mancha: Uint8Array = Uint8Array.from(m, (v) => +(v === SALA))
  for (let n = 0; n < cresce; n++) {
    const maior = mancha.slice()
    for (let y = 1; y < a - 1; y++) for (let x = 1; x < l - 1; x++) if (!mancha[y * l + x] && (mancha[y * l + x - 1] || mancha[y * l + x + 1] || mancha[(y - 1) * l + x] || mancha[(y + 1) * l + x])) maior[y * l + x] = 1
    mancha = maior
  }

  const voltas = contornos(mancha, l, a)
  for (let folga = 0.8; folga < 20; folga *= 1.6) {
    const simples = voltas.map((v) => simplificar(v, folga)).filter((v) => v.length > 3)
    const pontos = emendarFuros(simples)
    if (pontos.length * 2 > limite) continue
    if (pontos.length < 3) return null
    return pontos.flatMap(([x, y]) => [Math.round(Math.min(mapa.largura, Math.max(0, (x - 1) / f)) * 10) / 10, Math.round(Math.min(mapa.altura, Math.max(0, (y - 1) / f)) * 10) / 10])
  }
  return null
}

/** Até onde se chega a partir de `de`, sem passar por casa ocupada, em até `passos`. Alterna 4 e 8 vizinhos: fica quase redondo. */
function espalhar(ocupada: Uint8Array, l: number, a: number, de: number[], passos = Infinity): number[] {
  const visto = new Uint8Array(l * a)
  for (const q of de) visto[q] = 1
  const todas = [...de]
  let inicio = 0
  for (let n = 0; n < passos && inicio < todas.length; n++) {
    const fim = todas.length
    // Sem limite de passos, só os 4 lados: na diagonal passaria entre duas paredes que se tocam.
    const lados = n % 2 && passos < Infinity ? [-1, 1, -l, l, -l - 1, -l + 1, l - 1, l + 1] : [-1, 1, -l, l]
    for (; inicio < fim; inicio++) {
      const p = todas[inicio]
      for (const [i, d] of lados.entries()) {
        const q = p + d
        if (visto[q] || ocupada[q]) continue
        if (i > 3 && (ocupada[p + Math.sign(d) * l] || ocupada[q - Math.sign(d) * l])) continue
        visto[q] = 1
        todas.push(q)
      }
    }
  }
  return todas
}

/** Distância de cada casa até a parede mais perto. */
function distancias(m: Uint8Array, l: number, a: number): Float32Array {
  const d = Float32Array.from(m, (v) => (v ? 0 : 1e6))
  const [reto, torto] = [0.96, 1.36]
  for (let y = 1; y < a; y++) for (let x = 1; x < l - 1; x++) d[y * l + x] = Math.min(d[y * l + x], d[y * l + x - 1] + reto, d[(y - 1) * l + x] + reto, d[(y - 1) * l + x - 1] + torto, d[(y - 1) * l + x + 1] + torto)
  for (let y = a - 2; y >= 0; y--) for (let x = l - 2; x > 0; x--) d[y * l + x] = Math.min(d[y * l + x], d[y * l + x + 1] + reto, d[(y + 1) * l + x] + reto, d[(y + 1) * l + x + 1] + torto, d[(y + 1) * l + x - 1] + torto)
  return d
}

type Par = [number, number]

/** Risca uma reta sem deixar passagem na diagonal. */
function riscar(m: Uint8Array, l: number, a: number, x1: number, y1: number, x2: number, y2: number) {
  const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
  let antes: Par | null = null
  const por = (x: number, y: number) => {
    if (x >= 0 && x < l && y >= 0 && y < a) m[y * l + x] = 1
  }
  for (let i = 0; i <= n; i++) {
    const [x, y] = [Math.round(x1 + ((x2 - x1) * i) / n), Math.round(y1 + ((y2 - y1) * i) / n)]
    if (antes && antes[0] !== x && antes[1] !== y) por(antes[0], y)
    por(x, y)
    antes = [x, y]
  }
}

/** Voltas em torno da mancha: a de fora num sentido, as dos furos no outro. A maior vem primeiro. */
function contornos(m: Uint8Array, l: number, a: number): Par[][] {
  const n = l + 1
  const saidas = new Map<number, number[]>()
  const ligar = (x1: number, y1: number, x2: number, y2: number) => {
    const de = y1 * n + x1
    const lista = saidas.get(de)
    if (lista) lista.push(y2 * n + x2)
    else saidas.set(de, [y2 * n + x2])
  }
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      if (!m[y * l + x]) continue
      if (!y || !m[(y - 1) * l + x]) ligar(x, y, x + 1, y)
      if (x === l - 1 || !m[y * l + x + 1]) ligar(x + 1, y, x + 1, y + 1)
      if (y === a - 1 || !m[(y + 1) * l + x]) ligar(x + 1, y + 1, x, y + 1)
      if (!x || !m[y * l + x - 1]) ligar(x, y + 1, x, y)
    }
  }
  const voltas: Par[][] = []
  for (const [inicio, s] of saidas) {
    while (s.length) {
      const volta: Par[] = []
      let p = inicio
      do {
        volta.push([p % n, Math.floor(p / n)])
        p = saidas.get(p)!.pop()!
      } while (p !== inicio)
      volta.push(volta[0])
      voltas.push(volta)
    }
  }
  return voltas.sort((x, y) => Math.abs(area(y)) - Math.abs(area(x)))
}

const area = (v: Par[]) => v.reduce((s, [x, y], i) => s + x * v[(i + 1) % v.length][1] - v[(i + 1) % v.length][0] * y, 0) / 2

/** Menos pontos, sem sair mais que `folga` do contorno (Douglas-Peucker). */
function simplificar(pontos: Par[], folga: number): Par[] {
  if (pontos.length < 3) return pontos
  const [a, b] = [pontos[0], pontos[pontos.length - 1]]
  const tamanho = Math.hypot(b[0] - a[0], b[1] - a[1])
  let [onde, maior] = [0, 0]
  for (let i = 1; i < pontos.length - 1; i++) {
    const p = pontos[i]
    const d = tamanho ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / tamanho : Math.hypot(p[0] - a[0], p[1] - a[1])
    if (d > maior) [onde, maior] = [i, d]
  }
  if (maior <= folga) return [a, b]
  return [...simplificar(pontos.slice(0, onde + 1), folga).slice(0, -1), ...simplificar(pontos.slice(onde), folga)]
}

/** Uma volta só: cada furo entra por uma ponte de ida e volta, que não ocupa área. */
function emendarFuros(voltas: Par[][]): Par[] {
  if (!voltas.length) return []
  let fora = voltas[0].slice(0, -1)
  for (const furo of voltas.slice(1)) {
    const v = furo.slice(0, -1)
    let melhor = { d: Infinity, i: 0, k: 0 }
    fora.forEach((p, i) => v.forEach((q, k) => {
      const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
      if (d < melhor.d) melhor = { d, i, k }
    }))
    const { i, k } = melhor
    fora = [...fora.slice(0, i + 1), ...v.slice(k), ...v.slice(0, k + 1), ...fora.slice(i)]
  }
  return fora
}
