// Quanto custa usar um ritual ou uma habilidade e o que sobra depois (puro, testado).
// Quem gasta de verdade é `rolagens.ts`, com a ficha aberta.

import { semAcento } from './agentes'
import type { Agente, Habilidade, Item, Modificacao, Ritual } from './esquema'
import { ITENS, MODIFICACOES, PODERES, type ModificacaoCatalogo } from './catalogo'
import { CUSTO_CIRCULO } from './regras'

export type FormaRitual = 'normal' | 'discente' | 'verdadeiro'
export const FORMAS_RITUAL: FormaRitual[] = ['normal', 'discente', 'verdadeiro']
export const NOMES_FORMAS: Record<FormaRitual, string> = { normal: 'Normal', discente: 'Discente', verdadeiro: 'Verdadeiro' }

/** O nome que a rolagem leva: é por ele que a mesa acha o ritual na ficha. */
export const nomeDaForma = (r: Pick<Ritual, 'name'>, forma: FormaRitual) => `${r.name || 'Ritual'} (${NOMES_FORMAS[forma]})`

/** As formas que o ritual tem: a normal e as que somam custo ou têm dados. */
export function formasDoRitual(r: Ritual): FormaRitual[] {
  return FORMAS_RITUAL.filter((f) => f === 'normal' || r.extraCost[f] > 0 || r.forms[f].trim())
}

export function custoDoRitual(r: Ritual, forma: FormaRitual = 'normal'): number {
  return (r.cost ?? CUSTO_CIRCULO[r.circle] ?? 0) + (forma === 'normal' ? 0 : r.extraCost[forma])
}

const emNumero = (custo: string | undefined) => Number(custo?.match(/\d+/)?.[0] ?? 0)
/** "NEX 40% - Técnica Secreta" → "tecnica secreta". */
export const nomeSimples = (titulo: string) => semAcento(titulo).replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/, '').trim()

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

let itemPorId: Map<string, (typeof ITENS)[number]> | undefined
let modPorId: Map<string, ModificacaoCatalogo> | undefined
/** Só as que gastam PE: serve às fichas vindas do C.R.I.S., sem ligação com o catálogo. */
let modPorNome: Map<string, ModificacaoCatalogo> | undefined

function modDoCatalogo(m: Modificacao): ModificacaoCatalogo | undefined {
  modPorId ??= new Map(MODIFICACOES.map((x) => [x.id, x]))
  modPorNome ??= new Map(MODIFICACOES.filter((x) => x.efeitos?.custoPE).map((x) => [semAcento(x.nome), x]))
  return m.catalogId ? modPorId.get(m.catalogId) : modPorNome.get(semAcento(m.name).trim())
}

/** Um efeito do item que gasta PE. */
export interface AcaoDoItem {
  id: string
  nome: string
  custo: number
  /** O custo muda a cada uso: a ficha pergunta quanto. */
  variavel: boolean
  /** Dados do efeito, para rolar quando ele acontece. */
  dados: string
  /** Os dados recuperam PV de quem usa, na hora. */
  cura: boolean
  /** Dá Vida temporária e gasta uma unidade, sem PE. */
  vida?: boolean
  /** PE (ou PD) temporários que dá, sem gastar o item. */
  pontos?: number
  /** Perícia que o item pede depois de usado. */
  teste?: string
  /** Lembrete curto do efeito. */
  resumo: string
}

export function custoSugeridoDaModificacao(m: Modificacao): number {
  return modDoCatalogo(m)?.efeitos?.custoPE ?? custoNoTexto(m.description)
}

export function custoSugeridoDoItem(item: Item): number {
  itemPorId ??= new Map(ITENS.map((x) => [x.id, x]))
  if (item.kind !== 'amaldicoado') return 0
  return itemPorId.get(item.catalogId)?.custoPE ?? custoNoTexto(item.description)
}

/** Itens que dão Vida temporária (Arquivos Secretos 1 e 6). */
const VIDA_DO_ITEM: Record<string, { dados: string; resumo: string }> = {
  'as01-rubra': { dados: '10', resumo: 'O bônus nos testes e o que acontece no fim da cena ficam com você' },
  'as06-aplicador-de-adrenalina': { dados: '2d8+2', resumo: '' },
}

/** O que dá para usar no item gastando PE: o efeito dele e os das maldições e modificações. */
export function acoesDoItem(item: Item): AcaoDoItem[] {
  const acoes: AcaoDoItem[] = []
  const custoItem = item.cost ?? custoSugeridoDoItem(item)
  if (custoItem) {
    const c = itemPorId?.get(item.catalogId)
    acoes.push({ id: item.id, nome: item.name || 'Item', custo: custoItem, variavel: !!c?.custoVariavel, dados: c?.dadosPE ?? '', cura: false, resumo: '' })
  }
  const vida = VIDA_DO_ITEM[item.catalogId]
  if (vida) acoes.push({ id: `${item.id}-vida`, nome: item.name || 'Item', custo: 0, variavel: false, cura: false, vida: true, ...vida })
  if (item.catalogId === 'pergaminho-da-pertinacia')
    acoes.push({ id: `${item.id}-pontos`, nome: item.name || 'Item', custo: 0, variavel: false, cura: false, dados: '', pontos: 5, teste: 'ocultismo', resumo: 'Role Ocultismo, DT 15, mais 5 por uso no mesmo dia: na falha, o pergaminho acaba' })
  for (const m of item.mods) {
    const custo = m.cost ?? custoSugeridoDaModificacao(m)
    if (!custo) continue
    const c = modDoCatalogo(m)
    const e = c?.efeitos
    acoes.push({ id: m.id, nome: m.name || 'Maldição', custo, variavel: !!e?.custoVariavel, dados: e?.dadosPE ?? '', cura: !!e?.curaPE, resumo: c?.resumo ?? '' })
    if (e?.custoManter)
      acoes.push({ id: `${m.id}-manter`, nome: `Manter ${m.name}`, custo: e.custoManter, variavel: false, dados: '', cura: false, resumo: '' })
  }
  return acoes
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
