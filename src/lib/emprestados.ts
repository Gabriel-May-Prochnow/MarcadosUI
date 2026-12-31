// Habilidades, rituais e perícias emprestados por um tempo, e os rituais com um passo depois de conjurar (puro,
// testado): Truque de Mestre, Multifacetado, as Transmissões, Dead Man Switch, Canalizar o Medo, Transfusão Vital...
// Livro de Regras, p. 31, 34, 125, 130, 141 e 142; Sobrevivendo ao Horror, p. 16, 26, 29 e 56; Arquivos Secretos 5,
// p. 57 a 63. Quem muda a ficha é `rolagens.ts`; na do aliado, `SalaMestre.ajudar`.

import type { PoderCatalogo } from './catalogo'
import type { EfeitoDeCena } from './efeitosDeCena'
import type { Agente, Ritual } from './esquema'
import { ritualNoCatalogo } from './ritualNoCatalogo'
import { nomePericia, PERICIAS } from './regras'

/** Até quando o que veio de fora fica na ficha: 'once' = até ser usado uma vez. */
export type Ate = Exclude<Ritual['temporary'], ''>
export const NOMES_ATE: Record<Ate, string> = { scene: 'até o fim da cena', rest: 'até o próximo interlúdio', once: 'uma vez, sem pagar a forma básica' }

export interface Emprestimo {
  quais: 'poder' | 'ensinado' | 'trilha' | 'ritual' | 'pericia' | 'treino'
  ate: 'scene' | 'rest'
  /** Quem recebe é outra pessoa. */
  outro?: boolean
}

/** Reprogramação Mental dá um poder geral, de classe ou o primeiro de uma trilha. */
export const serveEmprestar = (quais: Emprestimo['quais'], p: PoderCatalogo) => quais !== 'ensinado' || p.tipo === 'geral' || p.tipo === 'classe' || (p.tipo === 'trilha' && p.nex === 10)

