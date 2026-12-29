// As contas de mexer no quadro do caso: girar, mudar o tamanho e alinhar com os outros. Cada elemento gira em
// torno do canto de cima, à esquerda, então mudar o tamanho nunca o tira do lugar. Puro, testado no Vitest.

import { ALTURA_QUADRO, ALTURAS, ehForma, ehPapel, LARGURA_QUADRO, LARGURAS, LETRAS, type Cartao, type EstiloCartao } from './casos'

export interface Ponto {
  x: number
  y: number
}
export interface Caixa {
  x1: number
  y1: number
  x2: number
  y2: number
}
/** Lado puxado: -1 = esquerda ou cima, 1 = direita ou baixo, 0 = nenhum. */
export type Alca = { x: -1 | 0 | 1; y: -1 | 0 | 1 }

const entre = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const redondo = (n: number) => Math.round(n * 10) / 10
export const noQuadro = (p: Ponto): Ponto => ({ x: entre(redondo(p.x), 0, LARGURA_QUADRO), y: entre(redondo(p.y), 0, ALTURA_QUADRO) })

/** Em graus. O papel sem giro escolhido fica um pouco torto, sempre do mesmo jeito. */
export const giroDe = (k: Pick<Cartao, 'id' | 'giro' | 'tipo'>): number => k.giro ?? (ehPapel(k.tipo) ? (((k.id.charCodeAt(0) + (k.id.charCodeAt(1) || 0)) % 5) - 2) * 0.8 : 0)

export function rodar(p: Ponto, graus: number): Ponto {
  const a = (graus * Math.PI) / 180
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) }
}

/** Um ponto de dentro do elemento, no quadro. */
export function pontoDe(k: Ponto, giro: number, dentro: Ponto): Ponto {
  const p = rodar(dentro, giro)
  return { x: k.x + p.x, y: k.y + p.y }
}

/** O retângulo reto que cabe o elemento girado. */
export function caixaDe(k: Ponto, largura: number, altura: number, giro: number): Caixa {
  const cantos = [[0, 0], [largura, 0], [0, altura], [largura, altura]].map(([x, y]) => pontoDe(k, giro, { x, y }))
  const [xs, ys] = [cantos.map((c) => c.x), cantos.map((c) => c.y)]
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/**
 * Puxa um canto ou um lado até `ate`; o lado oposto fica parado. Forma estica livre; no resto, o canto aumenta
 * tudo junto, com a letra, e o lado só muda a largura.
 */
export function esticar(k: Pick<Cartao, 'tipo' | 'x' | 'y' | 'largura' | 'letra'>, altura: number, giro: number, alca: Alca, ate: Ponto): EstiloCartao {
  const { largura } = k
  const fixo = { x: alca.x < 0 ? largura : 0, y: alca.y < 0 ? altura : 0 }
  const parado = pontoDe(k, giro, fixo)
  const d = rodar({ x: ate.x - parado.x, y: ate.y - parado.y }, -giro)
  let [l, a, letra] = [largura, altura, k.letra]
  if (ehForma(k.tipo)) {
    if (alca.x) l = d.x * alca.x
    if (alca.y) a = d.y * alca.y
  } else if (alca.x && alca.y) {
    const e = entre((d.x * alca.x * largura + d.y * alca.y * altura) / (largura ** 2 + altura ** 2), Math.max(LARGURAS.min / largura, LETRAS.min / letra), Math.min(LARGURAS.max / largura, LETRAS.max / letra))
    ;[l, a, letra] = [largura * e, altura * e, letra * e]
  } else if (alca.x) l = d.x * alca.x
  l = redondo(entre(l, LARGURAS.min, LARGURAS.max))
  a = redondo(entre(a, ALTURAS.min, ALTURAS.max))
  const canto = rodar({ x: alca.x < 0 ? l : 0, y: alca.y < 0 ? a : 0 }, giro)
  return { ...noQuadro({ x: parado.x - canto.x, y: parado.y - canto.y }), largura: l, ...(ehForma(k.tipo) ? { altura: a } : { letra: redondo(letra) }) }
}

/** Gira em torno do meio, encaixando de 45 em 45 graus quando chega perto. */
export function girar(k: Pick<Cartao, 'x' | 'y' | 'largura'>, altura: number, de: number, para: number): EstiloCartao {
  let g = ((((para + 180) % 360) + 360) % 360) - 180
  const reto = Math.round(g / 45) * 45
  if (Math.abs(g - reto) < 4) g = reto
  const meio = { x: k.largura / 2, y: altura / 2 }
  const [centro, depois] = [pontoDe(k, de, meio), rodar(meio, g)]
  return { ...noQuadro({ x: centro.x - depois.x, y: centro.y - depois.y }), giro: redondo(entre(g, -180, 180)) }
}

export interface Guia {
  /** Linha em pé (x) ou deitada (y). */
  eixo: 'x' | 'y'
  em: number
}

/** Quanto falta para uma borda ou o meio da caixa ficar na linha de outra, se estiver a menos de `folga`. */
export function alinhar(caixa: Caixa, outras: Caixa[], folga: number): { dx: number; dy: number; guias: Guia[] } {
  const linhas = (c: Caixa, eixo: 'x' | 'y') => (eixo === 'x' ? [c.x1, (c.x1 + c.x2) / 2, c.x2] : [c.y1, (c.y1 + c.y2) / 2, c.y2])
  const achar = (eixo: 'x' | 'y') => {
    let melhor: { falta: number; em: number } | null = null
    for (const em of outras.flatMap((o) => linhas(o, eixo)))
      for (const minha of linhas(caixa, eixo)) {
        const falta = em - minha
        if (Math.abs(falta) <= folga && (!melhor || Math.abs(falta) < Math.abs(melhor.falta))) melhor = { falta, em }
      }
    return melhor
  }
  const [x, y] = [achar('x'), achar('y')]
  return { dx: x?.falta ?? 0, dy: y?.falta ?? 0, guias: [...(x ? [{ eixo: 'x' as const, em: x.em }] : []), ...(y ? [{ eixo: 'y' as const, em: y.em }] : [])] }
}
