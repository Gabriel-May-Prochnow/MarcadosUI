// Quanto custa usar um ritual ou uma habilidade e o que sobra depois (puro, testado).
// Quem gasta de verdade é `rolagens.ts`, com a ficha aberta.

import { semAcento } from './agentes'
import type { Agente, Habilidade, Ritual } from './esquema'
import { PODERES } from './catalogo'
import { CUSTO_CIRCULO } from './regras'

export type FormaRitual = 'normal' | 'discente' | 'verdadeiro'
export const FORMAS_RITUAL: FormaRitual[] = ['normal', 'discente', 'verdadeiro']

/** As formas que o ritual tem: a normal e as que somam custo ou têm dados. */
export function formasDoRitual(r: Ritual): FormaRitual[] {
  return FORMAS_RITUAL.filter((f) => f === 'normal' || r.extraCost[f] > 0 || r.forms[f].trim())
}

export function custoDoRitual(r: Ritual, forma: FormaRitual = 'normal'): number {
  return (r.cost ?? CUSTO_CIRCULO[r.circle] ?? 0) + (forma === 'normal' ? 0 : r.extraCost[forma])
}

const emNumero = (custo: string | undefined) => Number(custo?.match(/\d+/)?.[0] ?? 0)
/** "NEX 40% - Técnica Secreta" → "tecnica secreta". */
const nomeSimples = (titulo: string) => semAcento(titulo).replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/, '').trim()

let porId: Map<string, number> | undefined
/** Só nomes que custam o mesmo em todos os livros. */
let porNome: Map<string, number> | undefined

function doCatalogo(h: Habilidade): number {
  if (!porId || !porNome) {
    porId = new Map(PODERES.map((p) => [p.id, emNumero(p.custo)]))
    porNome = new Map()
    for (const p of PODERES) {
      const nome = nomeSimples(p.nome)
      const custo = emNumero(p.custo)
      porNome.set(nome, porNome.has(nome) && porNome.get(nome) !== custo ? 0 : custo)
    }
  }
  return (h.catalogId ? porId.get(h.catalogId) : porNome.get(nomeSimples(h.title))) ?? 0
}

/** O primeiro gasto que a descrição cita: "gastar 2 PE", "gastar uma reação e 2 PE", "usar uma ação padrão e 2 PE". */
export function custoNoTexto(texto: string): number {
  const m = texto.match(/(?:\b(?:gast|pag)\p{L}*[^.;:\n]{0,60}?|\bus\p{L}* uma (?:ação|reação)[^.;:\n]{0,30}? e )\+?(\d{1,2})\s*PE(?![\p{L}\d])/iu)
  return m ? Number(m[1]) : 0
}

/** O custo quando ninguém o escreveu na ficha: do catálogo ou, sem ele, da descrição. 0 = não achou. */
export function custoSugerido(h: Habilidade): number {
  return doCatalogo(h) || custoNoTexto(h.description)
}

export function custoDaHabilidade(h: Habilidade): number {
  return h.cost ?? custoSugerido(h)
}

/** De onde sai o gasto: PE ou, jogando sem Sanidade, PD (Determinação). */
export function recursoDoGasto(agente: Agente): { chave: 'pe' | 'pd'; sigla: 'PE' | 'PD' } {
  return agente.optionalRules.determination ? { chave: 'pd', sigla: 'PD' } : { chave: 'pe', sigla: 'PE' }
}

/** Tira o custo do que há. Sem o bastante, `falta` diz quanto e o gasto vai só até zero. */
export function contaDoGasto(atual: number, custo: number): { gasto: number; resta: number; falta: number } {
  const ha = Math.max(0, atual)
  const gasto = Math.min(ha, custo)
  return { gasto, resta: ha - gasto, falta: custo - gasto }
}

/** O preço de conjurar, além do PE (Livro de Regras, p. 121). */
export interface CustoDoParanormal {
  /** DT do teste de Ocultismo, ou null nos rituais de Medo, que não têm teste: a perda é certa. */
  dt: number | null
  passou: boolean
  sanidade: number
  /** Pontos que saem do máximo de Sanidade. */
  permanente: number
}

export function dtParaConjurar(r: Ritual, custo: number): number | null {
  return semAcento(r.element).trim() === 'medo' ? null : 20 + custo
}

/** `total`: resultado do teste de Ocultismo; não conta nos rituais de Medo. */
export function custoDoParanormal(r: Ritual, forma: FormaRitual, custo: number, total: number): CustoDoParanormal {
  const dt = dtParaConjurar(r, custo)
  if (dt === null) return { dt, passou: false, sanidade: custo, permanente: FORMAS_RITUAL.indexOf(forma) + 1 }
  const passou = total >= dt
  return { dt, passou, sanidade: passou ? 0 : custo, permanente: total <= dt - 5 ? 1 : 0 }
}
