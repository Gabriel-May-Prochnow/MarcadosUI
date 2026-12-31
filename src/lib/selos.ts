// Selos paranormais: fazer no interlúdio e usar (puro, testado; Livro de Regras, p. 33 e 151; Arquivos Secretos 5, p. 58).
// Quem muda a ficha é `rolagens.ts`. O selo é um item com o ritual guardado em `seal`.

import { achar, vezes } from './efeitoRolagem'
import type { Agente, Item, Ritual } from './esquema'
import { custoDoRitual, formasDoRitual, type FormaRitual } from './gasto'
import { semAcento } from './texto'

const DA_TRILHA = ['caligrafia eficiente', 'decifrar a distancia', 'selo supremo']

export const sabeFazerSelos = (agente: Agente) => !!(achar(agente, 'criar selo') || achar(agente, 'metodo intuitivo'))
/** Presença; quem ganha Criar Selo duas vezes tem o dobro. */
export const maximoDeSelos = (agente: Agente) => Math.max(0, agente.attributes.PRE) * (vezes(agente, 'criar selo') + vezes(agente, 'metodo intuitivo') > 1 ? 2 : 1)
export const selosPorAcao = (agente: Agente) => (achar(agente, 'metodo intuitivo') ? 2 + DA_TRILHA.filter((h) => achar(agente, h)).length : 1)
export const acoesDeSelar = (agente: Agente, quantos: number) => Math.ceil(quantos / selosPorAcao(agente))
export const selosFeitos = (agente: Agente) => agente.inventory.items.reduce((t, i) => t + (i.seal ? i.qty : 0), 0)

export const nomeDoSelo = (ritual: Ritual) => `Selo: ${ritual.name || 'ritual'}`.slice(0, 60)
/** O que muda no item do catálogo. */
export const seloDe = (agente: Agente, ritual: Ritual): Pick<Item, 'name' | 'seal'> => ({
  name: nomeDoSelo(ritual),
  seal: { ritual, easy: !!achar(agente, 'caligrafia eficiente'), supreme: !!achar(agente, 'selo supremo') },
})

export const conheceRitual = (agente: Agente, r: Ritual) => agente.rituals.list.some((x) => (r.catalogId && x.catalogId === r.catalogId) || semAcento(x.name).trim() === semAcento(r.name).trim())

export interface UsoDoSelo {
  forma: FormaRitual
  /** Só o que a forma tem a mais: o resto já foi pago ao fazer o selo. */
  custo: number
  /** Teste de Ocultismo de quem não conhece o ritual; null = sem teste. */
  dt: number | null
  /** Soma à DT de quem resiste e aos dados. */
  maisDt: number
  maisDados: number
}

/** Quem não conhece o ritual só usa a forma normal. */
export function usosDoSelo(agente: Agente, selo: NonNullable<Item['seal']>): UsoDoSelo[] {
  const { ritual, easy, supreme } = selo
  const sabe = conheceRitual(agente, ritual)
  const base = custoDoRitual(ritual, 'normal')
  return (sabe ? formasDoRitual(ritual) : (['normal'] as FormaRitual[])).map((forma) => ({
    forma,
    custo: supreme ? 0 : Math.max(0, custoDoRitual(ritual, forma) - base),
    dt: sabe || supreme ? null : (easy ? 10 : 20) + base,
    maisDt: supreme && ritual.resistance.trim() ? 5 : 0,
    maisDados: supreme && /d\d/i.test(ritual.forms[forma]) ? 3 : 0,
  }))
}

/** Os rituais da ficha e os que estão nos selos dela. */
export const rituaisComSelos = (agente: Agente): Ritual[] => [...agente.rituals.list, ...agente.inventory.items.flatMap((i) => (i.seal ? [i.seal.ritual] : []))]
