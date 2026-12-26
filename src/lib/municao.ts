// Munição por pacotes (puro, testado): cada pacote dura algumas cenas, não importa quantos tiros
// (Livro de Regras, p. 59). Quem gasta é o jogador, no fim da cena.

import { semAcento } from './agentes'
import type { Item } from './esquema'

type Unidade = 'cena' | 'missão' | 'disparo'
interface Duracao {
  vezes: number
  unidade: Unidade
}

const POR_NOME: [RegExp, Duracao][] = [
  [/bala.*curta/, { vezes: 2, unidade: 'cena' }],
  [/flecha|virote/, { vezes: 1, unidade: 'missão' }],
  [/foguete/, { vezes: 1, unidade: 'disparo' }],
]
const PADRAO: Duracao = { vezes: 1, unidade: 'cena' }
const PLURAL: Record<Unidade, string> = { cena: 'cenas', missão: 'missões', disparo: 'disparos' }

export const ehMunicao = (item: Item) => item.kind === 'municao'

/** Pelo nome, para valer também nas munições escritas à mão e nas vindas do C.R.I.S. */
export function duracaoDoPacote(item: Item): Duracao {
  const pelaRegra = POR_NOME.find(([r]) => r.test(semAcento(item.name)))?.[1] ?? PADRAO
  return { ...pelaRegra, vezes: item.packUses ?? pelaRegra.vezes }
}

/** Quantas cenas (ou missões, ou disparos) ainda dá para usar. */
export function restaMunicao(item: Item): number {
  const { vezes } = duracaoDoPacote(item)
  return (item.qty - 1) * vezes + Math.max(0, vezes - item.packSpent)
}

export const acabou = (item: Item) => ehMunicao(item) && restaMunicao(item) === 0

export function textoRestante(item: Item): string {
  const n = restaMunicao(item)
  const { unidade } = duracaoDoPacote(item)
  return n ? `${n} ${n === 1 ? unidade : PLURAL[unidade]}` : 'acabou'
}

/** Como o item fica depois de gastar uma cena. O último pacote fica na ficha, vazio, para repor. */
export function gastarUma(item: Item): Pick<Item, 'qty' | 'packSpent'> {
  const { vezes } = duracaoDoPacote(item)
  if (item.packSpent + 1 < vezes) return { qty: item.qty, packSpent: item.packSpent + 1 }
  return item.qty > 1 ? { qty: item.qty - 1, packSpent: 0 } : { qty: 1, packSpent: vezes }
}

/** Pacotes que ainda pesam na carga: o vazio não conta. */
export const pacotesCheios = (item: Item) => (acabou(item) ? 0 : item.qty)
