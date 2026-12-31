// Listas de músicas do mestre: a ordem em que tocam e qual delas a cena pede. Puro, testado no Vitest.

import { z } from 'zod'
import { lerYouTube } from '../youtube'

export const LIMITE_LISTAS = 100
export const LIMITE_FAIXAS = 300
export const LETRAS_LISTA = 60
/** Uma música some enquanto a outra aparece. */
export const SEGUNDOS_SUAVE = 3
/** O tema de um personagem num acerto crítico: só o começo. */
export const SEGUNDOS_TEMA_CRITICO = 12

export const listaMusicaSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().max(LETRAS_LISTA),
  /** Sons da biblioteca, pelo hash. */
  faixas: z.array(z.string().regex(/^[0-9a-f]{64}$/)).max(LIMITE_FAIXAS).default([]),
  misturar: z.boolean().default(false),
  /** Link de um vídeo ou de uma lista do YouTube, no lugar das faixas. */
  youtube: z.string().max(300).refine((l) => lerYouTube(l) !== null).optional(),
})
export type ListaMusica = z.infer<typeof listaMusicaSchema>

export function lerListas(bruto: unknown): ListaMusica[] {
  return (Array.isArray(bruto) ? bruto : []).flatMap((l) => listaMusicaSchema.safeParse(l).data ?? []).slice(0, LIMITE_LISTAS)
}

/** O que está tocando numa cena. */
export interface Tocando {
  lista: string
  /** As faixas desta volta, na ordem em que tocam. */
  ordem: string[]
  posicao: number
  /** Muda a cada faixa que começa. */
  n: number
  comecou: number
  /** Começou por causa da cena ou do combate, e não porque o mestre mandou. */
  sozinha: boolean
  /** No YouTube não há faixas: a música é a do vídeo, a partir deste ponto em `comecou`. */
  video?: { indice: number; segundos: number; tocando: boolean }
}

/** Diferença entre dois aparelhos que ninguém nota; o YouTube também demora para abrir e passa anúncios. */
export const FOLGA_VIDEO = 4

/** Em que segundo o vídeo está agora. */
export const pontoDoVideo = (t: { comecou: number; segundos: number; tocando: boolean }, agora: number) => t.segundos + (t.tocando ? Math.max(0, agora - t.comecou) / 1000 : 0)

/** A ordem de uma volta da lista. `ultima`: a que acabou de tocar não começa a volta seguinte. */
export function ordemDaVolta({ faixas, misturar }: Pick<ListaMusica, 'faixas' | 'misturar'>, sortear: () => number, ultima?: string): string[] {
  const ordem = [...faixas]
  if (!misturar || ordem.length < 2) return ordem
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = Math.floor(sortear() * (i + 1))
    ;[ordem[i], ordem[j]] = [ordem[j], ordem[i]]
  }
  if (ordem[0] === ultima) ordem.push(ordem.shift()!)
  return ordem
}

/** A volta e a faixa que vêm depois. Com uma música só, ela mesma. */
export function depoisDe(t: Pick<Tocando, 'ordem' | 'posicao'>, lista: Pick<ListaMusica, 'faixas' | 'misturar'>, sortear: () => number): Pick<Tocando, 'ordem' | 'posicao'> {
  if (t.posicao + 1 < t.ordem.length) return { ordem: t.ordem, posicao: t.posicao + 1 }
  return { ordem: ordemDaVolta(lista, sortear, t.ordem[t.posicao]), posicao: 0 }
}

/** A lista que a cena pede agora, ou null se tanto faz. */
export function listaPedida({ combate, daCena, doCombate }: { combate: boolean; daCena?: string; doCombate?: string }, existe: (id: string) => boolean): string | null {
  const boa = (id?: string) => (id && existe(id) ? id : null)
  return (combate ? boa(doCombate) : null) ?? boa(daCena)
}

/**
 * O que fazer quando a cena passa a pedir outra lista. A que o mestre pôs à mão só sai se a cena pedir uma;
 * a que entrou sozinha sai também quando nada mais a pede. A mesma lista continua de onde está.
 */
export function aoMudarPedido(tocando: Pick<Tocando, 'lista' | 'sozinha'> | undefined, pedida: string | null): 'tocar' | 'parar' | 'nada' {
  if (pedida) return tocando?.lista === pedida ? 'nada' : 'tocar'
  return tocando?.sozinha ? 'parar' : 'nada'
}

/** As listas de uma cópia entram ao lado das daqui; a que já existe fica como está. */
export function juntarListas(daqui: ListaMusica[], daCopia: ListaMusica[]): ListaMusica[] {
  return [...daqui, ...daCopia.filter((l) => !daqui.some((d) => d.id === l.id))].slice(0, LIMITE_LISTAS)
}
