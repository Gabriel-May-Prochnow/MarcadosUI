// Acha as paredes desenhadas no mapa: partes escuras e grossas (a parede ou o vazio em volta das salas).
// A conta é pura, testada no Vitest; só a leitura da imagem usa o navegador.

import type { Segmento } from './visao'

/** Mais escuro que isto conta como parede (0 = preto, 255 = branco). */
const ESCURO = 60
const LADO = 1200
type Ponto = [number, number]

/** Encolhe (ou cresce) a parte marcada em `r` pixels para cada lado. */
function ajustar(m: Uint8Array, l: number, a: number, r: number, crescer: boolean): Uint8Array {
  const passar = (de: Uint8Array, n: number, linhas: number, passo: number, pulo: number) => {
    const para = new Uint8Array(de.length)
    for (let k = 0; k < linhas; k++) {
      for (let i = 0, soma = 0, p = 0; i < n; i++) {
        // Quantos marcados há na janela de i - r a i + r.
        if (!i) for (; p <= r && p < n; p++) soma += de[k * pulo + p * passo]
        else {
          if (i + r < n) soma += de[k * pulo + (i + r) * passo]
          if (i - r - 1 >= 0) soma -= de[k * pulo + (i - r - 1) * passo]
        }
        const janela = Math.min(n - 1, i + r) - Math.max(0, i - r) + 1
        para[k * pulo + i * passo] = crescer ? +(soma > 0) : +(soma === janela)
      }
    }
    return para
  }
  return passar(passar(m, l, a, 1, l), a, l, l, 1)
}

/** Apaga manchas menores que `minimo` pixels (móveis, letras, sujeira). */
function semManchas(m: Uint8Array, l: number, a: number, minimo: number) {
  const visto = new Uint8Array(m.length)
  for (let i = 0; i < m.length; i++) {
    if (!m[i] || visto[i]) continue
    const mancha = [i]
    visto[i] = 1
    for (let k = 0; k < mancha.length; k++) {
      const p = mancha[k]
      const x = p % l
      for (const [q, vale] of [[p - 1, x > 0], [p + 1, x < l - 1], [p - l, p >= l], [p + l, p < l * (a - 1)]] as [number, boolean][]) {
        if (vale && m[q] && !visto[q]) {
          visto[q] = 1
          mancha.push(q)
        }
      }
    }
    if (mancha.length < minimo) for (const p of mancha) m[p] = 0
  }
}

/** Contornos entre a parte marcada e o resto. A beirada da imagem não conta. */
function contornos(m: Uint8Array, l: number, a: number): Ponto[][] {
  const n = l + 1
  const saidas = new Map<number, number[]>()
  const entradas = new Map<number, number>()
  const ligar = (x1: number, y1: number, x2: number, y2: number) => {
    const [de, ate] = [y1 * n + x1, y2 * n + x2]
    saidas.set(de, [...(saidas.get(de) ?? []), ate])
    entradas.set(ate, (entradas.get(ate) ?? 0) + 1)
  }
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      if (!m[y * l + x]) continue
      if (y > 0 && !m[(y - 1) * l + x]) ligar(x, y, x + 1, y)
      if (x < l - 1 && !m[y * l + x + 1]) ligar(x + 1, y, x + 1, y + 1)
      if (y < a - 1 && !m[(y + 1) * l + x]) ligar(x + 1, y + 1, x, y + 1)
      if (x > 0 && !m[y * l + x - 1]) ligar(x, y + 1, x, y)
    }
  }
  const seguir = (inicio: number): Ponto[] => {
    const linha: Ponto[] = [[inicio % n, Math.floor(inicio / n)]]
    for (let p: number | undefined = saidas.get(inicio)?.pop(); p !== undefined; p = saidas.get(p)?.pop()) {
      linha.push([p % n, Math.floor(p / n)])
      if (p === inicio) break
    }
    return linha
  }
  const linhas: Ponto[][] = []
  // Primeiro as que começam na beirada; depois as que se fecham.
  for (const [p, s] of saidas) while (s.length > (entradas.get(p) ?? 0)) linhas.push(seguir(p))
  for (const [p, s] of saidas) while (s.length) linhas.push(seguir(p))
  return linhas
}

