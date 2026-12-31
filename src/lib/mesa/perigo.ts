// Venenos e outros perigos pedidos pelo mestre: o que acontece com quem passa e com quem falha, já com os dados
// rolados, para ele poder trocar o resultado antes de aplicar (`PerigoRolado.svelte`). Puro, testado no Vitest.

import { danoQuePassa } from './acerto'
import type { DefesasDano } from './sala.svelte'
import { partesDoRitual } from './rituais'
import { dtDoPerigo, enfrentar, perigoDe, type DepoisDoTeste, type PerigoNaFicha } from '../perigos'

export interface CasoDoPerigo {
  d: DepoisDoTeste
  /** Dano rolado, antes de metade e resistências. */
  dano: number
  /** Dano mental além do outro. */
  mental?: number
  /** Quantas rodadas a condição dura; null = até sair do perigo ou o mestre tirar. */
  rodadas: number | null
  /** Vida máxima perdida. */
  perdeu: number
}

export interface LinhaDoPerigo {
  token: string
  /** Null = sem teste: o efeito é certo. */
  dt: number | null
  total: number | null
  passou: boolean
  antes?: PerigoNaFicha
  seFalhar: CasoDoPerigo
  sePassar: CasoDoPerigo
}

/** Os dois lados saem dos mesmos dados: trocar quem passou não rola de novo. */
export function linhaDoPerigo(token: string, chave: string, antes: PerigoNaFicha | undefined, total: number | null, rolar: (dados: string) => number, dadosDoDano?: string): LinhaDoPerigo {
  const guardados = new Map<string, number>()
  const uma = (dados: string) => guardados.get(dados) ?? (guardados.set(dados, rolar(dados)), guardados.get(dados)!)
  let mental: number | undefined
  const dt = dtDoPerigo(chave, antes)
  const ritual = perigoDe(chave)?.grupo === 'ritual'
  const caso = (passou: boolean): CasoDoPerigo => {
    const d = enfrentar(chave, antes, passou, uma, dt !== null && total !== null ? total - dt : 0)
    const dano = d.golpe && (ritual && !d.golpe.doRitual ? d.golpe.dano : (dadosDoDano ?? d.golpe.dano))
    return { d, dano: dano ? uma(dano) : 0, ...(d.golpe?.mental ? { mental: (mental ??= rolar(d.golpe.mental)) } : {}), rodadas: d.golpe?.dura || d.golpe?.some ? uma(d.golpe.dura ?? d.golpe.some!) : null, perdeu: d.tiraDoMaximo && d.fica ? uma(d.tiraDoMaximo) : 0 }
  }
  return { token, dt, total: dt === null ? null : total, passou: dt !== null && total !== null && total >= dt, antes, seFalhar: caso(false), sePassar: caso(true) }
}

export const casoDaLinha = (l: Pick<LinhaDoPerigo, 'passou' | 'seFalhar' | 'sePassar'>) => (l.passou ? l.sePassar : l.seFalhar)

/** Quanto sai dos PV. Sem tipo é perda de Vida, que resistência não segura; `fisico` = o que a vida temporária física segura. */
export function perdaDoPerigo({ d, dano }: CasoDoPerigo, atual: number, defesas: DefesasDano | undefined): { valor: number; fisico: number; motivos: string[] } {
  const pv = Math.max(0, atual)
  if (d.golpe?.derruba) return { valor: pv, fisico: 0, motivos: [] }
  if (d.golpe?.metadeDaVida) return { valor: Math.floor(pv / 2), fisico: 0, motivos: [] }
  const tipo = d.golpe?.tipo
  // O dano mental sai da Sanidade: `sanidadeDoPerigo`.
  if (tipo === 'Mental' || d.golpe?.zeraSanidade) return { valor: 0, fisico: 0, motivos: [] }
  if (d.golpe?.semResistencia) return { valor: dano, fisico: 0, motivos: [] }
  if (!tipo) return { valor: d.metade ? Math.floor(dano / 2) : dano, fisico: 0, motivos: [] }
  const { valor, motivos, fisico } = danoQuePassa(dano, partesDoRitual(dano, tipo.split(' + ')), defesas ?? { resistencias: [], vulnerabilidades: [], imunidades: [] }, d.metade)
  return { valor: d.golpe?.deixaUm ? Math.min(valor, Math.max(0, pv - 1)) : valor, fisico: fisico ?? 0, motivos }
}

/** Quanto sai da Sanidade: o dano mental, menos a resistência, ou tudo. */
export function sanidadeDoPerigo({ d, dano: outro, mental: junto }: CasoDoPerigo, atual: number, mental: number): number {
  if (d.golpe?.zeraSanidade) return Math.max(0, atual)
  const dano = junto ?? (d.golpe?.tipo === 'Mental' ? outro : 0)
  return dano ? Math.min(Math.max(0, atual), Math.max(0, (d.metade ? Math.floor(dano / 2) : dano) - mental)) : 0
}

/** Os que voltam sozinhos no começo da vez. */
export const voltaNaVez = (e: Pick<PerigoNaFicha, 'key'>) => ['Próxima rodada', 'Próximo turno'].includes(perigoDe(e.key)?.repete?.quando ?? '')
/** Os que voltam sozinhos quando a vez acaba. */
export const voltaNoFim = (e: Pick<PerigoNaFicha, 'key'>) => perigoDe(e.key)?.repete?.quando === 'Fim do turno'
