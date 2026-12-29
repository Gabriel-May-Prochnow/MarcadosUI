// O que muda os dados de um ataque pela situação: flanquear, atirar em quem está no corpo a corpo e as condições
// de quem ataca (Livro de Regras, p. 85, 89 e 310). O que muda a Defesa fica em `acerto.ts`. Puro, testado no Vitest.

import { nomeCondicao } from '../condicoes'
import { noAlcance } from './alcance'
import { achatamento } from './chao'
import type { Cena, Token } from './cena'
import { deJogador } from './iniciativa'

/** Um d20 a mais ou a menos no teste, e por quê. */
export interface Ajuste {
  motivo: string
  dados: number
}

/** Condições que tiram dados do ataque. Do mesmo grupo vale só a pior: uma é o agravamento da outra. */
const CONDICOES_NO_ATAQUE: Record<string, number>[] = [
  { apavorado: 2, abalado: 1 },
  { exausto: 2, debilitado: 2, fatigado: 1, fraco: 1 },
  { ofuscado: 1 },
  { agarrado: 1 },
  { enredado: 1 },
]
const FORA_DA_LUTA = ['morrendo', 'inconsciente', 'paralisado', 'petrificado', 'atordoado', 'pasmo']

/** Está em pé e pode lutar corpo a corpo. */
const luta = (t: Token) => !t.objeto && (!t.pv || t.pv.atual > 0) && !t.condicoes.some((c) => FORA_DA_LUTA.includes(c))
/** Do lado do mestre, só quem tem o que fazer num combate: um NPC parado não ajuda ninguém. */
const doLado = (t: Token, jogadores: boolean) => (jogadores ? deJogador(t) : !deJogador(t) && !!(t.acoes.length || t.ameaca || t.criatura))

/** Menor ângulo, visto do alvo, para os dois estarem em lados opostos: tokens fora da grade nunca ficam bem em linha. */
const LADOS_OPOSTOS = (140 * Math.PI) / 180

function opostos(cena: Cena, alvo: Token, a: Token, b: Token): boolean {
  const estica = achatamento(cena.grade)
  const angulo = (t: Token) => Math.atan2((t.y - alvo.y) * estica, t.x - alvo.x)
  const abre = Math.abs(angulo(a) - angulo(b))
  return Math.min(abre, 2 * Math.PI - abre) >= LADOS_OPOSTOS
}

/** `perto` = ataque corpo a corpo. Sem alvo, só contam as condições de quem ataca. */
export function ajustesDoAtaque(cena: Cena, atacante: Token, alvo: Token | undefined, perto: boolean): Ajuste[] {
  const ajustes = CONDICOES_NO_ATAQUE.flatMap((grupo): Ajuste[] => {
    const pior = Object.keys(grupo).filter((c) => atacante.condicoes.includes(c)).sort((a, b) => grupo[b] - grupo[a])[0]
    return pior ? [{ motivo: nomeCondicao(pior), dados: -grupo[pior] }] : []
  })
  if (perto && atacante.condicoes.includes('caido')) ajustes.push({ motivo: 'Caído', dados: -2 })
  if (!alvo || deJogador(alvo) === deJogador(atacante)) return ajustes
  // Quem luta corpo a corpo com o alvo; o atacante também conta, se estiver encostado nele.
  const encostados = noAlcance(cena, alvo, 'toque').filter((t) => luta(t) && doLado(t, deJogador(atacante)))
  if (perto) {
    if (encostados.some((t) => t.id !== atacante.id && opostos(cena, alvo, atacante, t))) ajustes.push({ motivo: 'Flanqueando', dados: 1 })
  } else if (encostados.length) ajustes.push({ motivo: 'Alvo no corpo a corpo', dados: -1 })
  return ajustes
}

/** Soma dos dados, sem os motivos que a pessoa desligou. */
export const somaDosAjustes = (ajustes: Ajuste[], desligados: string[] = []): number => ajustes.reduce((s, a) => s + (desligados.includes(a.motivo) ? 0 : a.dados), 0)

/** "+1 dado", "−2 dados"; vazio quando não muda nada. */
export const nomeDosDados = (n: number): string => (n ? `${n > 0 ? '+' : '−'}${Math.abs(n)} dado${Math.abs(n) > 1 ? 's' : ''}` : '')