/** Menos pontos, sem sair mais que `folga` do desenho original (Douglas-Peucker). */
function simplificar(pontos: Ponto[], folga: number): Ponto[] {
  if (pontos.length < 3) return pontos
  const [a, b] = [pontos[0], pontos[pontos.length - 1]]
  const tamanho = Math.hypot(b[0] - a[0], b[1] - a[1])
  let [longe, maior] = [0, 0]
  for (let i = 1; i < pontos.length - 1; i++) {
    const p = pontos[i]
    // Contorno fechado começa e termina no mesmo lugar: vale a distância até ele.
    const d = tamanho ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / tamanho : Math.hypot(p[0] - a[0], p[1] - a[1])
    if (d > maior) [longe, maior] = [i, d]
  }
  if (maior <= folga) return [a, b]
  return [...simplificar(pontos.slice(0, longe + 1), folga).slice(0, -1), ...simplificar(pontos.slice(longe), folga)]
}

/**
 * Paredes de uma imagem em tons de cinza. `quadrado` é o lado da grade, em pixels dela. Devolve null se
 * o mapa não tiver paredes escuras claras o bastante ou se dariam mais de `limite`.
 */
export function paredesDaImagem(cinza: Uint8ClampedArray, l: number, a: number, quadrado: number, limite: number): Segmento[] | null {
  let m: Uint8Array = Uint8Array.from(cinza, (c) => +(c < ESCURO))
  // Encolher e crescer de volta some com as linhas finas: a grade e os traços do desenho.
  const fino = Math.max(1, Math.round(quadrado * 0.04))
  m = ajustar(ajustar(m, l, a, fino, false), l, a, fino, true)
  semManchas(m, l, a, quadrado * quadrado * 0.3)
  const parte = m.reduce((s, v) => s + v, 0) / m.length
  if (parte < 0.005 || parte > 0.9) return null
  const linhas = contornos(m, l, a).filter((c) => c.length > quadrado)
  for (const folga of [0.06, 0.1, 0.16]) {
    const segmentos = linhas.flatMap((c) => {
      const s = simplificar(c, Math.max(1, quadrado * folga))
      return s.slice(1).map(([x2, y2], i) => ({ x1: s[i][0], y1: s[i][1], x2, y2 }))
    })
    if (segmentos.length && segmentos.length <= limite) return segmentos
  }
  return null
}

/** Lê o mapa (imagem parada) e devolve as paredes no tamanho em que ele aparece na mesa. */
export async function acharParedes(blob: Blob, mapa: { largura: number; altura: number }, quadrado: number, limite: number): Promise<Segmento[] | null> {
  const bitmap = await createImageBitmap(blob)
  const f = Math.min(1, LADO / Math.max(bitmap.width, bitmap.height))
  const [l, a] = [Math.max(1, Math.round(bitmap.width * f)), Math.max(1, Math.round(bitmap.height * f))]
  const canvas = document.createElement('canvas')
  canvas.width = l
  canvas.height = a
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  // Fundo transparente é vazio, não parede.
  g.fillStyle = '#fff'
  g.fillRect(0, 0, l, a)
  g.drawImage(bitmap, 0, 0, l, a)
  bitmap.close()
  const { data } = g.getImageData(0, 0, l, a)
  const cinza = new Uint8ClampedArray(l * a)
  for (let i = 0; i < cinza.length; i++) cinza[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11
  const [ex, ey] = [mapa.largura / l, mapa.altura / a]
  return paredesDaImagem(cinza, l, a, quadrado / ex, limite)?.map((s) => ({ x1: s.x1 * ex, y1: s.y1 * ey, x2: s.x2 * ex, y2: s.y2 * ey })) ?? null
}
