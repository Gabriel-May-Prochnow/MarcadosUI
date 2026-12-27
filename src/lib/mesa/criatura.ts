// Criatura feita pelo mestre: o que o token leva além de PV, Defesa e ataques. Partes puras, testadas no Vitest.
// Fica no aparelho do mestre e nunca vai para os jogadores (`cenaParaJogador`).

import { z } from 'zod'

/** Os tipos de ação do Ordem Paranormal, na ordem em que aparecem. */
export const TIPOS_ACAO = [
  { chave: 'padrao', nome: 'Ação padrão', grupo: 'Ações padrão' },
  { chave: 'movimento', nome: 'Ação de movimento', grupo: 'Ações de movimento' },
  { chave: 'completa', nome: 'Ação completa', grupo: 'Ações completas' },
  { chave: 'livre', nome: 'Ação livre', grupo: 'Ações livres' },
  { chave: 'reacao', nome: 'Reação', grupo: 'Reações' },
  { chave: 'passiva', nome: 'Habilidade passiva', grupo: 'Habilidades passivas' },
] as const
export type TipoAcao = (typeof TIPOS_ACAO)[number]['chave']
export const CHAVES_TIPO_ACAO = TIPOS_ACAO.map((t) => t.chave)

export const LETRAS_ACAO = 1500
export const LETRAS_NOTAS = 5000
export const LIMITE_CRIATURAS = 500

/** d20s (fica o maior; com 0, rola dois e fica o menor) mais o bônus. */
export const testeSchema = z.object({ dados: z.number().int().min(0).max(20), bonus: z.number().int().min(-99).max(99) })

export const TESTES_CRIATURA = ['fortitude', 'reflexos', 'vontade', 'percepcao'] as const
export const ATRIBUTOS_CRIATURA = ['AGI', 'FOR', 'INT', 'PRE', 'VIG'] as const

const teste = testeSchema.nullable().default(null)
const atributo = z.number().int().min(-99).max(99).nullable().default(null)
const lista = z.array(z.string().min(1).max(60)).max(40).default([])

export const criaturaSchema = z.object({
  /** Só no token: a criatura salva de onde ele veio. */
  modelo: z.string().max(40).optional(),
  vd: z.number().int().min(0).max(9999).nullable().default(null),
  /** "Criatura", "Pessoa Média"... */
  tipo: z.string().max(40).default(''),
  elementos: z.array(z.string().max(30)).max(5).default([]),
  fortitude: teste,
  reflexos: teste,
  vontade: teste,
  percepcao: teste,
  atributos: z.object({ AGI: atributo, FOR: atributo, INT: atributo, PRE: atributo, VIG: atributo }).prefault({}),
  deslocamento: z.string().max(80).default(''),
  /** Presença perturbadora. */
  presenca: z.object({ dt: z.number().int().min(0).max(999), dano: z.string().max(30), nexImune: z.number().int().min(0).max(100) }).nullable().default(null),
  /** No formato do catálogo: "Balístico 5". */
  resistencias: lista,
  vulnerabilidades: lista,
  imunidades: lista,
  notas: z.string().max(LETRAS_NOTAS).default(''),
})
export type Criatura = z.infer<typeof criaturaSchema>

export const criaturaVazia = (): Criatura => criaturaSchema.parse({})

/** As ações separadas pelo tipo; ação sem tipo é padrão. Tipo sem nenhuma não aparece. */
export function porTipo<A extends { tipo?: TipoAcao }>(acoes: A[]): { chave: TipoAcao; nome: string; acoes: A[] }[] {
  return TIPOS_ACAO.map(({ chave, grupo }) => ({ chave, nome: grupo, acoes: acoes.filter((a) => (a.tipo ?? 'padrao') === chave) })).filter((g) => g.acoes.length)
}

/** Token só com ataques, sem nada escrito: não precisa dos títulos. */
export const soAtaques = (acoes: { tipo?: TipoAcao }[]): boolean => acoes.every((a) => (a.tipo ?? 'padrao') === 'padrao')
