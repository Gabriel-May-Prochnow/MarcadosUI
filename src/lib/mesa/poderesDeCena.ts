// Habilidades que valem fora do combate: investigação, perseguição e furtividade. O mestre recebe da ficha as que
// a pessoa tem (`jeitos`); aqui, o que cada uma faz e quando dá para usar. Puro, testado no Vitest.

import type { AcaoCorrida } from './perseguicao'
import type { AcaoFurtiva } from './furtividade'
import type { TipoAcao } from './investigacao'

/** Nomes que o mestre lê da ficha, sem acento. */
export const PODERES_DE_CENA = ['causalidade fortuita', 'pensamento agil', 'guiado pelo paranormal', 'uma ultima olhada', 'metodo investigativo', 'sentido premonitorio', 'sem tempo, irmao', 'sacrificar os joelhos', 'plano de fuga', 'caminho para forca', 'esconderijo desesperado', 'apego angustiado', 'estigmado']
/** Causalidade Fortuita com afinidade vale mesmo depois de achar uma pista. */
export const CAUSALIDADE_SEMPRE = 'causalidade fortuita: afinidade'

/** O que qualquer uma das cenas guarda sobre as habilidades. Ausente nas cenas de antes. */
export interface UsosDaCena {
  /** `ficha|habilidade` ou `ficha|habilidade|rodada`: quantas vezes. */
  usos?: Record<string, number>
  /** Fichas com o Sentido Premonitório ligado. */
  sentindo?: string[]
  /** O acaso que vem, já sorteado para quem sente. */
  previsto?: Sorteio | null
}

export interface Sorteio {
  /** O dado da tabela. */
  d: number
  /** De 0 a 1: quem, e em que parte do corpo. */
  quem: number
  onde: number
}

export const usou = (c: UsosDaCena, ficha: string, chave: string, rodada?: number) => c.usos?.[[ficha, chave, ...(rodada === undefined ? [] : [rodada])].join('|')] ?? 0
export function anotarUso(c: UsosDaCena, ficha: string, chave: string, rodada?: number) {
  c.usos = { ...c.usos, [[ficha, chave, ...(rodada === undefined ? [] : [rodada])].join('|')]: usou(c, ficha, chave, rodada) + 1 }
}

export const CUSTO_SENTIDO = 3
export const CUSTO_MANTER = 1

/** Uma habilidade que a pessoa pode usar agora. */
export interface PoderDaCena {
  chave: string
  nome: string
  custo: number
  dica: string
}

export const sente = (c: UsosDaCena, ficha: string) => !!c.sentindo?.includes(ficha)
export const poderDoSentido = (c: UsosDaCena, ficha: string, jeitos: string[]): PoderDaCena[] =>
  !jeitos.includes('sentido premonitorio') ? [] : sente(c, ficha) ? [{ chave: 'parar de sentir', nome: 'Parar de pressentir', custo: 0, dica: `Agora gasta ${CUSTO_MANTER} no começo de cada rodada.` }] : [{ chave: 'sentido premonitorio', nome: 'Sentido Premonitório', custo: CUSTO_SENTIDO, dica: `Você vê o que o acaso traz antes dos outros. Depois, ${CUSTO_MANTER} por rodada.` }]

/** O que entra junto de uma ação. */
export type AcaoDaCena = `investigar:${TipoAcao}` | `correr:${AcaoCorrida}` | `furtivo:${AcaoFurtiva}`
const JUNTO: Partial<Record<AcaoDaCena, PoderDaCena & { umaVez: boolean }>> = {
  'investigar:facilitar': { chave: 'sem tempo, irmao', nome: 'Sem Tempo, Irmão', custo: 0, dica: 'Passa sem rolar, mas surge mais um evento.', umaVez: true },
  'correr:esforco': { chave: 'sacrificar os joelhos', nome: 'Sacrificar os Joelhos', custo: 2, dica: 'Passa sem rolar.', umaVez: true },
  'correr:obstaculo': { chave: 'plano de fuga', nome: 'Plano de Fuga', custo: 2, dica: 'O obstáculo dá certo sem teste.', umaVez: true },
  'correr:sacrificio': { chave: 'caminho para forca', nome: 'Caminho para Forca', custo: 1, dica: 'Cada um dos outros ganha +2d20, não +1.', umaVez: false },
  'furtivo:chamar': { chave: 'caminho para forca', nome: 'Caminho para Forca', custo: 1, dica: 'Todos os aliados próximos ficam com −2, não só um com −1.', umaVez: false },
}

/** A habilidade que a pessoa pode juntar a esta ação agora. */
export function poderJunto(c: UsosDaCena, ficha: string, jeitos: string[], acao: AcaoDaCena): PoderDaCena | null {
  const p = JUNTO[acao]
  if (!p || !jeitos.includes(p.chave) || (p.umaVez && usou(c, ficha, p.chave))) return null
  const { umaVez: _, ...poder } = p
  return poder
}
/** As de todas as ações, para o formulário. */
export const poderesJuntos = (c: UsosDaCena, ficha: string, jeitos: string[]) => (Object.keys(JUNTO) as AcaoDaCena[]).flatMap((acao) => {
  const p = poderJunto(c, ficha, jeitos, acao)
  return p ? [{ ...p, acao: acao as string }] : []
})
