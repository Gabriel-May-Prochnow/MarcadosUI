// O ataque acertou? Quanto do dano passa pelas resistências? Puro, testado no Vitest.

import type { AmeacaCatalogo } from '../catalogo/tipos'
import { nomeCondicao } from '../condicoes'
import type { ParteDano } from '../dados'
import { ehFisico } from '../regras'
import type { DefesaEspecial } from './iniciativa'

/** O que se sabe de um ataque: o total do teste e o dano por tipo (vazio = sem tipo conhecido). */
export interface Golpe {
  /** Null = não há teste a comparar (golpe de misericórdia). */
  ataque: number | null
  partes: ParteDano[]
  /** A defesa especial de quem foi atacado, declarada antes do teste. */
  defesa?: { id: string; como: DefesaEspecial; valor: number }
}

/** Acerta com valor igual ou maior que a Defesa. Null = Defesa desconhecida. */
export const acertou = (golpe: Pick<Golpe, 'ataque'>, defesa: number | null): boolean | null => (defesa === null || golpe.ataque === null ? null : golpe.ataque >= defesa)

/** O que cada condição tira da Defesa; as iguais não somam, vale a pior. */
const PENALIDADES: Record<string, number> = {
  indefeso: 10, inconsciente: 10, paralisado: 10, petrificado: 10, morrendo: 10,
  desprevenido: 5, surpreendido: 5, agarrado: 5, atordoado: 5, cego: 5,
  vulneravel: 2, enredado: 2, exausto: 2, fatigado: 2,
}

/** A Defesa com as condições de agora e por que mudou. Caído depende do ataque; `corpoACorpo` null = não se sabe. */
export function defesaCom(defesa: number, condicoes: string[], corpoACorpo: boolean | null): { valor: number; motivos: string[] } {
  const pior = condicoes.reduce<string | null>((a, c) => ((PENALIDADES[c] ?? 0) > (a ? PENALIDADES[a] : 0) ? c : a), null)
  const tira = pior ? PENALIDADES[pior] : 0
  const caido = condicoes.includes('caido') && corpoACorpo !== null
  const motivos: string[] = []
  if (pior && !(caido && corpoACorpo && tira < 5)) motivos.push(`−${tira}, ${nomeCondicao(pior).toLowerCase()}`)
  if (!caido) return { valor: defesa - tira, motivos }
  if (!corpoACorpo) return { valor: defesa - tira + 5, motivos: [...motivos, '+5, caído'] }
  if (tira < 5) motivos.push('−5, caído')
  return { valor: defesa - Math.max(5, tira), motivos }
}

type Conta = { valor: number; motivos: string[] }

/** A Defesa de agora, com a esquiva declarada antes do ataque. */
export const comEsquiva = (d: Conta, esquiva: number): Conta => (esquiva ? { valor: d.valor + esquiva, motivos: [...d.motivos, `+${esquiva}, esquiva`] } : d)

/** O dano que passa, com o bloqueio declarado antes do ataque. */
export function comBloqueio(p: Conta & { fisico: number }, bloqueio: number): Conta & { fisico: number } {
  const segura = Math.min(p.valor, bloqueio)
  return segura > 0 ? { valor: p.valor - segura, fisico: Math.max(0, p.fisico - segura), motivos: [...p.motivos, `−${segura}, bloqueio`] } : p
}

const MARCA = ' · Tipos de dano: '

/** " · Tipos de dano: 14 Balístico + 6 Sangue", no fim do detalhe da rolagem; vazio se nenhum tem tipo. */
export function escreverTipos(partes: ParteDano[]): string {
  if (!partes.some((p) => p.tipo)) return ''
  return MARCA + partes.map((p) => `${p.valor} ${p.tipo.replace(/[+·]/g, ' ').trim() || '?'}`).join(' + ')
}

export function lerTipos(detalhe: string): ParteDano[] {
  const i = detalhe.lastIndexOf(MARCA)
  if (i < 0) return []
  return detalhe
    .slice(i + MARCA.length)
    .split(' + ')
    .flatMap((texto) => {
      const m = /^(-?\d+) (.+)$/.exec(texto)
      return m ? [{ valor: Number(m[1]), tipo: m[2] === '?' ? '' : m[2] }] : []
    })
}

