// Presença Perturbadora: o teste de Vontade de quem enxerga uma criatura (Livro de Regras, p. 180). Puro,
// testado no Vitest; quem pede, rola e desconta é a sala do mestre.

import type { Rolagem } from '../armazenamento'
import type { AmeacaCatalogo } from '../catalogo/tipos'
import { semAcento } from '../agentes'
import type { Agente } from '../esquema'
import { numerosDoToken } from './ameacas'
import type { Token } from './cena'

export interface Presenca {
  dt: number
  dano: string
  /** Quem tem este NEX ou mais não testa. */
  nexImune: number
  vd: number
}

/** A presença da ameaça dos livros ou da criatura do mestre; null = não tem. Criatura sem VD conta como 0. */
export function presencaDoToken(t: Pick<Token, 'nome' | 'ameaca' | 'criatura'>, catalogo: AmeacaCatalogo[]): Presenca | null {
  const a = numerosDoToken(t, catalogo)
  return a?.presenca ? { ...a.presenca, vd: a.vd ?? 0 } : null
}

/** Mais de uma criatura: vale a de VD mais alto, com +1d6 no dano por criatura a mais. `qual` = posição dela. */
export function juntarPresencas(lista: Presenca[]): (Omit<Presenca, 'vd'> & { qual: number }) | null {
  if (!lista.length) return null
  const qual = lista.reduce((m, p, i) => (p.vd > lista[m].vd || (p.vd === lista[m].vd && p.dt > lista[m].dt) ? i : m), 0)
  const { dt, dano, nexImune } = lista[qual]
  return { dt, dano: lista.length > 1 ? `${dano}+${lista.length - 1}d6` : dano, nexImune, qual }
}

/** Resistência mental escrita num texto. Frase que fala em PE não conta: só vale para quem gasta. */
function mentalNoTexto(texto: string): number {
  const frases = semAcento(texto).split(/[.;\n]/).filter((f) => !/\bpe\b/i.test(f))
  return Math.max(0, ...frases.map((f) => Number((/\bmental\D{0,6}?(\d+)/i.exec(f) ?? /(\d+)\D{0,25}\bmental/i.exec(f))?.[1] ?? 0)))
}

/** O que um item protege: a maldição Escudo Mental (10, Livro de Regras, p. 147) ou o número escrito nele. */
function mentalDoItem(item: Agente['inventory']['items'][number]): number {
  const soResistencia = (texto: string) => (/resist[^.;\n]*\bmental/i.test(semAcento(texto)) ? mentalNoTexto(texto) : 0)
  const dasMaldicoes = item.mods.map((m) => {
    const escudo = m.catalogId === 'acessorio-escudo-mental' || /escudo mental|resist.*\bmental/i.test(semAcento(m.name))
    return (escudo ? mentalNoTexto(m.name) || mentalNoTexto(m.description) || 10 : 0) || soResistencia(m.description)
  })
  return Math.max(0, soResistencia(item.name), soResistencia(item.description), ...dasMaldicoes)
}

/** O que a ficha desconta do dano mental: imune = Infinity. Vale a maior das fontes, porque a mesma costuma estar escrita em dois lugares. */
export function resistenciaMental(agente: Pick<Agente, 'extras' | 'resistances' | 'inventory'>): number {
  const { imunidades, resistencias } = agente.extras
  if (Array.isArray(imunidades) && imunidades.some((x) => /\bmental/i.test(String(x)))) return Infinity
  const daLista = resistencias && typeof resistencias === 'object' ? Object.entries(resistencias).flatMap(([tipo, v]) => (/\bmental/i.test(tipo) ? [Number(v) || 0] : [])) : []
  const doTexto = Number(/\bmental\s*:?\s*(\d+)/i.exec(agente.resistances)?.[1] ?? 0)
  return Math.max(0, doTexto, ...daLista, ...agente.inventory.items.map(mentalDoItem))
}

/** Quem falha perde tudo; quem passa, metade, arredondada para baixo. A resistência vale depois, como no livro. */
export function perdaMental(dano: number, passou: boolean, resistencia = 0): number {
  return Math.max(0, (passou ? Math.floor(dano / 2) : dano) - resistencia)
}

/** Um personagem no pedido do mestre. */
export interface LinhaPresenca {
  token: string
  ficha: string
  nome: string
  /** Null = ainda não rolou. */
  total: number | null
  passou: boolean
  /** O que ele perde pela regra. */
  perda: number
  /** O que a resistência mental segurou. */
  resistiu?: number
  /** De onde sai: Sanidade ou, jogando com Determinação, PD. */
  chave: 'san' | 'pd'
  /** À espera de os dados pararem para sair da ficha. */
  falta: number
  /** O que já saiu da ficha: é o que volta ao devolver. */
  tirado: number
}

export interface PedidoPresenca {
  id: string
  cena: string
  criaturas: { id: string; nome: string }[]
  dt: number
  expressao: string
  /** Rolado uma vez só, para todos. */
  dano: number
  linhas: LinhaPresenca[]
}

export const SIGLA_PERDA = { san: 'SAN', pd: 'PD' } as const

const MARCA = 'Presença Perturbadora'

/** Como o resultado fica no registro secreto da campanha, de onde o Escudo o lê. */
export function rotuloDaPresenca(dt: number, l: Pick<LinhaPresenca, 'passou' | 'perda' | 'chave' | 'resistiu'>): string {
  return `${MARCA} (DT ${dt}): ${l.passou ? 'passou' : 'falhou'}, −${l.perda} ${SIGLA_PERDA[l.chave]}${l.resistiu ? ` (resistiu a ${l.resistiu})` : ''}`
}

/** Por quanto tempo o resultado fica no cartão da ficha. */
const VALE_NO_ESCUDO = 12 * 3600_000

/** Último teste de presença desta ficha, para o Escudo do Mestre. `rolagens`: da mais antiga à mais nova. */
export function ultimaPresenca(rolagens: Rolagem[], ficha: string, agora = Date.now()): { total: number; passou: boolean; texto: string } | null {
  const r = rolagens.findLast((r) => r.secret && r.sheetId === ficha && r.label.startsWith(MARCA))
  if (!r || agora - Date.parse(r.createdAt) > VALE_NO_ESCUDO) return null
  const m = /\(DT (\d+)\): (passou|falhou), (.+)$/.exec(r.label)
  return m && { total: r.total, passou: m[2] === 'passou', texto: `${m[2]} (${r.total} contra DT ${m[1]}), ${m[3]}` }
}
