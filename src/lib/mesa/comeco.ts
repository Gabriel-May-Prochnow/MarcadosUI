// O que Sangrando e Em chamas fazem no começo da vez de quem está assim (Livro de Regras, condições). Puro, testado
// no Vitest. A mesa rola; quem tira os PV e a condição é o mestre, num toque (`ComecoDaVez.svelte`).

import { aleatorioPadrao, rolarDado, rolarTeste, type Aleatorio } from '../dados'
import type { Cena, Token } from './cena'
import { foraDeCombate } from './ataques'

export const DT_SANGRANDO = 20

export interface EfeitoDoComeco {
  condicao: 'sangrando' | 'em-chamas'
  /** Teste de Vigor de quem está sangrando; quem passa deixa de sangrar. */
  teste: { total: number; passou: boolean } | null
  dano: number
}

export function rolarComeco(condicoes: string[], vigor: number, aleatorio: Aleatorio = aleatorioPadrao): EfeitoDoComeco[] {
  const efeitos: EfeitoDoComeco[] = []
  if (condicoes.includes('sangrando')) {
    const { total } = rolarTeste(vigor, 0, aleatorio)
    const passou = total >= DT_SANGRANDO
    efeitos.push({ condicao: 'sangrando', teste: { total, passou }, dano: passou ? 0 : rolarDado(6, aleatorio) })
  }
  if (condicoes.includes('em-chamas')) efeitos.push({ condicao: 'em-chamas', teste: null, dano: rolarDado(6, aleatorio) })
  return efeitos
}

/** De quem estes começos valem agora, uma vez por rodada: voltar a vez e passar de novo não repete. Já anota. */
export function comecam(cena: Cena, ids: string[], tambem: (t: Token) => boolean = () => false): Token[] {
  const ini = cena.iniciativa
  if (!ini) return []
  const novos = cena.tokens.filter((t) => ids.includes(t.id) && (t.condicoes.some((c) => c === 'sangrando' || c === 'em-chamas') || tambem(t)) && !foraDeCombate(t) && !ini.comecados?.some((c) => c.id === t.id && c.rodada >= ini.rodada))
  if (novos.length) ini.comecados = [...(ini.comecados ?? []).filter((c) => !novos.some((t) => t.id === c.id)), ...novos.map((t) => ({ id: t.id, rodada: ini.rodada }))]
  return novos
}
