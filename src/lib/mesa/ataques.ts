// Os ataques dos tokens do mestre: vários de uma vez, crítico, tipo do dano e os inimigos iguais juntos. Puro,
// testado no Vitest.

import type { AmeacaCatalogo } from '../catalogo/tipos'
import { aleatorioPadrao, expressaoValida, rolarExpressao, rolarTeste, type Aleatorio, type Dado, type ParteDano } from '../dados'
import type { Agente } from '../esquema'
import { TIPOS_DANO } from '../regras'
import type { Acao, Cena, Token } from './cena'
import { deJogador, surpreso } from './iniciativa'

export const LIMITE_VEZES = 10

/** Quantos ataques a ação faz: o número escrito nela ou, nas de antes, o "×2" do nome. */
export function vezesDaAcao(acao: Pick<Acao, 'nome' | 'vezes'>): number {
  return Math.max(1, Math.min(LIMITE_VEZES, acao.vezes ?? Number(/×(\d+)$/.exec(acao.nome)?.[1] ?? 1)))
}

/** O nome com o "×2", quando ele já não está escrito. */
export function nomeComVezes(acao: Pick<Acao, 'nome' | 'vezes'>, vazio = 'Ataque'): string {
  const vezes = vezesDaAcao(acao)
  const nome = acao.nome || vazio
  return vezes > 1 && !/×\d+$/.test(nome) ? `${nome} ×${vezes}` : nome
}

/** Token posto no mapa antes de a ação guardar crítico e tipo do dano: busca no catálogo, se o ataque ainda é o do livro. */
export function acaoCompleta(acao: Acao, ameaca: AmeacaCatalogo | undefined, daAmeaca: (a: AmeacaCatalogo) => Acao[]): Acao {
  if (!ameaca || acao.vezes !== undefined || acao.tipoDano !== undefined) return acao
  const igual = daAmeaca(ameaca).find((x) => x.nome === acao.nome && x.dano === acao.dano)
  return igual ? { ...acao, vezes: igual.vezes, margem: igual.margem, multiplicador: igual.multiplicador, tipoDano: igual.tipoDano } : acao
}

/** "4d4+20+4d10" com "perfuração + Sangue": cada grupo de dados com o seu tipo; os que sobram ficam com o último. */
export function partesDaAcao(dano: string, tipoDano = ''): { expressao: string; tipo: string }[] {
  const tipos = tipoDano.split('+').map((t) => t.trim())
  const grupos = dano.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) ?? []
  const partes: string[] = []
  for (const g of grupos) {
    // Com um tipo só não há o que separar; número solto fica com os dados que vieram antes.
    if (partes.length && (tipos.length === 1 || !/d/i.test(g))) partes[partes.length - 1] += g
    else partes.push(g)
  }
  return partes.map((expressao, i) => ({ expressao, tipo: tipos[Math.min(i, tipos.length - 1)] }))
}

export interface GolpeRolado {
  /** Total do teste; null = a ação só tem dano. */
  ataque: number | null
  critico: boolean
  /** Null = sem dano para rolar. */
  dano: number | null
  partes: ParteDano[]
  dados: Dado[]
}

/** Um ataque: teste e dano. No crítico multiplica os dados do dano, nunca o bônus. */
export function rolarGolpe(acao: Acao, aleatorio: Aleatorio = aleatorioPadrao): GolpeRolado {
  const teste = acao.teste && rolarTeste(acao.teste.dados, acao.teste.bonus, aleatorio)
  const critico = !!teste && teste.natural >= (acao.margem ?? 20)
  const golpe: GolpeRolado = { ataque: teste ? teste.total : null, critico, dano: null, partes: [], dados: [...(teste?.dados ?? [])] }
  if (!expressaoValida(acao.dano)) return golpe
  const rolados = partesDaAcao(acao.dano, acao.tipoDano).map(({ expressao, tipo }) => ({ tipo, ...rolarExpressao(expressao, { multiplicador: critico ? (acao.multiplicador ?? 2) : 1, aleatorio }) }))
  golpe.dano = rolados.reduce((s, r) => s + r.total, 0)
  golpe.dados.push(...rolados.flatMap((r) => r.dados))
  if (rolados.some((r) => r.tipo)) golpe.partes = rolados.map((r) => ({ valor: r.total, tipo: r.tipo }))
  return golpe
}

/** Inimigo com 0 PV: não age. Personagem de jogador continua na ordem, porque pode estar morrendo. */
export const foraDeCombate = (t: Pick<Token, 'pv' | 'fichaId' | 'dono'>): boolean => !deJogador(t) && !!t.pv && t.pv.atual <= 0

const semNumero = (nome: string) => nome.replace(/ \d{1,3}$/, '')

/**
 * Os inimigos iguais que agem juntos: quem é a vez e os que vêm logo depois na ordem, sem ninguém diferente no
 * meio. Quem caiu ou está surpreendido não conta.
 */
export function grupoDaVez(cena: Cena, id: string): Token[] {
  const ini = cena.iniciativa
  const primeiro = cena.tokens.find((t) => t.id === id)
  if (!primeiro) return []
  if (!ini || deJogador(primeiro) || !primeiro.nome) return [primeiro]
  const grupo = [primeiro]
  for (const { id: outro } of ini.ordem.slice(ini.ordem.findIndex((o) => o.id === id) + 1)) {
    const t = cena.tokens.find((t) => t.id === outro)
    if (!t || foraDeCombate(t) || surpreso(ini, t.id)) continue
    const igual = !deJogador(t) && t.oculto === primeiro.oculto && t.ameaca === primeiro.ameaca && t.criatura?.modelo === primeiro.criatura?.modelo && semNumero(t.nome) === semNumero(primeiro.nome)
    if (!igual) break
    grupo.push(t)
  }
  return grupo
}

/** O que a ficha desconta do dano, na forma do catálogo ("Corte 5"): o que veio do C.R.I.S. e o que está escrito em Resistências. */
export function defesasDaFicha(agente: Pick<Agente, 'extras' | 'resistances'>): { resistencias: string[]; vulnerabilidades: string[]; imunidades: string[] } {
  const { resistencias, vulnerabilidades, imunidades } = agente.extras
  const lista = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : [])
  const deFora = resistencias && typeof resistencias === 'object' ? Object.entries(resistencias).flatMap(([tipo, v]) => (Number(v) > 0 ? [`${tipo} ${Math.trunc(Number(v))}`] : [])) : []
  const simples = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const texto = simples(agente.resistances)
  const doTexto = [...TIPOS_DANO.map((t) => [t, simples(t)]), ['Dano', '(?:dano|rd)']].flatMap(([tipo, busca]) => {
    const m = new RegExp(`\\b${busca}\\s*:?\\s*(\\d{1,3})\\b`).exec(texto)
    return m ? [`${tipo} ${Number(m[1])}`] : []
  })
  return { resistencias: [...deFora, ...doTexto], vulnerabilidades: lista(vulnerabilidades), imunidades: lista(imunidades) }
}
