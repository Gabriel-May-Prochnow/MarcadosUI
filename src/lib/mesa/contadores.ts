// Contadores e cronômetros da mesa: quanto falta para algo acontecer. Puro, testado no Vitest.

import { z } from 'zod'

export const LIMITE_CONTADORES = 12
export const LETRAS_CONTADOR = 60
export const PARTES_MAX = 20
const MINUTO = 60_000

export const contadorSchema = z.discriminatedUnion('tipo', [
  /** Partes que vão sendo preenchidas. */
  z.object({ tipo: z.literal('partes'), id: z.string().min(1).max(40), nome: z.string().max(LETRAS_CONTADOR), visivel: z.boolean(), total: z.number().int().min(2).max(PARTES_MAX), cheias: z.number().int().min(0).max(PARTES_MAX) }),
  /** Tempo de verdade. `acabaEm` = no relógio de quem guarda; null = parado, com `resta` para acabar. */
  z.object({ tipo: z.literal('tempo'), id: z.string().min(1).max(40), nome: z.string().max(LETRAS_CONTADOR), visivel: z.boolean(), resta: z.number().min(0).max(24 * 60 * MINUTO), acabaEm: z.number().nullable() }),
])
export type Contador = z.infer<typeof contadorSchema>
type Tempo = Extract<Contador, { tipo: 'tempo' }>

export const novoContador = (id: string, nome: string, total: number): Contador => ({ tipo: 'partes', id, nome, visivel: true, total: Math.max(2, Math.min(PARTES_MAX, total)), cheias: 0 })
export const novoCronometro = (id: string, nome: string, minutos: number): Contador => ({ tipo: 'tempo', id, nome, visivel: true, resta: Math.max(1, Math.min(24 * 60, minutos)) * MINUTO, acabaEm: null })

/** Quanto falta, em milissegundos. */
export const faltam = (c: Tempo, agora: number) => (c.acabaEm === null ? c.resta : Math.max(0, c.acabaEm - agora))

export function tocarOuParar(c: Tempo, agora: number): Tempo {
  if (c.acabaEm !== null) return { ...c, resta: faltam(c, agora), acabaEm: null }
  return c.resta ? { ...c, acabaEm: agora + c.resta } : c
}

/** Preenche ou esvazia; no mesmo lugar em que já está, tira a última. */
export const encher = (c: Extract<Contador, { tipo: 'partes' }>, ate: number) => ({ ...c, cheias: Math.max(0, Math.min(c.total, ate === c.cheias ? ate - 1 : ate)) })

/** 4:05, ou 1:04:05 a partir de uma hora. */
export function relogio(ms: number): string {
  const s = Math.ceil(ms / 1000)
  const [h, m, r] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  const dois = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${dois(m)}:${dois(r)}` : `${m}:${dois(r)}`
}

/** O que os jogadores recebem: só os visíveis, e o tempo pelo que falta, porque o relógio de cada aparelho é um. */
export const paraJogadores = (lista: Contador[], agora: number): Contador[] =>
  lista.filter((c) => c.visivel).map((c) => (c.tipo === 'tempo' ? { ...c, resta: faltam(c, agora), acabaEm: c.acabaEm === null ? null : 0 } : c))

/** O contrário, no aparelho do jogador. */
export const comRelogioDaqui = (lista: Contador[], agora: number): Contador[] => lista.map((c) => (c.tipo === 'tempo' && c.acabaEm !== null ? { ...c, acabaEm: agora + c.resta } : c))
