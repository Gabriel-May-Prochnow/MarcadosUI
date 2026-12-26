// Aparência ("skin") dos dados 3D. Só cores e um acabamento, desenhado na hora por quem vê: nenhuma
// imagem é baixada, e a aparência de cada pessoa cabe numa mensagem da mesa. Puro, testado no Vitest.

import { z } from 'zod'
import type { Tema } from '../temas'

export const ACABAMENTOS = [
  { chave: 'liso', nome: 'Resina' },
  { chave: 'marmore', nome: 'Mármore' },
  { chave: 'metal', nome: 'Metal' },
  { chave: 'cristal', nome: 'Cristal' },
  { chave: 'neon', nome: 'Neon' },
  { chave: 'fosco', nome: 'Pedra' },
] as const
export type Acabamento = (typeof ACABAMENTOS)[number]['chave']

const cor = z.string().regex(/^#[0-9a-f]{6}$/i)

export const peleSchema = z.object({
  corpo: cor,
  /** Segunda cor: veios, brilho de dentro ou contorno, conforme o acabamento. */
  veio: cor,
  numero: cor,
  acabamento: z.enum(ACABAMENTOS.map((a) => a.chave) as [Acabamento, ...Acabamento[]]),
  /** Som escolhido pela pessoa, no lugar do que o material faz. O arquivo vai à parte. */
  som: z.object({ id: z.string().regex(/^[0-9a-f]{64}$/), /** Toca uma vez por jogada, e não a cada batida. */ uma: z.boolean() }).optional(),
})
export type Pele = z.infer<typeof peleSchema>

/** Dados de cada elemento, usados também por quem escolhe "Igual ao tema". */
const DO_TEMA: Record<Tema, Pele> = {
  sangue: { corpo: '#8c0f18', veio: '#2a0205', numero: '#ffe9e2', acabamento: 'marmore' },
  morte: { corpo: '#17171a', veio: '#8b8b90', numero: '#ffffff', acabamento: 'marmore' },
  conhecimento: { corpo: '#d9a226', veio: '#7a4d05', numero: '#2b1800', acabamento: 'metal' },
  energia: { corpo: '#1c0b38', veio: '#35f0d0', numero: '#e58bff', acabamento: 'neon' },
  medo: { corpo: '#7fb4f0', veio: '#f2f8ff', numero: '#0b2350', acabamento: 'cristal' },
}

export const peleDoTema = (t: Tema): Pele => DO_TEMA[t]

export const PELES = [
  { chave: 'sangue', nome: 'Sangue', pele: DO_TEMA.sangue },
  { chave: 'morte', nome: 'Morte', pele: DO_TEMA.morte },
  { chave: 'conhecimento', nome: 'Conhecimento', pele: DO_TEMA.conhecimento },
  { chave: 'energia', nome: 'Energia', pele: DO_TEMA.energia },
  { chave: 'medo', nome: 'Medo', pele: DO_TEMA.medo },
  { chave: 'osso', nome: 'Osso', pele: { corpo: '#e3d5b4', veio: '#a08555', numero: '#3a1f10', acabamento: 'fosco' } },
  { chave: 'prata', nome: 'Prata', pele: { corpo: '#c3c9d2', veio: '#5d6673', numero: '#14181f', acabamento: 'metal' } },
  { chave: 'esmeralda', nome: 'Esmeralda', pele: { corpo: '#0f9d58', veio: '#b8ffd8', numero: '#ffffff', acabamento: 'cristal' } },
  { chave: 'ametista', nome: 'Ametista', pele: { corpo: '#7a3fc4', veio: '#efd9ff', numero: '#ffffff', acabamento: 'cristal' } },
  { chave: 'oceano', nome: 'Oceano', pele: { corpo: '#0d4f8b', veio: '#6fd6e8', numero: '#ffffff', acabamento: 'marmore' } },
  { chave: 'toxico', nome: 'Tóxico', pele: { corpo: '#10210a', veio: '#8dff2f', numero: '#d8ff9e', acabamento: 'neon' } },
  { chave: 'ouro', nome: 'Ouro', pele: { corpo: '#ffe27d', veio: '#9a5a08', numero: '#3a1c00', acabamento: 'metal' } },
  { chave: 'cobre', nome: 'Cobre', pele: { corpo: '#e98a5b', veio: '#54200f', numero: '#2b0d04', acabamento: 'metal' } },
  { chave: 'aco-negro', nome: 'Aço negro', pele: { corpo: '#5a616d', veio: '#0c0d11', numero: '#f1f3f7', acabamento: 'metal' } },
  { chave: 'titanio', nome: 'Titânio', pele: { corpo: '#6fa8ff', veio: '#46208c', numero: '#ffffff', acabamento: 'metal' } },
  { chave: 'carmesim', nome: 'Carmesim', pele: { corpo: '#f0394a', veio: '#3d0010', numero: '#ffe7c2', acabamento: 'metal' } },
  { chave: 'classico', nome: 'Clássico', pele: { corpo: '#f3f1ea', veio: '#d5d1c4', numero: '#151515', acabamento: 'liso' } },
] as const satisfies readonly { chave: string; nome: string; pele: Pele }[]

/** 'tema' = acompanha o tema da tela; 'minha' = cores escolhidas pela pessoa. */
export type Escolha = 'tema' | 'minha' | (typeof PELES)[number]['chave']

export interface Preferencias {
  ligado: boolean
  /** Som dos dados, com ou sem o 3D, e o volume dele (0 a 1). */
  som: boolean
  volume: number
  escolha: Escolha
  minha: Pele
  /** Som próprio, com o nome do arquivo (que nunca sai do aparelho). Vale com qualquer aparência. */
  proprio: (NonNullable<Pele['som']> & { nome: string }) | null
}

export const ehEscolha = (v: unknown): v is Escolha => v === 'tema' || v === 'minha' || PELES.some((p) => p.chave === v)

/** Lê o que ficou guardado no aparelho; o que estiver faltando ou estragado volta ao padrão. */
export function lerPreferencias(texto: string | null, ligadoPadrao: boolean): Preferencias {
  let v: Record<string, unknown> = {}
  try {
    const lido: unknown = JSON.parse(texto ?? '{}')
    if (lido && typeof lido === 'object') v = lido as Record<string, unknown>
  } catch {
    // Texto estragado: tudo no padrão.
  }
  const minha = peleSchema.safeParse(v.minha)
  const proprio = z.object({ ...peleSchema.shape.som.unwrap().shape, nome: z.string() }).safeParse(v.proprio)
  return {
    ligado: typeof v.ligado === 'boolean' ? v.ligado : ligadoPadrao,
    som: typeof v.som === 'boolean' ? v.som : true,
    volume: typeof v.volume === 'number' && v.volume > 0 && v.volume <= 1 ? v.volume : 0.7,
    escolha: ehEscolha(v.escolha) ? v.escolha : 'tema',
    minha: minha.success ? minha.data : { ...DO_TEMA.sangue },
    proprio: proprio.success ? proprio.data : null,
  }
}

export function peleEscolhida(p: Pick<Preferencias, 'escolha' | 'minha' | 'proprio'>, tema: Tema): Pele {
  const pele: Pele = p.escolha === 'minha' ? p.minha : (PELES.find((x) => x.chave === p.escolha)?.pele ?? peleDoTema(tema))
  return p.proprio ? { ...pele, som: { id: p.proprio.id, uma: p.proprio.uma } } : pele
}
