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

export const chaveDoCorpo = (FOR: number, AGI: number, VIG: number) => `corpo:${FOR}:${AGI}:${VIG}`

/** Vampirismo: o que cada forma dá, por vaso sanguíneo. */
export const VASOS = {
  paladar: ['3d8+3', '6d8+6', '9d8+9'],
  olfato: [5, 10, 0],
  tato: [{ grau: 5, senao: 2 }, { grau: 10, senao: 4 }, { grau: 10, senao: 6 }],
  visao: [2, 5, 10],
} as const
/** "vamp:visao::1", "vamp:tato:luta:0": o vaso, a perícia e a forma. */
export const chaveDoVaso = (vaso: 'olfato' | 'tato' | 'visao', forma: number, pericia = '') => `vamp:${vaso}:${pericia}:${forma}`
function efeitoDosVasos(vaso: string, pericia: string, f: number): EfeitoDeCena | null {
  if (![0, 1, 2].includes(f)) return null
  if (vaso === 'visao') return { nome: 'Vasos da Visão', resumo: `+${VASOS.visao[f]} em testes de ataque, por um dia`, ataque: () => ({ teste: VASOS.visao[f] }), dia: true }
  if (vaso === 'olfato') return f === 2 ? { nome: 'Vasos do Olfato', resumo: 'Rastreia o ser sem teste, por um dia', dia: true } : { nome: 'Vasos do Olfato', resumo: `+${VASOS.olfato[f]} em Sobrevivência, só para rastrear esse ser, por um dia`, numeros: () => ({ pericias: { sobrevivencia: VASOS.olfato[f] } }), dia: true }
  if (vaso !== 'tato' || !PERICIAS.some((p) => p.chave === pericia)) return null
  const { grau, senao } = VASOS.tato[f]
  return { nome: 'Vasos do Tato', resumo: `${nomePericia(pericia)} como ${NOME_TREINO[grau]} ou, se você já era, +${senao}, por um dia`, numeros: (_, agente) => {
    const tem = agente.skills[pericia]?.training ?? 0
    return { pericias: { [pericia]: tem >= grau ? senao : grau - tem } }
  }, dia: true }
}

/** O efeito escrito na chave; null = não é daqui, ou a chave não faz sentido. */
export function efeitoEmprestado(chave: string): EfeitoDeCena | null {
  const [tipo, a = '', b = '', c = ''] = chave.split(':')
  if (tipo === 'canaliza' && /^\d{1,2}$/.test(a)) return { nome: 'Canalizar o Medo', resumo: `−${a} no máximo de PE ou PD, até usarem o ritual que você deu: tire daqui`, numeros: () => ({ pe: -Number(a) }), dia: true }
  if (tipo === 'corpo') {
    const corpo = [a, b, c]
    if (!corpo.every((x) => /^\d$/.test(x))) return null
    const [FOR, AGI, VIG] = corpo.map(Number)
    return { nome: 'Outro corpo', resumo: `Força ${FOR}, Agilidade ${AGI} e Vigor ${VIG}, até voltar: tire daqui`, numeros: (_, { attributes: seus }) => ({ atributosMais: { FOR: FOR - seus.FOR, AGI: AGI - seus.AGI, VIG: VIG - seus.VIG } }), dia: true }
  }
  if (tipo === 'vamp') return efeitoDosVasos(a, b, Number(c))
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

export type Passo = 'transfusao' | 'dissipar' | 'canalizar' | 'teletransporte' | 'milagre' | 'vampirismo' | 'corpo' | 'backup'
const PASSOS: Record<string, Passo> = { 'transfusao-vital': 'transfusao', 'dissipar-ritual': 'dissipar', 'canalizar-o-medo': 'canalizar', teletransporte: 'teletransporte', 'milagre-ionizante': 'milagre', 'as07-vampirismo': 'vampirismo', 'as01-passagem-de-conhecimento': 'corpo', 'as04-backup': 'backup' }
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
