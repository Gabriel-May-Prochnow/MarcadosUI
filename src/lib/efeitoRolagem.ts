// O que uma habilidade muda numa rolagem, e como isso entra num ataque da ficha (puro, testado).
// As habilidades estão em `habilidadesAutomaticas.ts` (valem sempre) e `opcoesDeRolagem.ts` (escolhidas na hora).

import { semAcento } from './texto'
import { ITENS } from './catalogo'
import type { Agente, Ataque, Habilidade } from './esquema'
import { nomeSimples } from './gasto'
import type { Atributo } from './regras'

export interface Efeito {
  /** Somado ao teste. */
  teste?: number
  /** Dados de d20 a mais ou a menos no teste. */
  dados?: number
  /** Um dado somado ao resultado do teste. */
  somaDado?: { dados: string; nome: string }
  /** Somado ao dano; não multiplica no crítico. */
  dano?: number
  /** Dados a mais iguais aos da arma, que multiplicam no crítico. */
  dadosDaArma?: number
  /** Passos do dado da arma: d4, d6, d8, d10, d12, d12+2. */
  passos?: number
  /** Dado da arma, se o dela for menor (golpes sem arma). */
  dadoMinimo?: string
  /** Dano à parte, do mesmo tipo da arma quando `tipo` falta. */
  danoExtra?: { dados: string; tipo?: string; multiplica?: boolean }
  /** Troca o tipo do dano da arma. */
  tipo?: string
  /** Quanto cai o número que o d20 precisa tirar no crítico. */
  margem?: number
  multiplicador?: number
  /** No crítico, os dados de dano saem no máximo. */
  maximoNoCritico?: boolean
  /** Só metade do dano. */
  metade?: boolean
  /** Troca o atributo do teste. */
  atributo?: Atributo
  /** Troca a perícia do teste. */
  pericia?: string
}

/** Nome da habilidade sem o NEX da frente e sem o que vem entre parênteses. */
export const nomeDaHabilidade = (h: Pick<Habilidade, 'title'>) => nomeSimples(h.title).replace(/\s*[(:].*$/, '').trim()
export const achar = (agente: Agente, titulo: string) => agente.abilities.find((h) => nomeDaHabilidade(h) === titulo)
/** Poderes paranormais escolhidos de novo dão o benefício da Afinidade. */
export const vezes = (agente: Agente, titulo: string) => agente.abilities.filter((h) => nomeDaHabilidade(h) === titulo).length
export const ehHomebrew = (h: Habilidade) => h.catalogId.startsWith('hb-')

export type TipoArma = 'Corpo a Corpo' | 'Arremesso' | 'Disparo' | 'Arma de Fogo'
export interface ArmaDoAtaque {
  /** '' = não dá para saber. */
  tipo: TipoArma | ''
  proficiencia: string
  municao: string
  semArma: boolean
}

/** As Manoplas do Colosso valem como golpe sem arma, e também como arma. */
const COMO_SEM_ARMA = 'as02-manoplas-do-colosso'
const SEM_ARMA = /\b(desarmad\w*|socos?|chutes?|punhos?|cabecada|cotovelada|joelhada)\b/

/** A arma por trás do ataque: a do inventário ou, sem ela, a do catálogo com o mesmo nome; por fim, a perícia. */
export function armaDoAtaque(agente: Agente, ataque: Ataque): ArmaDoAtaque {
  const nome = semAcento(ataque.name).trim()
  const item = agente.inventory.items.find((i) => i.id === ataque.itemId)
  const w = item?.weapon
  if (w) return { tipo: w.weaponType as TipoArma, proficiencia: w.proficiency, municao: w.ammunition, semArma: item.catalogId === COMO_SEM_ARMA }
  const semArma = SEM_ARMA.test(nome)
  const c = semArma ? undefined : ITENS.find((i) => i.arma && semAcento(i.nome) === nome)?.arma
  if (c) return { tipo: c.tipoArma as TipoArma, proficiencia: c.proficiencia, municao: c.municao ?? '', semArma: false }
  const tipo = ataque.skill === 'luta' || semArma ? 'Corpo a Corpo' : ataque.skill === 'pontaria' && ataque.damageType === 'Balístico' ? 'Arma de Fogo' : ''
  return { tipo, proficiencia: '', municao: '', semArma }
}

export const ehFavorita = (agente: Agente, nome: string) =>
  !!agente.classChoices.favoriteWeapon && semAcento(agente.classChoices.favoriteWeapon).trim() === semAcento(nome).trim()

const primeiroDado = (expressao: string) => expressao.match(/(\d*)d(\d+)/i)
/** "2d10" → "d10"; '' = o dano não tem dado. */
export const dadoDaArma = (ataque: Pick<Ataque, 'damage'>) => (primeiroDado(ataque.damage) ? `d${primeiroDado(ataque.damage)![2]}` : '')

const PASSOS = [4, 6, 8, 10, 12]
/** Sobe o dado; depois do d12, soma 2 por passo. */
function subirDado(expressao: string, passos: number): string {
  const m = primeiroDado(expressao)
  const i = m ? PASSOS.indexOf(Number(m[2])) : -1
  if (!m || i < 0) return expressao
  const sobra = Math.max(0, i + passos - (PASSOS.length - 1))
  const novo = expressao.replace(m[0], `${m[1]}d${PASSOS[Math.min(i + passos, PASSOS.length - 1)]}`)
  return sobra ? `${novo}+${sobra * 2}` : novo
}

function mudarDano(expressao: string, e: Efeito): string {
  let r = expressao
  const minimo = e.dadoMinimo && primeiroDado(e.dadoMinimo)
  const atual = primeiroDado(r)
  if (minimo && (!atual || Number(atual[1] || 1) * Number(atual[2]) < Number(minimo[1] || 1) * Number(minimo[2]))) r = atual ? r.replace(atual[0], e.dadoMinimo!) : e.dadoMinimo!
  if (e.passos) r = subirDado(r, e.passos)
  if (e.dadosDaArma) r = r.replace(/(\d*)d(\d+)/i, (_, n, lados) => `${Number(n || 1) + e.dadosDaArma!}d${lados}`)
  return r
}

/** O ataque como ele fica com os efeitos. O dano fixo e a troca de atributo ou perícia ficam com quem rola. */
export function comEfeitos(ataque: Ataque, efeitos: Efeito[]): Ataque {
  return efeitos.reduce<Ataque>(
    (a, e, i) => ({
      ...a,
      attackBonus: a.attackBonus + (e.teste ?? 0),
      attackDice: a.attackDice + (e.dados ?? 0),
      damage: mudarDano(a.damage, e),
      damageType: e.tipo ?? a.damageType,
      damageTable: a.damageTable.map((d) => mudarDano(d, e)),
      critMargin: Math.max(2, a.critMargin - (e.margem ?? 0)),
      critMult: a.critMult + (e.multiplicador ?? 0),
      additionalDamage: e.danoExtra
        ? [...a.additionalDamage, { id: `efeito-${i}`, value: e.danoExtra.dados, damageType: e.danoExtra.tipo ?? a.damageType, multipliesOnCrit: !!e.danoExtra.multiplica }]
        : a.additionalDamage,
    }),
    ataque,
  )
}

export const somarDano = (efeitos: Efeito[]) => efeitos.reduce((t, e) => t + (e.dano ?? 0), 0)
