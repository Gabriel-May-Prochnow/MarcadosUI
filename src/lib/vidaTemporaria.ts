// Vida temporária: some no fim da cena e é gasta antes da Vida (puro, testado). Cada fonte guarda a sua, porque a
// da Tela de Ruído só segura dano físico. Quem mexe na ficha é `rolagens.ts`; na mesa, `sala.svelte.ts`.
// Livro de Regras, p. 127 (Consumir Manancial), 133 (Forma Monstruosa) e 141 (Tela de Ruído).

import type { Ritual, VidaTemporaria } from './esquema'
import { FORMAS_RITUAL, nomeDaForma, type FormaRitual } from './gasto'
import { ritualNoCatalogo } from './ritualNoCatalogo'

export const totalTemporaria = (lista: VidaTemporaria[]): number => lista.reduce((t, v) => t + v.amount, 0)

/** A mesma fonte não soma consigo: vale a maior. Fontes diferentes somam. */
export function ganharTemporaria(lista: VidaTemporaria[], nova: VidaTemporaria, somar = false): VidaTemporaria[] {
  if (nova.amount <= 0) return lista
  const antes = lista.find((v) => v.source === nova.source)
  if (!antes) return [...lista, nova]
  const amount = somar ? antes.amount + nova.amount : Math.max(antes.amount, nova.amount)
  return lista.map((v) => (v === antes ? { ...nova, amount } : v))
}

/** O dano sai primeiro da que só segura dano físico, depois da outra e por fim da Vida. `fisico`: quanto dele é físico. */
export function gastarVida(lista: VidaTemporaria[], atual: number, dano: number, fisico = dano): { lista: VidaTemporaria[]; atual: number; segurou: number } {
  let [resta, restaFisico] = [Math.max(0, dano), Math.max(0, Math.min(fisico, dano))]
  const nova = lista.map((v) => ({ ...v }))
  for (const soFisica of [true, false])
    for (const v of nova) {
      if (v.physical !== soFisica) continue
      const usa = Math.min(v.amount, soFisica ? restaFisico : resta)
      v.amount -= usa
      resta -= usa
      if (soFisica) restaFisico -= usa
    }
  return { lista: nova.filter((v) => v.amount > 0), atual: Math.min(atual, Math.max(0, atual - resta)), segurou: Math.max(0, dano) - resta }
}

/** A lista com outro total, escrito à mão ou vindo da mesa. */
export function comTotal(lista: VidaTemporaria[], total: number, fonte = 'Mesa'): VidaTemporaria[] {
  const muda = total - totalTemporaria(lista)
  if (!muda) return lista
  return muda > 0 ? ganharTemporaria(lista, { source: fonte, amount: muda, physical: false }, true) : gastarVida(lista, 0, -muda).lista
}

export interface VidaDoRitual {
  /** Valor fixo, ou null = o total dos dados do ritual. */
  valor: number | null
  soFisica: boolean
  /** Conjurado como reação, em vez da vida: quanto tira do dano sofrido. 0 = não tem este modo. */
  reacao: number
  /** Os dados são dano em cada ser, e a vida é a soma de todos. */
  porSer: boolean
}

const RITUAIS: Record<string, { valores: (number | 'dados' | 'por ser' | null)[]; soFisica?: boolean; reacao?: number[] }> = {
  'tela-de-ruido': { valores: [30, 60, null], soFisica: true, reacao: [15, 30, 0] },
  'consumir-manancial': { valores: ['dados', 'dados', 'por ser'] },
  'forma-monstruosa': { valores: [30, 30, 50] },
  'martirio-de-sangue': { valores: [30, 50, null] },
  'sede-de-adrenalina': { valores: [0, 0, 0], reacao: [20, 40, 70] },
}

/** Null = o ritual não dá vida temporária nesta forma. */
export function vidaDoRitual(r: Pick<Ritual, 'catalogId' | 'name'>, forma: FormaRitual): VidaDoRitual | null {
  const id = ritualNoCatalogo(r)?.id
  const regra = id ? RITUAIS[id] : undefined
  const i = FORMAS_RITUAL.indexOf(forma)
  const valor = regra?.valores[i]
  if (!regra || valor === null || valor === undefined) return null
  return { valor: typeof valor === 'number' ? valor : null, soFisica: !!regra.soFisica, reacao: regra.reacao?.[i] ?? 0, porSer: valor === 'por ser' }
}

/** O de um ritual guardado, que só tem o nome da rolagem. */
export function vidaPeloNome(rituais: Ritual[], nome: string): { ritual: Ritual; vida: VidaDoRitual } | null {
  for (const ritual of rituais)
    for (const forma of FORMAS_RITUAL) {
      const vida = nomeDaForma(ritual, forma) === nome ? vidaDoRitual(ritual, forma) : null
      if (vida) return { ritual, vida }
    }
  return null
}
