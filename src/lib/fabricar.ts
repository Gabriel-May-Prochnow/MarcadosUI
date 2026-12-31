// Fabricar itens num interlúdio (puro, testado; Sobrevivendo ao Horror, p. 94; Arquivos Secretos 6, p. 68).
// Quem rola e adiciona o item à ficha é `rolagens.ts`.

import type { ItemCatalogo } from './catalogo'
import { achar } from './efeitoRolagem'
import type { Agente } from './esquema'

export interface Fabricacao {
  id: string
  nome: string
  categoria: number
  /** Munição, explosivo ou o que se gasta ao usar: leva uma ação; o resto, duas. */
  consumivel: boolean
  /** Versão que dura uma cena, com DT 5 a menos. */
  improvisado: boolean
  semKit: boolean
  remedio: boolean
  /** Farmacêutico de Campo: paga PE e não faz teste. */
  farmaceutico: boolean
}

const CONSUMIVEIS = new Set(['cicatrizante', 'as02-bandagem', 'as02-dose-de-alcool', 'as02-incenso', 'spray-de-pimenta', 'alimento-energetico', 'estrepes-saco'])
export const ehConsumivel = (i: Pick<ItemCatalogo, 'id' | 'tipo' | 'grupo'>) => i.tipo === 'municao' || i.grupo === 'Explosivos' || i.grupo === 'Medicamentos' || CONSUMIVEIS.has(i.id)
/** Em campo não se fabrica nada paranormal, nem animais ou drones. */
export const daParaFabricar = (i: Pick<ItemCatalogo, 'id' | 'tipo' | 'grupo' | 'elemento'>) => i.tipo !== 'amaldicoado' && !i.elemento && i.grupo !== 'Itens paranormais' && i.id !== 'cao-adestrado'
export const ehRemedio = (i: Pick<ItemCatalogo, 'id' | 'grupo'>) => i.id === 'cicatrizante' || i.grupo === 'Medicamentos'

const temKit = (agente: Agente) => agente.inventory.items.some((i) => i.catalogId === 'kit-de-pericia' || /^kit de /i.test(i.name))

export const novaFabricacao = (agente: Agente, i: ItemCatalogo): Fabricacao => ({
  id: i.id,
  nome: i.nome,
  categoria: i.categoria,
  consumivel: ehConsumivel(i),
  improvisado: false,
  semKit: !temKit(agente),
  remedio: ehRemedio(i),
  farmaceutico: ehRemedio(i) && !!achar(agente, 'farmaceutico de campo'),
})

export const dtParaFabricar = (f: Pick<Fabricacao, 'categoria' | 'improvisado'>) => 15 + 5 * f.categoria - (f.improvisado ? 5 : 0)
export const custoDoFarmaceutico = (f: Pick<Fabricacao, 'categoria'>) => 2 + 2 * f.categoria

/** Fabricação Própria faz dois consumíveis por ação e o resto com uma. O primeiro remédio do Farmacêutico não gasta ação. */
export function acoesDeFabricar(agente: Agente, lista: Fabricacao[]): number {
  const rapido = !!achar(agente, 'fabricacao propria')
  const remedios = lista.filter((f) => f.farmaceutico).length
  const normais = lista.filter((f) => !f.farmaceutico)
  const consumiveis = normais.filter((f) => f.consumivel).length
  const outros = normais.length - consumiveis
  return Math.max(0, remedios - 1) + (rapido ? Math.ceil(consumiveis / 2) + outros : consumiveis + 2 * outros)
}
