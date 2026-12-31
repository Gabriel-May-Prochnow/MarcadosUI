// Perseguição (Sobrevivendo ao Horror, p. 90 e 91): um teste estendido por personagem, com ações que mudam os
// dados e eventos no caminho. Todos escolhem, e a rodada se resolve de uma vez. Puro, testado no Vitest.

import { PODERES_DE_CENA, type UsosDaCena } from './poderesDeCena'

export const DTS_PERSEGUICAO = [
  { nome: 'Pessoas comuns', dt: 15 },
  { nome: 'Pessoas velozes, animais e criaturas comuns', dt: 20 },
  { nome: 'Animais e criaturas velozes', dt: 25 },
] as const
/** Sucessos para vencer e falhas para perder. */
export const DURACOES = [
  { nome: 'Curta', meta: 2, limite: 2 },
  { nome: 'Comum', meta: 3, limite: 3 },
  { nome: 'Longa', meta: 5, limite: 3 },
  { nome: 'Muito longa', meta: 7, limite: 3 },
] as const
/** A pé, em veículo ou montado. Esta perícia pode repetir; as outras, uma vez cada. */
export const MEIOS = [
  { pericia: 'atletismo', nome: 'A pé' },
  { pericia: 'pilotagem', nome: 'Em veículos' },
  { pericia: 'adestramento', nome: 'Montados' },
] as const

export const ACOES_CORRIDA = [
  { chave: 'correr', nome: 'Correr', explica: 'O teste da rodada, sem truques.' },
  { chave: 'cortar', nome: 'Cortar caminho', explica: '−2d20. Se passar, conta 2 sucessos.' },
  { chave: 'esforco', nome: 'Esforço extra', explica: '+1d20, mas perde 1d4 de Vida por vez que já usou, contando esta.' },
  { chave: 'obstaculo', nome: 'Criar obstáculo', explica: '−1d20 e um teste de Força, DT 15. Se passar, a DT de todos cai 5 nesta rodada.', presa: true },
  { chave: 'despistar', nome: 'Despistar', explica: 'Furtividade no lugar do teste: 2 sucessos se passar, 2 falhas se não.', presa: true },
  { chave: 'sacrificio', nome: 'Sacrifício', explica: 'Falha de propósito para dar +1d20 a cada um dos outros.' },
  { chave: 'atrapalhar', nome: 'Atrapalhar', explica: '−1d20 e Luta contra outra presa com os mesmos sucessos: se vencer, ela fica com −2d20.', presa: true },
] as const satisfies readonly { chave: string; nome: string; explica: string; presa?: boolean }[]
export type AcaoCorrida = (typeof ACOES_CORRIDA)[number]['chave']
export const TIPOS_CORRIDA = ACOES_CORRIDA.map((a) => a.chave) as unknown as [AcaoCorrida, ...AcaoCorrida[]]
export const nomeDaCorrida = (c: AcaoCorrida) => ACOES_CORRIDA.find((a) => a.chave === c)!.nome

export interface EventoCorrida {
  /** Atalho: quem quiser tenta, e quem passa ganha dados. Obstáculo: todos tentam, e quem falha perde. */
  atalho: boolean
  nome: string
  /** Perícia ou `FOR`. */
  teste: string
  dt: number
}

/** O que surge no caminho com este d20. */
export function eventoDoD20(d: number): EventoCorrida | null {
  const e = (atalho: boolean, nome: string, teste: string, dt: number) => ({ atalho, nome, teste, dt })
  if (d <= 8) return null
  if (d <= 10) return e(false, 'Entulho no caminho', 'FOR', 15)
  if (d <= 12) return e(false, 'Chão escorregadio', 'acrobacia', 20)
  if (d <= 14) return e(false, 'Algo rola na direção de vocês', 'reflexos', 20)
  if (d === 15) return e(false, 'Multidão na frente', 'intimidacao', 20)
  if (d <= 17) return e(true, 'Passagem com algo pesado na frente', 'FOR', 15)
  if (d === 18) return e(true, 'Um labirinto de ruas', 'percepcao', 20)
  if (d === 19) return e(true, 'Uma porta trancada', 'crime', 25)
  return e(true, 'Uma trilha escondida no mato', 'sobrevivencia', 20)
}

