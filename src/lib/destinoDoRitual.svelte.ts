// Em quem vai o ritual que a pessoa está para conjurar: um por ritual, só enquanto a tela está aberta.

import { chaveDoRitual, ritualQueFica, semNada, type DestinoDoRitual } from './efeitosDeRitual'
import type { Ritual } from './esquema'
import type { FormaRitual } from './gasto'
import type { MesaDaFicha } from './mesa/alcance'

export class Destino implements DestinoDoRitual {
  mim = $state(true)
  outra = $state(false)
  aliados = $state<string[]>([])
  opcao = $state('')
  arma = $state('')
  elemento = $state('')
}

export class Destinos {
  private lista = new Map<string, Destino>()
  de(id: string): Destino {
    let d = this.lista.get(id)
    if (!d) this.lista.set(id, (d = new Destino()))
    return d
  }
}

/** O que `usarRitual` precisa saber, e o recado para os aliados da mesa. */
export function paraConjurar(r: Ritual, forma: FormaRitual, d: Destino, mesa?: Pick<MesaDaFicha, 'ajudar'>) {
  const deixa = ritualQueFica(r, forma)
  const escolhas = { opcao: d.opcao, arma: d.arma, elemento: d.elemento }
  const aliados = [...d.aliados]
  return {
    fica: { emMim: d.mim, escolhas },
    aoValer: () => {
      // A arma do aliado é ele quem escolhe, na ficha dele.
      if (deixa && aliados.length && !semNada(deixa, escolhas)) mesa?.ajudar('ritual', deixa.vezes, aliados, chaveDoRitual(deixa, r.element, { ...escolhas, arma: '' }))
    },
  }
}
