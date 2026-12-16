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