export interface EscolhaCorrida {
  acao: AcaoCorrida
  pericia: string
  /** Em `atrapalhar`, quem. */
  alvo: string | null
  /** Tenta o atalho da rodada. */
  atalho: boolean
  /** Junta a habilidade que vale nesta ação (`poderJunto`). */
  poder?: boolean
}

/** Habilidades que mudam a perseguição ou a furtividade: o mestre recebe da ficha as que a pessoa tem. */
export const JEITOS = ['fuga obstinada', 'espreitar da besta', 'muito sorrateiro', 'atacar das sombras', ...PODERES_DE_CENA]

export interface Corredor {
  ficha: string
  nome: string
  /** Falhas a mais que aguenta como presa (Fuga Obstinada). */
  folego?: number
  /** Como caçador, usa Furtividade à vontade (Espreitar da Besta). */
  espreita?: boolean
  sucessos: number
  falhas: number
  /** Quantas vezes já usou o esforço extra. */
  esforcos: number
  escolha: EscolhaCorrida | null
  fim: 'venceu' | 'perdeu' | null
}

export interface FeitoCorrida {
  id: string
  rodada: number
  ficha: string
  nome: string
  acao: AcaoCorrida
  pericia: string
  total: number | null
  passou: boolean
  /** O que mais aconteceu: evento, Vida perdida. */
  nota: string
}

export interface Perseguicao extends UsosDaCena {
  tipo: 'perseguicao'
  id: string
  nome: string
  /** Os personagens fogem; se não, perseguem. */
  presa: boolean
  dt: number
  meta: number
  limite: number
  pericia: string
  rodada: number
  evento: EventoCorrida | null
  /** Perícias que já valeram uma vez no lugar da principal. */
  usadas: string[]
  quem: Corredor[]
  feitos: FeitoCorrida[]
}

export function novaPerseguicao(d: Pick<Perseguicao, 'id' | 'nome' | 'presa' | 'dt' | 'meta' | 'limite' | 'pericia'> & { quem: { ficha: string; nome: string; jeitos?: string[] }[] }): Perseguicao {
  return { ...d, tipo: 'perseguicao', rodada: 1, evento: null, usadas: [], quem: d.quem.map(({ jeitos = [], ...q }) => ({ ...q, folego: d.presa && jeitos.includes('fuga obstinada') ? 1 : 0, espreita: !d.presa && jeitos.includes('espreitar da besta'), sucessos: 0, falhas: 0, esforcos: 0, escolha: null, fim: null })), feitos: [] }
}

export const correndo = (p: Pick<Perseguicao, 'quem'>) => p.quem.filter((q) => !q.fim)

/** As ações que esta pessoa pode escolher agora. */
export function acoesDaCorrida(p: Perseguicao, ficha: string): AcaoCorrida[] {
  const eu = p.quem.find((q) => q.ficha === ficha)
  if (!eu || eu.fim) return []
  const outros = correndo(p).filter((q) => q.ficha !== ficha)
  return ACOES_CORRIDA.filter((a) => p.presa || !('presa' in a))
    .map((a) => a.chave)
    .filter((c) => (c === 'obstaculo' ? !outros.some((q) => q.escolha?.acao === 'obstaculo') : c === 'despistar' ? eu.sucessos > 0 : c === 'sacrificio' ? outros.length > 0 : c === 'atrapalhar' ? outros.some((q) => q.sucessos === eu.sucessos) : true))
}

/** Perícias que ainda servem no lugar da principal: nem usadas, nem escolhidas por outro nesta rodada. */
export const periciaServe = (p: Perseguicao, pericia: string, ficha: string) => pericia === p.pericia || (pericia === 'furtividade' && p.pericia === 'atletismo' && !!p.quem.find((q) => q.ficha === ficha)?.espreita) || (!p.usadas.includes(pericia) && !p.quem.some((q) => q.ficha !== ficha && q.escolha?.pericia === pericia))