const igual = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0

/** "Dano", "Dano (exceto Conhecimento)", "Dano balístico", "Dano de Morte", "De corte", "Fogo"; condições e efeitos não são dano. */
function imuneA(imunidade: string, tipo: string): boolean {
  const exceto = /^Dano \(exceto (.+)\)$/i.exec(imunidade)
  if (exceto) return !tipo || !igual(exceto[1], tipo)
  if (/^Dano$/i.test(imunidade)) return true
  return !!tipo && igual(imunidade.replace(/^(Dano de|Dano|De) /i, ''), tipo)
}

type Defesas = Pick<AmeacaCatalogo, 'resistencias' | 'vulnerabilidades' | 'imunidades'>

/**
 * O dano que passa: imunidade zera, vulnerabilidade dobra e a resistência desconta de cada tipo.
 * `metade` vale antes das resistências, como no livro. `motivos` explica a conta.
 */
export function danoQuePassa(total: number, partes: ParteDano[], alvo: Defesas, metade = false): Conta & { fisico: number } {
  // Detalhe cortado ou de outra versão: sem os tipos certos, só vale o que serve para qualquer dano.
  const certas = partes.length && partes.reduce((s, p) => s + p.valor, 0) === total ? partes : [{ valor: total, tipo: '' }]
  const porTipo = new Map<string, number>()
  for (const p of certas) porTipo.set(p.tipo, (porTipo.get(p.tipo) ?? 0) + p.valor)
  let resta = metade ? Math.floor(total / 2) : total
  const motivos: string[] = []
  let soma = 0
  // O que passa e é físico: só isso gasta a vida temporária da Tela de Ruído.
  let fisico = 0
  for (const [i, [tipo, cheio]] of [...porTipo].entries()) {
    // A última parte leva a sobra do arredondamento.
    let valor = i === porTipo.size - 1 ? resta : metade ? Math.floor(cheio / 2) : cheio
    resta -= valor
    const nome = tipo ? tipo.toLowerCase() : 'dano'
    if (alvo.imunidades.some((x) => imuneA(x, tipo))) {
      if (valor > 0) motivos.push(`imune a ${nome}`)
      continue
    }
    if (tipo && alvo.vulnerabilidades.some((x) => igual(x, tipo))) {
      valor *= 2
      motivos.push(`${nome} em dobro`)
    }
    if (tipo && valor > 0 && alvo.resistencias.some((x) => x.endsWith(': metade') && igual(x.slice(0, -8), tipo))) {
      valor = Math.floor(valor / 2)
      motivos.push(`metade de ${nome}`)
    }
    const rd = tipo ? Math.max(0, ...alvo.resistencias.flatMap((x) => { const m = /^(.+) (\d+)$/.exec(x); return m && igual(m[1], tipo) ? [Number(m[2])] : [] })) : 0
    if (rd && valor > 0) {
      motivos.push(`−${Math.min(rd, valor)} de ${nome}`)
      valor = Math.max(0, valor - rd)
    }
    soma += valor
    if (ehFisico(tipo)) fisico += valor
  }
  const geral = Math.max(0, ...alvo.resistencias.flatMap((x) => /^Dano (\d+)$/.exec(x)?.[1] ?? []).map(Number))
  if (geral && soma > 0) {
    motivos.push(`−${Math.min(geral, soma)} de qualquer dano`)
    soma = Math.max(0, soma - geral)
    fisico = Math.max(0, fisico - geral)
  }
  return { valor: Math.max(0, soma), motivos, fisico: Math.max(0, fisico) }
}

/** Resiste a alguma coisa, mas o ataque não diz o tipo de dano: a conta pode estar incompleta. */
export const faltaTipo = (partes: ParteDano[], alvo: Defesas): boolean =>
  (!partes.length || partes.some((p) => !p.tipo)) && [...alvo.resistencias, ...alvo.vulnerabilidades].some((x) => !/^Dano \d+$/.test(x))
