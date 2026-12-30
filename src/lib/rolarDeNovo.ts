// Habilidades usadas depois de ver o resultado: rolar o teste, ou um dado dele, de novo (puro, testado).
// O botão fica no aviso da rolagem; quem gasta e rola é `rolagens.ts`.
// Livro de Regras, p. 114 e 115; Sobrevivendo ao Horror, p. 10 a 36 e 47.

import { rolarDado, type Aleatorio, type Dado, type ResultadoTeste } from './dados'
import { deNovoDoDrone } from './drones'
import { achar, vezes } from './efeitoRolagem'
import type { Agente, Habilidade } from './esquema'
import { custoDaHabilidade } from './gasto'

export interface DeNovo {
  /** Nome da habilidade, como está na ficha. */
  nome: string
  custo: number
  /** O botão, sem o custo. */
  rotulo: string
  /** Rola com outra perícia. */
  pericia?: string
  /** Fica com o melhor dos dois resultados; sem isto, vale o segundo. */
  melhor?: boolean
  /** Só o pior d20 é rolado de novo. */
  umDado?: boolean
}

interface Contexto {
  agente: Agente
  pericia: string
  r: ResultadoTeste
}

interface Definicao {
  vale: (c: Contexto) => boolean
  custo: number
  faz: (c: Contexto) => Partial<DeNovo>
}

const RESISTENCIAS = ['fortitude', 'reflexos', 'vontade']
const em = (...pericias: string[]) => (c: Contexto) => pericias.includes(c.pericia)
const teste = (c: Contexto) => c.pericia !== 'luta' && c.pericia !== 'pontaria'
const d20 = (r: ResultadoTeste) => r.dados.filter((d) => d.lados === 20)

export const TABELA: Record<string, Definicao> = {
  'o sorriso': { custo: 2, vale: em('diplomacia', 'enganacao'), faz: () => ({}) },
  'poder da fe': { custo: 2, vale: em(...RESISTENCIAS), faz: () => ({ pericia: 'religiao', rotulo: 'com Religião' }) },
  'mapa celeste': { custo: 2, vale: em('sobrevivencia'), faz: () => ({ melhor: true }) },
  'solucoes improvisadas': { custo: 2, vale: teste, faz: () => ({ umDado: true, melhor: true, rotulo: 'um dado de novo' }) },
  'apatia herege': { custo: 2, vale: em('vontade'), faz: ({ agente }) => ({ melhor: vezes(agente, 'apatia herege') > 1 }) },
  'resposta rapida': { custo: 2, vale: em('percepcao'), faz: () => ({ pericia: 'reflexos', rotulo: 'com Reflexos' }) },
  terapia: { custo: 2, vale: em(...RESISTENCIAS), faz: () => ({ pericia: 'profissao', rotulo: 'com Profissão' }) },
  'percepcao paranormal': { custo: 0, vale: (c) => em('investigacao', 'percepcao')(c) && d20(c.r).some((d) => d.valor < 10), faz: () => ({ umDado: true, rotulo: 'um dado de novo' }) },
  // Só com Afinidade vale em d20; os outros dados estão em `umParaRolar`.
  afortunado: { custo: 0, vale: ({ agente, r }) => vezes(agente, 'afortunado') > 1 && d20(r).some((d) => d.valor === 1), faz: () => ({ umDado: true, rotulo: 'o 1 de novo' }) },
}

const nome = (h: Habilidade) => h.title.replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/i, '').replace(/\s*[(:].*$/, '').trim()

/** O que dá para usar depois deste teste. */
export function opcoesDeNovo(agente: Agente, pericia: string, r: ResultadoTeste): DeNovo[] {
  return [...deNovoDoDrone(agente, pericia), ...Object.entries(TABELA).flatMap(([titulo, d]) => {
    const h = achar(agente, titulo)
    if (!h || !d.vale({ agente, pericia, r })) return []
    return [{ nome: nome(h), custo: d.custo && (h.cost ?? (custoDaHabilidade(h) || d.custo)), rotulo: 'rolar de novo', ...d.faz({ agente, pericia, r }) }]
  })]
}

export const rolaDeNovo = (titulo: string) => titulo in TABELA && titulo !== 'afortunado' && titulo !== 'percepcao paranormal'

/** Troca o pior d20 por um novo e refaz a conta. Num só dado sem `melhor`, vale o que sair. */
export function trocarPior(r: ResultadoTeste, desvantagem: boolean, melhor = false, aleatorio?: Aleatorio): ResultadoTeste & { saiu: number } {
  const doTeste = d20(r)
  const i = doTeste.reduce((pior, d, k) => (d.valor < doTeste[pior].valor ? k : pior), 0)
  const saiu = rolarDado(20, aleatorio)
  const valores = doTeste.map((d, k) => (k !== i ? d.valor : melhor ? Math.max(saiu, d.valor) : saiu))
  const natural = desvantagem ? Math.min(...valores) : Math.max(...valores)
  const indice = valores.indexOf(natural)
  const dados: Dado[] = [...valores.map((valor, k) => ({ valor, lados: 20, mantido: k === indice })), ...r.dados.filter((d) => d.lados !== 20)]
  return { ...r, dados, natural, total: r.total - r.natural + natural, saiu }
}

/** Afortunado: um 1 que saiu em dado que não é d20, uma vez por rolagem. O número é dos lados do dado. */
export function umParaRolar(agente: Agente, dados: Pick<Dado, 'valor' | 'lados'>[]): number | null {
  if (!achar(agente, 'afortunado')) return null
  const uns = dados.filter((d) => d.valor === 1 && d.lados !== 20).map((d) => d.lados)
  return uns.length ? Math.max(...uns) : null
}
