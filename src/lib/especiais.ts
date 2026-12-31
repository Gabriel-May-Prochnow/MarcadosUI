// Habilidades das ameaças que não são ataques: cada linha de `catalogo/ameacas-especiais.ts` vira aqui os botões do
// mestre. As que fazem algo em alguém viram um perigo (`perigos.ts`), com a chave "esp:<nome>|<partes>|<lembrete>",
// que se explica sozinha: a ficha entende sem baixar a tabela. Puro, testado.
//
// A linha é "Nome | quando | partes; separadas por ponto e vírgula | lembrete":
//   passiva, livre, reacao, movimento, padrao, completa   quando
//   toque, curto, medio, longo (+ todos)                  até onde vai, e se pega todos ali
//   cena, rodada                                          uma vez por cena ou por rodada
//   inicio                                                no começo da vez dela
//   6d6+2 Mental                                          dano, igual para todos
//   mental 5d8                                            dano mental além do outro, no mesmo teste
//   ref 20 anula, fort 15 metade, von 25                  teste (também luta, contra o total de quem agarra); sem palavra, o dano vale também para quem passa
//   fica caido, cego 1d4 / passa abalado 1                condições de quem falha e de quem passa, com as rodadas
//   turno, fim                                            novo teste no começo ou no fim da vez do alvo; pode ter dano próprio
//   certo, sotestes, seguidos                             o dano que volta não tem teste; só os próximos testes contam; dois seguidos acabam
//   derruba                                               a 0 PV e morrendo
//   cura 2d8, agarra +5, derruba +5, rola 1d6             nos PV dela; manobra com esse bônus a mais; dado de comportamento

import { CONDICOES } from './condicoes'
import { expressaoValida } from './dados'
import type { ChaveAlcance } from './mesa/alcance'
import type { Golpe, Perigo } from './perigos'
import { TIPOS_DANO } from './regras'

export const QUANDO = { passiva: 'Sempre', livre: 'Ação livre', reacao: 'Reação', movimento: 'Ação de movimento', padrao: 'Ação padrão', completa: 'Ação completa' } as const

export interface Especial {
  nome: string
  quando: keyof typeof QUANDO
  lembrete: string
  alcance?: ChaveAlcance
  todos: boolean
  limite?: 'cena' | 'rodada'
  /** No começo da vez dela. */
  inicio: boolean
  dano?: string
  tipo?: string
  /** O que faz em alguém; sem ela, não há alvo. */
  chave?: string
  cura?: string
  manobra?: { chave: 'agarrar' | 'derrubar'; bonus: number }
  rola?: string
}

const ALCANCES: readonly string[] = ['toque', 'curto', 'medio', 'longo']
const PERICIAS = { fort: 'fortitude', ref: 'reflexos', von: 'vontade', luta: 'luta' } as const
const conhecidas = new Set<string>(CONDICOES.map((c) => c.chave))
const DANO = /^([\dd+-]+) (\p{L}+(?:\+\p{L}+)?)$/u

function lerDano(texto: string): Pick<Golpe, 'dano' | 'tipo'> | null {
  const [, dano, tipo] = DANO.exec(texto) ?? []
  // Veneno e sangue frio sem tipo: perda de Vida, que resistência não segura.
  if (/^\d+d\d+([+-]\d+)?$/.test(texto) && expressaoValida(texto)) return { dano: texto }
  const tipos = tipo?.split('+') ?? []
  return dano && expressaoValida(dano) && tipos.every((t) => (TIPOS_DANO as readonly string[]).includes(t)) ? { dano, tipo: tipos.join(' + ') } : null
}

function lerCondicoes(texto: string): Golpe | null {
  const m = /^([a-z-]+(?:, [a-z-]+)*)(?: (cena|\d+(?:d\d+(?:\+\d+)?)?))?$/.exec(texto)
  const condicoes = m?.[1].split(', ') ?? []
  if (!m || condicoes.some((c) => !conhecidas.has(c))) return null
  return { condicoes, ...(m[2] === 'cena' ? { texto: 'até o fim da cena' } : m[2] ? { dura: m[2] } : {}) }
}

interface Partes extends Omit<Especial, 'nome' | 'quando' | 'lembrete' | 'chave'> {
  /** O que faz em quem é alvo. */
  perigo?: Omit<Perigo, 'nome' | 'grupo' | 'como' | 'lembrete'>
}

