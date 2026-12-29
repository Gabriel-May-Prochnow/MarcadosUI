// O que cada ação do interlúdio dá (puro, testado; Livro de Regras, p. 92 e 93; com Determinação,
// Sobrevivendo ao Horror, p. 104).
// Quem muda a ficha é `rolagens.ts`; a janela é `src/ficha/Interludio.svelte`.

import type { Agente, Ritual } from './esquema'
import { semAcento } from './agentes'
import type { Atributo } from './regras'

export const ACOES_POR_INTERLUDIO = 2

export const DESCANSOS = [
  { chave: 'precaria', nome: 'Precário', vezes: 0.5, efeito: 'metade', exemplo: 'Carro ou barraca' },
  { chave: 'normal', nome: 'Normal', vezes: 1, efeito: 'padrão', exemplo: 'Quarto simples' },
  { chave: 'confortavel', nome: 'Confortável', vezes: 2, efeito: 'dobro', exemplo: 'Hotel bom' },
  { chave: 'luxuosa', nome: 'Luxuoso', vezes: 3, efeito: 'triplo', exemplo: 'Hotel de luxo' },
] as const
export type Descanso = (typeof DESCANSOS)[number]['chave']

export const PRATOS = [
  { chave: 'favorito', nome: 'Favorito', efeito: '+2 de Sanidade ao relaxar' },
  { chave: 'nutritivo', nome: 'Nutritivo', efeito: 'mais PV ao dormir' },
  { chave: 'energetico', nome: 'Energético', efeito: 'mais PE ao dormir' },
  { chave: 'rapido', nome: 'Rápido', efeito: '+5 ao revisar o caso' },
] as const
export type Prato = (typeof PRATOS)[number]['chave']
/** O que o prato faz para quem joga com Determinação, onde muda. */
export const PRATOS_COM_PD: Partial<Record<Prato, string>> = { favorito: '2 PD temporários', energetico: 'sem efeito, porque dormir não recupera PD' }

/** Os bônus de +1d6: cada um vale em testes de alguns atributos, e o máximo guardado vem de outro. */
export const BONUS_GUARDADOS = [
  { chave: 'exercise', nome: 'Exercício', atributos: ['AGI', 'FOR', 'VIG'], limite: 'VIG' },
  { chave: 'reading', nome: 'Leitura', atributos: ['INT', 'PRE'], limite: 'INT' },
] as const satisfies readonly { chave: string; nome: string; atributos: Atributo[]; limite: Atributo }[]
export type ChaveBonus = (typeof BONUS_GUARDADOS)[number]['chave']

export const bonusDe = (chave: ChaveBonus) => BONUS_GUARDADOS.find((b) => b.chave === chave)!
export const bonusValeEm = (chave: ChaveBonus, atributo: Atributo) => (bonusDe(chave).atributos as readonly Atributo[]).includes(atributo)
export const limiteDoBonus = (agente: Agente, chave: ChaveBonus) => Math.max(0, agente.attributes[bonusDe(chave).limite])

/** Uma tentativa de aprender um ritual (Sobrevivendo ao Horror, p. 113). */
export interface Estudo {
  ritual: Ritual
  /** Item gasto no estudo: o selo paranormal some, passe ou não. '' = outra fonte. */
  selo: string
}

export interface Interludio {
  descanso: Descanso
  dormir: boolean
  /** Alguém do grupo passou no teste de Cuidados Prolongados (Medicina): dobra os PV de dormir. */
  cuidados: boolean
  relaxar: boolean
  /** Quantos personagens relaxam neste interlúdio, contando este. */
  juntos: number
  alimentar: boolean
  prato: Prato
  /** Com Ingrediente Secreto no grupo, a refeição dá dois pratos. */
  segundoPrato: Prato | ''
  exercitar: number
  ler: number
  manutencao: number
  /** Uma perícia por vez que revisa o caso. */
  revisar: string[]
  /** Um por ação gasta: falhando, dá para tentar de novo com outra. */
  aprender: Estudo[]
}

export const novoInterludio = (): Interludio => ({
  descanso: 'normal',
  dormir: false,
  cuidados: false,
  relaxar: false,
  juntos: 1,
  alimentar: false,
  prato: 'favorito',
  segundoPrato: '',
  exercitar: 0,
  ler: 0,
  manutencao: 0,
  revisar: [],
  aprender: [],
})

export function contarAcoes(i: Interludio): number {
  return +i.dormir + +i.relaxar + +i.alimentar + i.exercitar + i.ler + i.manutencao + i.revisar.length + i.aprender.length
}

/**
 * Quanto cada coisa recupera, sem olhar o máximo da ficha. `limitePe` é o limite de PE por turno. Com
 * Determinação, dormir só recupera PV, relaxar recupera PD e o prato favorito dá PD temporários.
 */
export function ganhosDoInterludio(i: Interludio, limitePe: number, determinacao = false) {
  const { vezes } = DESCANSOS.find((d) => d.chave === i.descanso)!
  const pratos = i.alimentar ? [i.prato, i.segundoPrato] : []
  const quantos = (p: Prato) => pratos.filter((x) => x === p).length
  const recupera = (aMais: number) => Math.floor(limitePe * (vezes + aMais))
  const relaxando = i.relaxar ? recupera(0) + Math.max(1, i.juntos) : 0
  return {
    pv: i.dormir ? recupera(quantos('nutritivo')) * (i.cuidados ? 2 : 1) : 0,
    pe: i.dormir && !determinacao ? recupera(quantos('energetico')) : 0,
    san: i.relaxar && !determinacao ? relaxando + 2 * quantos('favorito') : 0,
    pd: determinacao ? relaxando : 0,
    /** PD temporários. */
    temporarios: determinacao ? 2 * quantos('favorito') : 0,
    /** Somado ao teste de cada vez que revisa o caso. */
    revisar: 5 * quantos('rapido'),
  }
}

/** Soma sem passar do máximo; pontos temporários, já acima dele, ficam como estão. */
export const recuperar = (atual: number, ganho: number, maximo: number) => Math.max(atual, Math.min(maximo, atual + ganho))

/** O maior círculo que a ficha alcança pelo NEX. Quem não é ocultista só sabe pelo mestre. */
export const circuloDoNex = (nex: number) => (nex >= 85 ? 4 : nex >= 55 ? 3 : nex >= 25 ? 2 : 1)

export const selosDaFicha = (agente: Agente) => agente.inventory.items.filter((i) => i.catalogId === 'selos-paranormais' || /\bselos? paranorma/.test(semAcento(i.name)))

/** Itens da ficha que atrapalham o descanso. */
export function itensQueAtrapalham(agente: Agente): string[] {
  const tem = (id: string) => agente.inventory.items.some((x) => x.catalogId === id)
  return [
    ...(tem('dedo-decepado') ? ['Dedo Decepado: antes de dormir ou relaxar, role 1d4. No 1, você não recupera nada.'] : []),
    ...(tem('coroa-de-espinhos') ? ['Coroa de Espinhos: vestida, ela não deixa recuperar Sanidade no descanso.'] : []),
  ]
}
