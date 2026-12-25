// Pontas do pincel da névoa. A redonda é um traço comum; as outras viram polígonos, iguais na tela e na
// conta do que cada jogador vê. Puro, testado no Vitest.

import { centroHexagono, LIMITE_PONTOS, type Area, type Cena } from './cena'

/** `casas` e `hexagonos` pintam casas inteiras da grade: cada ponto é o centro de uma. */
export type Ponta = NonNullable<Extract<Area, { pontos: number[] }>['ponta']>
type Traco = { pontos: number[]; largura?: number; ponta?: Ponta }
type Ponto = [number, number]

const RAIZ3 = Math.sqrt(3)
/** Forma de cada ponta, com 1 de largura. */
const FORMAS: Record<Ponta, Ponto[]> = {
  quadrada: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  losango: [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]],
  casas: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]],
  hexagonos: [[0, -1 / RAIZ3], [0.5, -0.5 / RAIZ3], [0.5, 0.5 / RAIZ3], [0, 1 / RAIZ3], [-0.5, 0.5 / RAIZ3], [-0.5, -0.5 / RAIZ3]],
}

/** Contorno que abraça todos os pontos, sempre no mesmo sentido. */
function contorno(pontos: Ponto[]): number[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: Ponto[]) => {
    const r: Ponto[] = []
    for (const q of lista) {
      while (r.length > 1) {
        const [a, b] = [r[r.length - 2], r[r.length - 1]]
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break
        r.pop()
      }
      r.push(q)
    }
    return r.slice(0, -1)
  }
  return [...metade(p), ...metade(p.reverse())].flat()
}

/** Os polígonos que um traço cobre; null = ponta redonda ou área sem pincel. */
export function partesDoTraco({ pontos, largura, ponta }: Traco): number[][] | null {
  if (!ponta || !largura) return null
  const em = (i: number): Ponto[] => FORMAS[ponta].map(([x, y]) => [pontos[i] + x * largura, pontos[i + 1] + y * largura])
  const partes: number[][] = []
  if (ponta === 'casas' || ponta === 'hexagonos') for (let i = 0; i + 1 < pontos.length; i += 2) partes.push(contorno(em(i)))
  else for (let i = 0; i + 3 < pontos.length; i += 2) partes.push(contorno([...em(i), ...em(i + 2)]))
  return partes
}

/** Casas da grade que o pincel pega de um ponto ao outro, com `lado` casas de largura, somadas às de `antes`. */
export function casasDoTraco(cena: Cena, antes: number[], de: { x: number; y: number }, ate: { x: number; y: number }, lado: number): number[] {
  const { tamanho: t, x: gx, y: gy, tipo } = cena.grade
  const r = [...antes]
  const tem = new Set<string>()
  for (let i = 0; i < r.length; i += 2) tem.add(`${r[i]} ${r[i + 1]}`)
  const juntar = (x: number, y: number) => {
    const [cx, cy] = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
    if (tem.has(`${cx} ${cy}`) || r.length + 2 > LIMITE_PONTOS) return
    tem.add(`${cx} ${cy}`)
    r.push(cx, cy)
  }
  const n = Math.max(1, Math.round(lado))
  const passos = Math.max(1, Math.ceil((Math.hypot(ate.x - de.x, ate.y - de.y) / t) * 3))
  for (let k = 0; k <= passos; k++) {
    const p = { x: de.x + ((ate.x - de.x) * k) / passos, y: de.y + ((ate.y - de.y) * k) / passos }
    if (tipo === 'hexagonal') {
      const c = centroHexagono(cena, p.x, p.y)
      const meio = (n - 1) / 2
      const linhas = Math.ceil(meio)
      for (let j = -linhas; j <= linhas; j++)
        for (let i = -linhas * 2; i <= linhas * 2; i++) {
          const [dx, dy] = [(i * t) / 2, (j * 1.5 * t) / RAIZ3]
          if ((i + j) % 2 === 0 && Math.hypot(dx, dy) <= meio * t + 0.01 * t) juntar(c.x + dx, c.y + dy)
        }
    } else {
      // Com lado par, o meio do pincel é um cruzamento da grade.
      const [i0, j0] = [Math.floor((p.x - gx) / t - (n - 1) / 2), Math.floor((p.y - gy) / t - (n - 1) / 2)]
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) juntar(gx + (i0 + i + 0.5) * t, gy + (j0 + j + 0.5) * t)
    }
  }
  return r
}
