// Até onde um ataque do token chega e quem está nesse círculo. Puro, testado no Vitest.

import type { ChaveAjuda } from '../ajudas'
import type { Cena, Token } from './cena'
import { noChao } from './chao'

/** Distâncias do Livro de Regras; toque = o quadrado vizinho. */
export const ALCANCES = [
  { chave: 'toque', nome: 'Toque', metros: 1.5 },
  { chave: 'curto', nome: 'Curto', metros: 9 },
  { chave: 'medio', nome: 'Médio', metros: 18 },
  { chave: 'longo', nome: 'Longo', metros: 36 },
  { chave: 'extremo', nome: 'Extremo', metros: 90 },
] as const
export type ChaveAlcance = (typeof ALCANCES)[number]['chave']
export const CHAVES_ALCANCE = ALCANCES.map((a) => a.chave)

/** O que se está conferindo no mapa: o alcance de um token e, se veio de um ataque, qual. */
export interface AlcanceVisto {
  token: string
  chave: ChaveAlcance
  ataque?: { id: string; nome: string }
}

/** Do texto da ficha ou do catálogo; com dois ("Médio ou toque"), o maior. Null = não dá para desenhar. */
export function lerAlcance(texto: string): ChaveAlcance | null {
  const t = texto.trim().toLowerCase()
  if (t === 'corpo a corpo' || t === '1,5m') return 'toque'
  return ALCANCES.findLast((a) => t.includes(a.nome.toLowerCase()))?.chave ?? null
}

/** Ataque da ficha: sem alcance escrito é corpo a corpo, a não ser que use Pontaria. */
export function alcanceDoAtaque(ataque: { range: string; skill: string }): ChaveAlcance | null {
  return ataque.range === '-' ? (ataque.skill === 'pontaria' ? null : 'toque') : lerAlcance(ataque.range)
}

/** Alcance de cada ataque da ficha, pelo nome que aparece na rolagem. Nome repetido: vale o maior; null = não se sabe. */
export function alcancesDaFicha(ataques: { name: string; range: string; skill: string }[]): Map<string, ChaveAlcance | null> {
  const lista = new Map<string, ChaveAlcance | null>()
  for (const a of ataques) {
    const nome = a.name || 'Ataque'
    const [novo, antes] = [alcanceDoAtaque(a), lista.get(nome)]
    if (antes === null) continue
    lista.set(nome, novo && antes && CHAVES_ALCANCE.indexOf(antes) > CHAVES_ALCANCE.indexOf(novo) ? antes : novo)
  }
  return lista
}

/** "Longo, 36 m" */
export function nomeDoAlcance(chave: ChaveAlcance): string {
  const { nome, metros } = ALCANCES.find((a) => a.chave === chave)!
  return `${nome}, ${metros.toLocaleString('pt-BR')} m`
}

/** Posto pela mesa em volta da ficha aberta ao lado do mapa, para os ataques mostrarem o alcance nele. */
export const MESA_DA_FICHA = Symbol('mesa da ficha')
export interface MesaDaFicha {
  /** O personagem da ficha está no mapa aberto? */
  readonly noMapa: boolean
  /** Ataque cujo alcance está no mapa. */
  readonly vendo: string | undefined
  verAlcance: (chave: ChaveAlcance, ataque: { id: string; nome: string }) => void
  /** Personagens de outras fichas à vista: os que estão no alcance ou, com o dono desta fora do mapa, todos. */
  aliados: (chave: ChaveAlcance) => { id: string; nome: string }[]
  /** Conta ao mestre a habilidade usada nestes aliados. */
  ajudar: (ajuda: ChaveAjuda, forca: number, alvos: string[], efeito?: string) => void
}

/** Só encostar na borda não conta: senão, o alcance de 6 quadrados pegaria também o sétimo. */
const FOLGA = 0.01

/** Em pixels do mapa (na grade isométrica, os da largura), a partir do centro. Conta da borda do token; quem é menor que um quadrado ocupa um inteiro. */
export function raioDoAlcance(cena: Cena, token: Token, chave: ChaveAlcance): number {
  const { metros } = ALCANCES.find((a) => a.chave === chave)!
  return (Math.max(1, token.tamanho) / 2 + metros / cena.grade.metros) * cena.grade.tamanho
}

/** Tokens com alguma parte dentro do círculo, do mais perto ao mais longe. Objeto do cenário só conta se tiver PV. */
export function noAlcance(cena: Cena, token: Token, chave: ChaveAlcance): Token[] {
  const lado = cena.grade.tamanho
  const raio = raioDoAlcance(cena, token, chave) - FOLGA * lado
  return cena.tokens
    .filter((t) => t.id !== token.id && (!t.objeto || t.pv))
    .map((t) => ({ t, falta: noChao(cena.grade, t.x - token.x, t.y - token.y) - (t.tamanho * lado) / 2 }))
    .filter(({ falta }) => falta < raio)
    .sort((a, b) => a.falta - b.falta)
    .map(({ t }) => t)
}
