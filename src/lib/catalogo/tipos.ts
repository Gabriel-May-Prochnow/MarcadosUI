// Tipos do catálogo de regras. Só dados: nomes, números e a página do livro.
// Nenhum texto descritivo dos livros entra no catálogo (o repositório é público).

import type { AlvoAutomacao, TipoItem } from '../regras'

/** Livros cobertos pelo catálogo. Material não oficial (homebrew) fica marcado e desligado por padrão. */
export const LIVROS = [
  { chave: 'base', nome: 'Ordem Paranormal RPG', curto: 'Livro básico', sigla: 'OPRPG', oficial: true },
  { chave: 'sah', nome: 'Sobrevivendo ao Horror', curto: 'Sobrevivendo ao Horror', sigla: 'SaH', oficial: true },
  { chave: 'homebrew', nome: 'Homebrews 1.1', curto: 'Homebrews 1.1 (não oficial)', sigla: 'HB', oficial: false },
] as const
export type ChaveLivro = (typeof LIVROS)[number]['chave']

/** Livro e página. */
export type Fonte = [livro: ChaveLivro, pagina: number]

export interface RitualCatalogo {
  id: string
  nome: string
  elemento: string
  circulo: 1 | 2 | 3 | 4
  execucao: string
  alcance: string
  alvo?: string
  area?: string
  efeito?: string
  duracao?: string
  resistencia?: string
  /** Dados de dano/cura por forma: normal, discente, verdadeiro ('' = sem rolagem). */
  formas?: [string, string, string]
  /** PE a mais das formas discente e verdadeiro (0 = forma inexistente). */
  custoExtra?: [number, number]
  fonte: Fonte
}

export interface ArmaCatalogo {
  dano: string
  danoSecundario?: string
  /** Margem de ameaça e multiplicador. */
  critico: [number, number]
  tipoDano: string
  alcance: string
  proficiencia: string
  tipoArma: string
  empunhadura: string
  municao?: string
}

export interface ItemCatalogo {
  id: string
  nome: string
  tipo: TipoItem
  categoria: number
  espacos: number
  grupo: string
  elemento?: string
  /** Bônus na Defesa (proteções). */
  defesa?: number
  arma?: ArmaCatalogo
  fonte: Fonte
}

export const TIPOS_PODER = ['classe', 'habilidade', 'trilha', 'origem', 'paranormal', 'geral'] as const
export type TipoPoder = (typeof TIPOS_PODER)[number]

export interface PoderCatalogo {
  id: string
  nome: string
  tipo: TipoPoder
  classe?: string
  trilha?: string
  /** NEX da habilidade de trilha. */
  nex?: number
  /** Estágio da habilidade de trilha do sobrevivente. */
  estagio?: number
  /** Origem que concede o poder. */
  origem?: string
  elemento?: string
  requisitos?: string
  /** Custo fixo, quando o poder tem um (ex.: "2 PE"). */
  custo?: string
  automacao?: { target: AlvoAutomacao; perNex?: number; flat?: number }[]
  fonte: Fonte
}
