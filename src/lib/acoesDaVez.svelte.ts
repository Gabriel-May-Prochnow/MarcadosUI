// A vez em andamento neste aparelho: quantas ações já foram e que habilidades de uma vez por rodada já saíram.
// Nada é gravado. Fora da mesa não há vez, e nada é contado.

import { nenhuma, partesDaAcao, type AcaoDaVez, type Contagem } from './acoesDaVez'

export const daVez = $state<{ chave: string; gastas: Contagem; mais: Contagem; usadas: string[] }>({ chave: '', gastas: nenhuma(), mais: nenhuma(), usadas: [] })

/** `chave`: de quem é a vez e em que rodada. A mesma vez continua de onde estava. */
export function comecarVez(chave: string) {
  if (daVez.chave !== chave) Object.assign(daVez, { chave, gastas: nenhuma(), mais: nenhuma(), usadas: [] })
}

export function gastarAcao(acao: AcaoDaVez, quanto = 1) {
  for (const a of partesDaAcao(acao)) daVez.gastas[a] = Math.max(0, daVez.gastas[a] + quanto)
}

export function ganharAcao(acao: AcaoDaVez, quanto = 1) {
  for (const a of partesDaAcao(acao)) daVez.mais[a] = Math.max(0, daVez.mais[a] + quanto)
}
