// O rastro de quem aponta no mapa: segue o ponteiro e some sozinho. Só passa na tela, nunca é gravado.
// Puro, testado no Vitest. Os tempos são do relógio deste aparelho, em milissegundos.

export const DURACAO_RASTRO = 1000
/** Quem aponta repete o lugar enquanto está parado; sem notícia por este tempo, o ponteiro sai da tela. */
export const SILENCIO_RASTRO = 3000

interface PontoDoRastro {
  x: number
  y: number
  /** Quando aparece: os que chegam juntos entram um a um, para o rastro não andar aos saltos. */
  em: number
  /** Não se liga ao anterior. */
  comeco: boolean
}

export interface Rastro {
  quem: string
  nome: string
  pontos: PontoDoRastro[]
  /** Soltou o ponteiro: só falta o rastro sumir. */
  acabou: boolean
  ultimo: number
}

/** O rastro com mais estes pontos (x e y alternados); sem nenhum, quem apontava soltou. */
export function comPontos(antes: Rastro | undefined, quem: string, nome: string, novos: number[], agora: number, espalhar = 0): Rastro {
  const velhos = antes?.pontos ?? []
  if (!novos.length) return { quem, nome, pontos: velhos, acabou: true, ultimo: agora }
  // O último dos vencidos fica: é de onde sai o próximo trecho.
  const vivos = velhos.findIndex((p) => agora - p.em < DURACAO_RASTRO)
  const pontos = vivos < 0 ? velhos.slice(-1) : velhos.slice(Math.max(0, vivos - 1))
  const n = Math.floor(novos.length / 2)
  // Nunca antes do anterior, mesmo que esta leva chegue adiantada.
  const desde = Math.max(agora, pontos.at(-1)?.em ?? 0)
  for (let i = 0; i < n; i++)
    pontos.push({ x: novos[i * 2], y: novos[i * 2 + 1], em: Math.min(desde + (espalhar * (i + 1)) / n, agora + espalhar), comeco: !i && (!antes || antes.acabou) })
  return { quem, nome, pontos, acabou: false, ultimo: agora }
}

export const sumiu = (r: Rastro, agora: number) => agora - r.ultimo > (r.acabou ? DURACAO_RASTRO : SILENCIO_RASTRO)

/** O que desenhar agora: os trechos, com `forca` de 1 (novo) a 0 (sumindo), e onde está o ponteiro. */
export function rastroEm(r: Rastro, agora: number) {
  const vistos = r.pontos.filter((p) => p.em <= agora)
  const trechos = vistos.flatMap((p, i) => {
    const forca = 1 - (agora - p.em) / DURACAO_RASTRO
    return i && !p.comeco && forca > 0 ? [{ x1: vistos[i - 1].x, y1: vistos[i - 1].y, x2: p.x, y2: p.y, forca }] : []
  })
  const ultimo = vistos.at(-1)
  return { trechos, ponta: !r.acabou && ultimo ? { x: ultimo.x, y: ultimo.y } : null }
}

/** Fixas nos cinco temas, como as outras cores do mapa. */
const COR_MESTRE = '#ff4d4f'
const CORES = ['#3fa7ff', '#ffb224', '#3ddc84', '#c77dff', '#ff7ac6', '#22d3d3', '#ff8a3d', '#b8e62e']

/** Cada pessoa aponta com uma cor, igual em todas as telas. */
export function corDeQuemAponta(nome: string, pessoas: string[]): string {
  const i = pessoas.indexOf(nome)
  return i < 0 ? COR_MESTRE : CORES[i % CORES.length]
}
