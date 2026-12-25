// Cópia em bloco entre os modos: "Atualizar com a nuvem" (nuvem → navegador) e
// "Enviar fichas deste navegador" (navegador → nuvem). Decide, ficha a ficha, o que gravar no destino.
// Regra: a versão de origem vence, a não ser que a do destino tenha sido alterada depois (`updatedAt`
// mais novo), para não perder trabalho. Fichas que só existem no destino ficam como estão.
// Compara só pelo `updatedAt`, para o plano poder ser feito com a lista resumida da nuvem (sem imagens).

import type { Agente } from './esquema'

export interface PlanoSincronizacao {
  /** Fichas da origem que entram (novas) ou substituem a do destino. */
  gravar: Agente[]
  novas: number
  substituidas: number
  /** As fichas de `gravar` que substituem uma já existente no destino (para mostrar os nomes). */
  listaSubstituidas: Agente[]
  /** Mesma data de alteração nos dois lados (nada a fazer). */
  iguais: number
  /** Fichas cuja versão no destino é mais nova: ficam como estão. */
  destinoMaisNovo: Agente[]
}

function instante(iso: string): number {
  const t = Date.parse(iso)
  return Number.isNaN(t) ? 0 : t
}

/** O mínimo para comparar uma ficha entre a conta e o aparelho. */
export type VersaoFicha = Pick<Agente, 'id' | 'updatedAt'>

/** Onde está a versão mais atualizada de cada ficha guardada nos dois lugares (as iguais ficam de fora). */
export function ondeMaisNova(naConta: VersaoFicha[], noAparelho: VersaoFicha[]): Map<string, 'conta' | 'aparelho'> {
  const locais = new Map(noAparelho.map((a) => [a.id, instante(a.updatedAt)]))
  const onde = new Map<string, 'conta' | 'aparelho'>()
  for (const a of naConta) {
    const local = locais.get(a.id)
    const online = instante(a.updatedAt)
    if (local === undefined || local === online) continue
    onde.set(a.id, online > local ? 'conta' : 'aparelho')
  }
  return onde
}

export function planejarSincronizacao(origem: Agente[], destino: Agente[]): PlanoSincronizacao {
  const noDestino = new Map(destino.map((a) => [a.id, a]))
  const plano: PlanoSincronizacao = {
    gravar: [],
    novas: 0,
    substituidas: 0,
    listaSubstituidas: [],
    iguais: 0,
    destinoMaisNovo: [],
  }
  for (const a of origem) {
    const existente = noDestino.get(a.id)
    if (!existente) {
      plano.gravar.push(a)
      plano.novas++
      continue
    }
    const tOrigem = instante(a.updatedAt)
    const tDestino = instante(existente.updatedAt)
    if (tDestino > tOrigem) plano.destinoMaisNovo.push(existente)
    else if (tDestino === tOrigem) plano.iguais++
    else {
      plano.gravar.push(a)
      plano.listaSubstituidas.push(a)
      plano.substituidas++
    }
  }
  return plano
}

/**
 * Com limite de fichas no destino (conta online): só entram tantas fichas novas quantas `vagas`;
 * as que sobrarem vão para `naoCabem`. Substituições não ocupam vaga.
 */
export function limitarNovas(plano: PlanoSincronizacao, vagas: number): { plano: PlanoSincronizacao; naoCabem: Agente[] } {
  const substituidas = new Set(plano.listaSubstituidas.map((a) => a.id))
  const gravar: Agente[] = []
  const naoCabem: Agente[] = []
  let livres = Math.max(0, vagas)
  for (const a of plano.gravar) {
    if (substituidas.has(a.id)) gravar.push(a)
    else if (livres > 0) {
      gravar.push(a)
      livres--
    } else naoCabem.push(a)
  }
  return { plano: { ...plano, gravar, novas: plano.novas - naoCabem.length }, naoCabem }
}
