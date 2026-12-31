// Itens que surgem na hora: Improvisar, Preparado para Tudo, Achado Conveniente, Profissão Perigo e O Calor do Momento
// (puro, testado; Livro de Regras, p. 31; Sobrevivendo ao Horror, p. 25; Arquivos Secretos 4, p. 65 e 67).
// Quem paga e adiciona é `criarNaHora`, em `rolagens.ts`.

import type { ItemCatalogo } from './catalogo'
import type { Item } from './esquema'

/** Feito às pressas (O Calor do Momento): pode explodir na mão. */
export const AS_PRESSAS = ' (às pressas)'

export interface ItemNaHora {
  quais: 'geral' | 'semArma' | 'comum' | 'operacional' | 'explosivo'
  /** PE a mais por categoria do item. */
  porCategoria?: number
  /** Categoria máxima. */
  ate?: number
  /** Some no fim da cena. */
  some?: boolean
  /** Troca um item da ficha por outro, de categoria e espaços iguais ou menores. */
  troca?: boolean
  /** Escrito depois do nome. */
  sufixo?: string
}

const TIPOS: Record<ItemNaHora['quais'], (i: ItemCatalogo) => boolean> = {
  geral: (i) => i.tipo === 'geral' && i.grupo !== 'Itens paranormais',
  semArma: (i) => i.tipo !== 'arma' && i.tipo !== 'amaldicoado',
  comum: (i) => i.tipo !== 'amaldicoado' && i.grupo !== 'Itens paranormais',
  operacional: (i) => i.grupo === 'Itens operacionais',
  explosivo: (i) => i.grupo === 'Explosivos',
}
export const serveNaHora = (n: ItemNaHora, i: ItemCatalogo, trocado?: Pick<Item, 'category' | 'spaces'>) =>
  TIPOS[n.quais](i) && i.categoria <= (n.ate ?? 4) && (!n.troca || (!!trocado && i.categoria <= trocado.category && i.espacos <= trocado.spaces))
export const custoNaHora = (n: ItemNaHora, base: number, i: Pick<ItemCatalogo, 'categoria'>) => base + (n.porCategoria ?? 0) * i.categoria