const NEX_DO_MULTIFACETADO = 65
export const trilhasParaImitar = (poderes: PoderCatalogo[]): string[] =>
  [...new Set(poderes.flatMap((p) => (p.tipo === 'trilha' && p.trilha && p.trilha !== 'Agente Secreto' && ['Combatente', 'Especialista'].includes(p.classe ?? '') ? [p.trilha] : [])))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
export const poderesDaTrilha = (poderes: PoderCatalogo[], trilha: string) => poderes.filter((p) => p.tipo === 'trilha' && p.trilha === trilha && (p.nex ?? 99) <= NEX_DO_MULTIFACETADO)

/** Tira da ficha o que era só por um tempo; devolve os nomes do que saiu. */
export function tirarEmprestados(agente: Pick<Agente, 'abilities' | 'rituals'>, ate: Ate): string[] {
  const nomes = [...agente.abilities.filter((h) => h.temporary === ate).map((h) => h.title), ...agente.rituals.list.filter((r) => r.temporary === ate).map((r) => r.name)]
  if (!nomes.length) return []
  agente.abilities = agente.abilities.filter((h) => h.temporary !== ate)
  agente.rituals.list = agente.rituals.list.filter((r) => r.temporary !== ate)
  return nomes
}
export const emprestadosDaCena = (agente: Pick<Agente, 'abilities' | 'rituals'>) => [...agente.abilities, ...agente.rituals.list].filter((x) => x.temporary === 'scene').length

// ---------- Perícias ----------

export const chaveDoTreino = (pericia: string, treino: number) => `treino:${pericia}:${treino}`
export const chaveDosValores = (pericia: string, dados: number, bonus: number) => `valores:${pericia}:${dados}:${bonus}`
export const chaveDaCanalizacao = (pe: number) => `canaliza:${pe}`

const sinal = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
const NOME_TREINO: Record<string, string> = { 5: 'treinado', 10: 'veterano', 15: 'expert' }

/** O efeito escrito na chave; null = não é daqui, ou a chave não faz sentido. */
export function efeitoEmprestado(chave: string): EfeitoDeCena | null {
  const [tipo, a = '', b = '', c = ''] = chave.split(':')
  if (tipo === 'canaliza' && /^\d{1,2}$/.test(a)) return { nome: 'Canalizar o Medo', resumo: `−${a} no máximo de PE ou PD, até usarem o ritual que você deu: tire daqui`, numeros: () => ({ pe: -Number(a) }), dia: true }
  if (!PERICIAS.some((p) => p.chave === a)) return null
  if (tipo === 'treino' && NOME_TREINO[b]) return { nome: 'Dead Man Switch', resumo: `${nomePericia(a)} como ${NOME_TREINO[b]}, até quem deu se recuperar`, numeros: (_, agente) => ({ pericias: { [a]: Math.max(0, Number(b) - (agente.skills[a]?.training ?? 0)) } }) }
  if (tipo === 'valores' && /^-?\d{1,2}$/.test(b) && /^-?\d{1,3}$/.test(c)) return { nome: 'Transmissão de Perícia', resumo: `${nomePericia(a)} de outra pessoa: ${[Number(b) && `${sinal(Number(b))}d20`, Number(c) && sinal(Number(c))].filter(Boolean).join(' e ') || 'igual à sua'}`, numeros: () => ({ dadosDe: { [a]: Number(b) }, pericias: { [a]: Number(c) } }) }
  return null
}

// ---------- Condições que saem ----------

/** De medo e mentais, como na colinha. */
export const DA_MENTE = ['abalado', 'apavorado', 'alquebrado', 'atordoado', 'confuso', 'esmorecido', 'fascinado', 'frustrado', 'pasmo']
/** As que o Milagre Ionizante cura; doença e veneno também saem de `hazards`. */
export const DO_MILAGRE = ['abalado', 'apavorado', 'alquebrado', 'atordoado', 'cego', 'confuso', 'debilitado', 'doente', 'enjoado', 'envenenado', 'esmorecido', 'exausto', 'fascinado', 'fatigado', 'fraco', 'frustrado', 'lento', 'ofuscado', 'paralisado', 'pasmo', 'surdo']

// ---------- Depois de conjurar ----------

export type Passo = 'transfusao' | 'dissipar' | 'canalizar' | 'teletransporte' | 'milagre'
const PASSOS: Record<string, Passo> = { 'transfusao-vital': 'transfusao', 'dissipar-ritual': 'dissipar', 'canalizar-o-medo': 'canalizar', teletransporte: 'teletransporte', 'milagre-ionizante': 'milagre' }
export const passoDoRitual = (r: Pick<Ritual, 'name' | 'catalogId'>): Passo | null => PASSOS[ritualNoCatalogo(r)?.id ?? ''] ?? null

/** Vida que cada forma da Transfusão Vital passa: normal, discente e verdadeira. */
export const LIMITES_DA_TRANSFUSAO = [30, 50, 100]
/** Nunca abaixo de 1. */
export const maximoDaTransfusao = (agente: Pick<Agente, 'resources'>) => Math.max(0, Math.min(LIMITES_DA_TRANSFUSAO[2], agente.resources.pv.current - 1))
/** Os que cabem em Canalizar o Medo: do catálogo, até o 3º círculo. */
export const rituaisParaDar = (agente: Pick<Agente, 'rituals'>) => agente.rituals.list.filter((r) => r.circle <= 3 && !r.temporary && passoDoRitual(r) !== 'canalizar')
export const DESTINOS = [
  { rotulo: 'Visito sempre', dt: 25 },
  { rotulo: 'Já estive lá', dt: 30 },
  { rotulo: 'Só me contaram', dt: 35 },
]
/** O começo do rótulo da rolagem: é por ele que a mesa sabe que alguém está dissipando. */
export const ROTULO_DISSIPAR = 'Dissipar Ritual: '
