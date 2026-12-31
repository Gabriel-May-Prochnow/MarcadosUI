// O que cada ação do interlúdio dá (puro, testado; Livro de Regras, p. 92 e 93; com Determinação,
// Sobrevivendo ao Horror, p. 104).
// Quem muda a ficha é `rolagens.ts`; a janela é `src/ficha/Interludio.svelte`.

import { achar } from './efeitoRolagem'
import type { Agente, Ritual } from './esquema'
import { acoesDeFabricar, type Fabricacao } from './fabricar'
import type { Numeros } from './habilidadesAutomaticas'
import { acoesDeSelar } from './selos'
import { semAcento } from './texto'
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
  { chave: 'tactics', nome: 'Dados de tática', atributos: [], limite: null },
  { chave: 'bond', nome: 'Relacionamento', atributos: [], limite: null },
] as const satisfies readonly { chave: string; nome: string; /** Vazio = todos. */ atributos: Atributo[]; /** null = sem máximo. */ limite: Atributo | null }[]
export type ChaveBonus = (typeof BONUS_GUARDADOS)[number]['chave']

export const bonusDe = (chave: ChaveBonus) => BONUS_GUARDADOS.find((b) => b.chave === chave)!
/** Leitor Contumaz usa a leitura em qualquer perícia. */
export const atributosDoBonus = (agente: Agente, chave: ChaveBonus): readonly Atributo[] => (chave === 'reading' && achar(agente, 'leitor contumaz') ? [] : bonusDe(chave).atributos)
export function bonusValeEm(agente: Agente, chave: ChaveBonus, atributo: Atributo): boolean {
  const lista = atributosDoBonus(agente, chave)
  return !lista.length || lista.includes(atributo)
}
export function limiteDoBonus(agente: Agente, chave: ChaveBonus): number {
  const { limite } = bonusDe(chave)
  return limite ? Math.max(0, agente.attributes[limite]) : Infinity
}

const MAIOR = [4, 6, 8, 10, 12]
/** Que dado o bônus soma: Leitor Contumaz, Absorver Conhecimento, O Inteligentão e Treinamento Militarizado mudam. */
export function dadoDoBonus(agente: Agente, chave: ChaveBonus, mais = 0): string {
  let lados = 6
  let n = 1
  if (chave === 'exercise' && achar(agente, 'treinamento militarizado')) lados = 8
  if (chave === 'reading') {
    if (achar(agente, 'leitor contumaz')) lados = 8
    if (achar(agente, 'absorver conhecimento')) lados = MAIOR[Math.min(MAIOR.length - 1, MAIOR.indexOf(lados) + 1)]
    if (achar(agente, 'o inteligentao')) n = 2
  }
  if (chave === 'tactics') lados = agente.restBonuses.tacticsDie
  return `${n + mais}d${lados}`
}

/** Também entra em rolagens de dano. */
export const bonusNoDano = (agente: Agente, chave: ChaveBonus) => chave === 'tactics' || (chave === 'exercise' && !!achar(agente, 'treinamento militarizado'))
/** Com 2 PE, um dado a mais (Leitor Contumaz). */
export const bonusComMais = (agente: Agente, chave: ChaveBonus) => chave === 'reading' && !!achar(agente, 'leitor contumaz')

/** O que o descanso soma na ficha: o manual lido e o máximo de PE da folga. */
export function numerosDoDescanso(agente: Agente): { nome: string; numeros: Numeros }[] {
  const { manual, manualPlus, leisure } = agente.restBonuses
  const treino = manual && !agente.skills[manual]?.training ? 5 : 0
  return [
    ...(manual ? [{ nome: 'Manual operacional', numeros: { pericias: { [manual]: treino + (manualPlus ? 5 : 0) } } }] : []),
    ...(leisure ? [{ nome: 'Lazer', numeros: { pe: leisure } }] : []),
  ]
}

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
  fabricar: Fabricacao[]
  /** Criar Selo: um ritual da ficha (id) por selo. */
  selar: string[]
  /** Estudar Fraquezas: pistas usadas; 0 = não estuda. */
  fraquezas: number
  /** Meditação Ocultista: recupera PE sem dormir. */
  meditar: boolean
  /** Drone em Interlúdio: 3 PE, e dormir recupera mais. */
  drone: boolean
  /** Perícia do manual operacional lido; '' = nenhum. */
  manual: string
  manualAprimorado: boolean
  /** Municiador Ambulante: munição que recebe os pacotes; '' = não. */
  municiar: string
  /** Resolve o problema deixado pela folga. */
  resolver: boolean
  /** Ensaiar combate: a margem a mais que fica; 0 = não ensaia. */
  ensaio: number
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
  fabricar: [],
  selar: [],
  fraquezas: 0,
  meditar: false,
  drone: false,
  manual: '',
  manualAprimorado: false,
  municiar: '',
  resolver: false,
  ensaio: 0,
})

/** Com Gororoba, alimentar-se não gasta ação. */
export function contarAcoes(i: Interludio, agente?: Agente): number {
  const comer = +(i.alimentar && !(agente && achar(agente, 'gororoba')))
  return +i.dormir + +i.relaxar + comer + i.exercitar + i.ler + i.manutencao + i.revisar.length + i.aprender.length + +i.meditar + +!!i.manual + +!!i.municiar + +i.resolver + +(i.fraquezas > 0) + +(i.ensaio > 0) + (agente ? acoesDeFabricar(agente, i.fabricar) + acoesDeSelar(agente, i.selar.length) : 0)
}

/** Margem que o Ensaio dá, pelo NEX de quem tem a trilha Performático (Arquivos Secretos 3, p. 119). */
export const margemDoEnsaio = (nex: number) => (nex >= 99 ? 4 : nex >= 65 ? 3 : nex >= 40 ? 2 : 1)

/** Dados de pacotes que Municiador Ambulante prepara. */
export const dadosDoMuniciador = (agente: Agente) => `${Math.max(1, agente.attributes.INT)}d6`

/**
 * Quanto cada coisa recupera, sem olhar o máximo da ficha. `limitePe` é o limite de PE por turno. Com
 * Determinação, dormir só recupera PV, relaxar recupera PD e o prato favorito dá PD temporários.
 */
export function ganhosDoInterludio(i: Interludio, limitePe: number, determinacao = false, notebook = false) {
  const { vezes } = DESCANSOS.find((d) => d.chave === i.descanso)!
  const pratos = i.alimentar ? [i.prato, i.segundoPrato] : []
  const quantos = (p: Prato) => pratos.filter((x) => x === p).length
  const recupera = (aMais: number) => Math.floor(limitePe * (vezes + aMais))
  // Ver um filme no notebook: 1 a mais.
  const relaxando = i.relaxar ? recupera(0) + Math.max(1, i.juntos) + +notebook : 0
  const guarda = i.dormir && i.drone ? 2 : 0
  const meditando = i.meditar ? Math.floor(2 * limitePe * vezes) : 0
  return {
    pv: i.dormir ? recupera(quantos('nutritivo')) * (i.cuidados ? 2 : 1) + guarda : 0,
    pe: determinacao ? 0 : (i.dormir ? recupera(quantos('energetico')) + guarda : 0) + meditando,
    san: i.relaxar && !determinacao ? relaxando + 2 * quantos('favorito') : 0,
    pd: determinacao ? relaxando + meditando : 0,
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
