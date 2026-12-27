import type { Area } from '../lib/mesa/cena'
import { partesDoTraco } from '../lib/mesa/pincel'

// Formas de revelar e cobrir a névoa.
export const FORMAS_NEVOA = { retangulo: 'Retângulo', circulo: 'Círculo', poligono: 'Polígono', pincel: 'Pincel', sala: 'Sala' } as const
export type FormaNevoa = keyof typeof FORMAS_NEVOA
/** Formatos do pincel; "casas" pinta quadrados (ou hexágonos e losangos) inteiros da grade. */
export const PONTAS = { redonda: 'Redondo', quadrada: 'Quadrado', losango: 'Losango', casas: 'Casas da grade' } as const
export type PontaNevoa = keyof typeof PONTAS

/** O ponto está no polígono? Conta as voltas, como o desenho na tela. */
function noPoligono(p: number[], x: number, y: number): boolean {
  let voltas = 0
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const lado = (p[i] - p[j]) * (y - p[j + 1]) - (x - p[j]) * (p[i + 1] - p[j + 1])
    if (p[j + 1] <= y && p[i + 1] > y && lado > 0) voltas++
    else if (p[j + 1] > y && p[i + 1] <= y && lado < 0) voltas--
  }
  return voltas !== 0
}

function noTraco(p: number[], raio: number, x: number, y: number): boolean {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [dx, dy] = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]
    const u = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1)))
    if (Math.hypot(x - p[i] - u * dx, y - p[i + 1] - u * dy) <= raio) return true
  }
  return false
}

/** Diz se um ponto está coberto: vale a última área que passa por ele, e fora de todas é névoa. */
export function conferirNevoa(areas: Area[]): (x: number, y: number) => boolean {
  const prontas = areas
    .map((a) => {
      if (!('pontos' in a)) return { a, partes: null, x1: a.x, y1: a.y, x2: a.x + a.l, y2: a.y + a.a }
      // O hexágono é um pouco mais alto que largo, e o losango da grade, mais largo que o lado dele.
      const folga = (a.largura ?? 0) * (a.ponta === 'hexagonos' ? 0.6 : a.ponta === 'isometricas' || a.ponta === 'dimetricas' ? 0.75 : 0.5)
      let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity]
      a.pontos.forEach((n, i) => {
        if (i % 2) [y1, y2] = [Math.min(y1, n), Math.max(y2, n)]
        else [x1, x2] = [Math.min(x1, n), Math.max(x2, n)]
      })
      return { a, partes: partesDoTraco(a), x1: x1 - folga, y1: y1 - folga, x2: x2 + folga, y2: y2 + folga }
    })
    .reverse()
  return (x, y) => {
    const ultima = prontas.find(({ a, partes, x1, y1, x2, y2 }) => {
      if (x < x1 || x > x2 || y < y1 || y > y2) return false
      if (!('pontos' in a)) return true
      if (partes) return partes.some((p) => noPoligono(p, x, y))
      return a.largura ? noTraco(a.pontos, a.largura / 2, x, y) : noPoligono(a.pontos, x, y)
    })
    return ultima?.a.modo !== 'revelar'
  }
}

/** O token está todo embaixo da névoa? Olha o centro e pontos até perto da borda. `achatado`: ver `chao.ts`. */
export function tokenCoberto(coberto: (x: number, y: number) => boolean, t: { x: number; y: number }, meioLado: number, achatado = 1): boolean {
  for (const dx of [0, -0.9, 0.9, -0.45, 0.45]) for (const dy of [0, -0.9, 0.9, -0.45, 0.45]) if (!coberto(t.x + dx * meioLado, t.y + (dy * meioLado) / achatado)) return false
  return true
}

/** `tokenCoberto` que lembra a resposta de cada lugar: a cada quadro de um arrasto só o token que andou é conferido. */
export function conferirTokens(coberto: (x: number, y: number) => boolean, achatado = 1): (t: { x: number; y: number }, meioLado: number) => boolean {
  const feitos = new Map<string, boolean>()
  return (t, meioLado) => {
    const chave = `${t.x} ${t.y} ${meioLado}`
    let r = feitos.get(chave)
    if (r === undefined) {
      if (feitos.size > 1000) feitos.clear()
      feitos.set(chave, (r = tokenCoberto(coberto, t, meioLado, achatado)))
    }
    return r
  }
}
