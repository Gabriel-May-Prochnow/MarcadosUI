import type { Automacao } from './esquema'
import { ALVOS_AUTOMACAO } from './regras'

const nomeAlvo = (alvo: string) => ALVOS_AUTOMACAO.find((a) => a.chave === alvo)?.nome ?? alvo

/** "PV: +2 por NEX". */
export function descreverAutomacao(a: Automacao) {
  const partes = []
  if (a.perNex) partes.push(`${a.perNex > 0 ? '+' : ''}${a.perNex} por NEX`)
  if (a.flat) partes.push(`${a.flat > 0 ? '+' : ''}${a.flat}`)
  return `${nomeAlvo(a.target)}: ${partes.join(' e ') || '0'}`
}
