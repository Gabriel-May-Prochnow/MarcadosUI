// O que as condições tiram dos testes (Livro de Regras, p. 310). Puro, testado no Vitest. O que tiram da Defesa
// fica em `mesa/acerto.ts`: a ficha mostra a Defesa sem elas, e a mesa desconta no ataque.

import type { Atributo } from './regras'

/** Um d20 a mais ou a menos no teste, e por quê. */
export interface Desconto {
  chave: string
  dados: number
}

/** O teste: de atributo puro (sem `pericia`) ou de perícia, e se é um ataque (`perto` = corpo a corpo). */
export interface TesteComCondicao {
  atributo: Atributo
  pericia?: string
  ataque?: 'perto' | 'longe'
}

const FISICOS: Atributo[] = ['AGI', 'FOR', 'VIG']

type Regra = { dados: number; vale: (t: TesteComCondicao) => boolean }
const fisico = (dados: number): Regra => ({ dados, vale: (t) => FISICOS.includes(t.atributo) })
const mental = (dados: number): Regra => ({ dados, vale: (t) => !FISICOS.includes(t.atributo) })
const reflexos: Regra = { dados: 1, vale: (t) => t.pericia === 'reflexos' }
const noAtaque: Regra = { dados: 1, vale: (t) => !!t.ataque }

/** Do mesmo grupo vale só a pior: uma é o agravamento da outra. */
const GRUPOS: Record<string, Regra>[] = [
  { apavorado: { dados: 2, vale: (t) => !!t.pericia }, abalado: { dados: 1, vale: () => true } },
  { exausto: fisico(2), debilitado: fisico(2), fatigado: fisico(1), fraco: fisico(1) },
  { tremulo: { dados: 1, vale: (t) => t.atributo === 'FOR' || t.atributo === 'VIG' } },
  { esmorecido: mental(2), frustrado: mental(1) },
  // As três vêm da mesma falta de reação; indefeso falha sozinho em Reflexos, e quem joga vê o aviso.
  { indefeso: reflexos, desprevenido: reflexos, surpreendido: reflexos },
  { cego: { dados: 2, vale: (t) => !!t.pericia && (t.atributo === 'AGI' || t.atributo === 'FOR') } },
  { ofuscado: { dados: 1, vale: (t) => !!t.ataque || t.pericia === 'percepcao' } },
  { fascinado: { dados: 2, vale: (t) => t.pericia === 'percepcao' } },
  { surdo: { dados: 2, vale: (t) => t.pericia === 'iniciativa' } },
  { agarrado: noAtaque },
  { enredado: noAtaque },
  { caido: { dados: 2, vale: (t) => t.ataque === 'perto' } },
]

/** O que cada condição tira deste teste. `fora`: as que a pessoa desligou. */
export function descontosDasCondicoes(condicoes: string[], teste: TesteComCondicao, fora: string[] = []): Desconto[] {
  return GRUPOS.flatMap((grupo) => {
    const valem = Object.keys(grupo).filter((c) => condicoes.includes(c) && !fora.includes(c) && grupo[c].vale(teste))
    const pior = valem.sort((a, b) => grupo[b].dados - grupo[a].dados)[0]
    return pior ? [{ chave: pior, dados: -grupo[pior].dados }] : []
  })
}

export const somaDosDescontos = (d: Desconto[]) => d.reduce((t, x) => t + x.dados, 0)

/** Em que cada condição pesa, para a pessoa conferir antes de desligar. */
const RESUMOS: Record<string, string> = {
  abalado: '−1 dado em todos os testes',
  apavorado: '−2 dados nas perícias',
  fraco: '−1 dado em Agilidade, Força e Vigor',
  fatigado: '−1 dado em Agilidade, Força e Vigor',
  debilitado: '−2 dados em Agilidade, Força e Vigor',
  exausto: '−2 dados em Agilidade, Força e Vigor',
  frustrado: '−1 dado em Intelecto e Presença',
  esmorecido: '−2 dados em Intelecto e Presença',
  desprevenido: '−1 dado em Reflexos',
  surpreendido: '−1 dado em Reflexos',
  indefeso: 'falha em Reflexos',
  cego: '−2 dados nas perícias de Agilidade e Força',
  ofuscado: '−1 dado nos ataques e em Percepção',
  fascinado: '−2 dados em Percepção',
  surdo: '−2 dados em Iniciativa',
  agarrado: '−1 dado nos ataques',
  enredado: '−1 dado nos ataques',
  caido: '−2 dados nos ataques corpo a corpo',
  tremulo: '−1 dado em Força e Vigor',
  alquebrado: '+1 PE em habilidades e rituais',
}
export const resumoDaCondicao = (chave: string): string => RESUMOS[chave] ?? ''