/** Null = tem algo que não se entende. */
function lerPartes(texto: string): Partes | null {
  const p: Partes = { todos: false, inicio: false }
  let dano: Pick<Golpe, 'dano' | 'tipo' | 'mental'> | undefined
  let mental: string | undefined
  let teste: { pericia: Perigo['pericia']; dt: number; passa?: string } | undefined
  let fica: Golpe | undefined
  let passa: Golpe | undefined
  let volta: { quando: string; dano?: Pick<Golpe, 'dano' | 'tipo'> } | undefined
  let derruba = false
  const marcas = new Set<string>()
  for (const parte of texto.split(';').map((x) => x.trim()).filter(Boolean)) {
    const [palavra, ...resto] = parte.split(' ')
    const sobra = resto.join(' ')
    if (ALCANCES.includes(palavra) && (!sobra || sobra === 'todos')) Object.assign(p, { alcance: palavra, todos: !!sobra })
    else if (parte === 'cena' || parte === 'rodada') p.limite = parte
    else if (parte === 'inicio') p.inicio = true
    else if (parte === 'derruba') derruba = true
    else if (['certo', 'sotestes', 'seguidos'].includes(parte)) marcas.add(parte)
    else if (palavra in PERICIAS) {
      const m = /^(\d{1,3})(?: (metade|anula))?$/.exec(sobra)
      if (!m) return null
      teste = { pericia: PERICIAS[palavra as keyof typeof PERICIAS], dt: Number(m[1]), passa: m[2] }
    } else if (palavra === 'mental') {
      if (!expressaoValida(sobra)) return null
      mental = sobra
    } else if (palavra === 'fica' || palavra === 'passa') {
      const golpe = lerCondicoes(sobra)
      if (!golpe) return null
      if (palavra === 'fica') fica = golpe
      else passa = golpe
    } else if (palavra === 'turno' || palavra === 'fim') {
      const proprio = sobra ? lerDano(sobra) : undefined
      if (proprio === null) return null
      volta = { quando: palavra === 'fim' ? 'Fim do turno' : 'Próximo turno', dano: proprio }
    } else if (palavra === 'cura' || palavra === 'rola') {
      if (!/^\d+(d\d+)?([+-]\d+)?$/.test(sobra)) return null
      p[palavra] = sobra
    } else if (palavra === 'agarra' || palavra === 'derruba') {
      if (!/^[+-]\d+$/.test(sobra)) return null
      p.manobra = { chave: palavra === 'agarra' ? 'agarrar' : 'derrubar', bonus: Number(sobra) }
    } else {
      const lido = lerDano(parte)
      if (!lido || dano) return null
      dano = lido
    }
  }
  if (mental && !dano) return null
  if (dano && mental) dano.mental = mental
  if ((marcas.size && !volta) || (passa && !teste) || (teste?.passa === 'metade' && !dano)) return null
  Object.assign(p, dano)
  if (!dano && !fica && !teste) return p
  const falha: Golpe = { ...dano, ...fica, ...(derruba && { derruba }) }
  // O que não é número está no lembrete.
  if (!dano && !fica && !derruba) falha.texto = 'sofre o efeito'
  // Sem "metade" nem "anula", o dano não depende do teste.
  const quemPassa: Golpe | undefined = teste && (teste.passa === 'metade' ? { ...passa, metade: true } : teste.passa ? passa : { ...dano, ...passa })
  p.perigo = {
    pericia: teste?.pericia,
    dt: teste?.dt,
    falha: [falha],
    passa: quemPassa && Object.keys(quemPassa).length ? quemPassa : undefined,
    semTesteAntes: marcas.has('sotestes'),
    ...(volta && {
      repete: { quando: volta.quando, umaVez: marcas.has('certo') || !teste },
      soQuemFalhou: !marcas.has('seguidos'),
      seguidos: marcas.has('seguidos') ? 2 : 1,
      depois: { falha: { ...(volta.dano ?? dano), ...(fica && { condicoes: fica.condicoes }), ...(!dano && !volta.dano && !fica && { texto: 'o efeito continua' }) }, passa: undefined },
    }),
  }
  return p
}

/** A linha da tabela em partes; null = está escrita errado. */
export function lerEspecial(linha: string): Especial | null {
  const [nome, quando, partes = '', lembrete = '', ...sobra] = linha.split('|').map((x) => x.trim())
  const lidas = lerPartes(partes)
  if (!nome || !Object.hasOwn(QUANDO, quando) || !lidas || sobra.length) return null
  const { perigo, ...resto } = lidas
  return { nome, quando: quando as Especial['quando'], lembrete, ...resto, chave: perigo && `esp:${nome}|${partes}|${lembrete}` }
}

/** A chave do que a área de um ritual faz; o id do ritual vai junto, porque o elemento muda o teste. */
export const chaveDaArea = (nome: string, partes: string, lembrete: string, ritual: string) => `esp:${nome}|${partes}|${lembrete}|${ritual}`

const guardados = new Map<string, Perigo | null>()

/** O perigo por trás da chave; null = não é de uma habilidade. */
export function perigoDoEspecial(chave: string): Perigo | null {
  if (!chave.startsWith('esp:') || chave.length > 700) return null
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const [nome, partes = '', lembrete = '', , ...sobra] = chave.slice(4).split('|')
  const perigo = nome && !sobra.length ? lerPartes(partes)?.perigo : undefined
  const vale: Perigo | null = perigo ? { nome, grupo: 'ritual', como: '', ...perigo, lembrete: lembrete || undefined } : null
  if (guardados.size > 500) guardados.clear()
  guardados.set(chave, vale)
  return vale
}

/** "Ação padrão, alcance curto, todos, uma vez por cena". */
export function resumoDoEspecial(e: Especial): string {
  const alcance = e.alcance && { toque: 'ao lado', curto: 'alcance curto', medio: 'alcance médio', longo: 'alcance longo', extremo: 'alcance extremo' }[e.alcance]
  return [QUANDO[e.quando], e.inicio ? 'no começo da vez' : '', alcance, e.todos ? 'em todos' : '', e.limite ? `uma vez por ${e.limite}` : ''].filter(Boolean).join(', ')
}

export const ehEspecial = (chave: string) => chave.startsWith('esp:')