export function escolherCorrida(p: Perseguicao, ficha: string, e: EscolhaCorrida): boolean {
  const eu = p.quem.find((q) => q.ficha === ficha)
  if (!eu || !acoesDaCorrida(p, ficha).includes(e.acao)) return false
  const pericia = e.acao === 'despistar' ? 'furtividade' : e.acao === 'sacrificio' ? p.pericia : e.pericia
  if (e.acao !== 'despistar' && !periciaServe(p, pericia, ficha)) return false
  if (e.acao === 'atrapalhar' && !correndo(p).some((q) => q.ficha === e.alvo && q.ficha !== ficha && q.sucessos === eu.sucessos)) return false
  eu.escolha = { acao: e.acao, pericia, alvo: e.acao === 'atrapalhar' ? e.alvo : null, atalho: e.atalho && !!p.evento?.atalho, ...(e.poder && { poder: true }) }
  return true
}

/** O que a primeira parte da rodada decidiu, antes dos testes principais. */
export interface AntesDaCorrida {
  /** Quem fez o teste do evento, e se passou. */
  evento: Record<string, boolean>
  obstaculo: boolean
  /** Fichas que alguém conseguiu atrapalhar. */
  atrapalhadas: string[]
}

const DADOS_DA_ACAO: Partial<Record<AcaoCorrida, number>> = { cortar: -2, esforco: 1, obstaculo: -1, atrapalhar: -1 }
const escolhaDe = (p: Perseguicao, q: Corredor): EscolhaCorrida => q.escolha ?? { acao: 'correr', pericia: p.pericia, alvo: null, atalho: false }

/** Dados a mais ou a menos no teste principal desta pessoa. */
export function dadosDaCorrida(p: Perseguicao, ficha: string, antes: AntesDaCorrida): number {
  const eu = p.quem.find((q) => q.ficha === ficha)!
  const passou = antes.evento[ficha]
  const doEvento = passou === undefined ? 0 : passou ? (p.evento?.atalho ? 2 : 0) : -2
  const sacrificios = correndo(p).filter((q) => q.ficha !== ficha && q.escolha?.acao === 'sacrificio').reduce((s, q) => s + (q.escolha!.poder ? 2 : 1), 0)
  const contra = antes.atrapalhadas.filter((f) => f === ficha).length * -2
  return (DADOS_DA_ACAO[escolhaDe(p, eu).acao] ?? 0) + doEvento + sacrificios + contra
}

export const dtDaRodada = (p: Perseguicao, obstaculo: boolean) => p.dt - (obstaculo ? 5 : 0)

/** Quantos d4 de Vida o esforço extra custa agora. */
export const dadosDoEsforco = (q: Pick<Corredor, 'esforcos'>) => q.esforcos + 1

/** Todos rolaram: conta, vê quem acabou e abre a rodada seguinte. */
export function fecharCorrida(p: Perseguicao, resultados: Record<string, { id: string; total: number | null; passou: boolean; nota: string }>) {
  for (const q of correndo(p)) {
    const r = resultados[q.ficha]
    if (!r) continue
    const { acao, pericia } = escolhaDe(p, q)
    const vale = acao === 'despistar' || (acao === 'cortar' && r.passou) ? 2 : 1
    if (r.passou) q.sucessos += vale
    else q.falhas += acao === 'despistar' ? 2 : 1
    if (acao === 'esforco') q.esforcos++
    if (pericia !== p.pericia && !(q.espreita && pericia === 'furtividade') && !p.usadas.includes(pericia) && acao !== 'despistar') p.usadas.push(pericia)
    q.fim = q.sucessos >= p.meta ? 'venceu' : q.falhas >= p.limite + (q.folego ?? 0) ? 'perdeu' : null
    p.feitos.push({ ...r, rodada: p.rodada, ficha: q.ficha, nome: q.nome, acao, pericia })
  }
  for (const q of p.quem) q.escolha = null
  p.evento = null
  p.rodada++
}

export const acabouACorrida = (p: Perseguicao) => !correndo(p).length
export const fimDaCorrida = (p: Pick<Perseguicao, 'presa'>, q: Pick<Corredor, 'fim'>) => (q.fim === 'venceu' ? (p.presa ? 'escapou' : 'alcançou') : q.fim === 'perdeu' ? (p.presa ? 'foi pego' : 'perdeu a presa') : '')
