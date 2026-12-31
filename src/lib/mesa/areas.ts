// Áreas de ritual no mapa: em quem agem e quando (`rituaisDeArea.ts` diz o que fazem). Puro, testado no Vitest.

import { perigoDe } from '../perigos'
import { areaDoRitual, type QuandoDaArea } from '../rituaisDeArea'
import type { Cena, Efeito, Token } from './cena'
import { naArea } from './efeitos'
import { deJogador } from './iniciativa'

const regraDa = (e: Efeito) => (e.ritual ? areaDoRitual(e.ritual.id, e.ritual.forma) : null)

/** Quem conjurou escolhe quem é afetado? */
export const escolheNaArea = (e: Efeito): boolean => !!regraDa(e)?.escolhe

/** Quem está dentro e pode sofrer o que ela faz; onde se escolhe, também os que ficaram de fora. */
export function dentroDaArea(cena: Cena, e: Efeito): Token[] {
  const poupado = e.ritual?.poupa && !escolheNaArea(e) ? e.ritual.autor : null
  return naArea(cena, e).filter((t) => !t.objeto && t.id !== poupado)
}

/** Onde se escolhe, sem escolha feita, só o outro lado é afetado. */
export function afetadoPelaArea(cena: Cena, e: Efeito, t: Token): boolean {
  if (!escolheNaArea(e)) return true
  const { autor, escolhas } = e.ritual!
  const escolhido = escolhas && Object.hasOwn(escolhas, t.id) ? escolhas[t.id] : undefined
  if (escolhido !== undefined) return escolhido
  const quem = cena.tokens.find((x) => x.id === autor)
  return t.id !== autor && (!quem || deJogador(quem) !== deJogador(t))
}

/** Quem está dentro e sofre o que ela faz. */
export const atingidosPelaArea = (cena: Cena, e: Efeito): Token[] => dentroDaArea(cena, e).filter((t) => afetadoPelaArea(cena, e, t))

/** Tipos de dano que valem em dobro neste token, pelas áreas em que ele está. */
export const vulneravelPelaArea = (cena: Cena, token: string): string[] =>
  [...new Set(cena.efeitos.flatMap((e) => { const tipos = regraDa(e)?.vulneravel; return tipos && atingidosPelaArea(cena, e).some((t) => t.id === token) ? tipos : [] }))]

/** As áreas que seguram quem estava dentro (em `antes`) e agora está fora. */
export function saidasDeArea(cena: Cena, antes: Map<string, { x: number; y: number }>): { area: Efeito; quem: string[] }[] {
  const jaSaem = new Set<string>()
  return cena.efeitos.flatMap((area) => {
    if (!regraDa(area)?.aoSair) return []
    const agora = new Set(naArea(cena, area).map((t) => t.id))
    const de = { ...cena, tokens: cena.tokens.map((t) => ({ ...t, ...antes.get(t.id) })) }
    const quem = atingidosPelaArea(de, area).map((t) => t.id).filter((id) => antes.has(id) && !agora.has(id) && !jaSaem.has(id))
    for (const id of quem) jaSaem.add(id)
    return quem.length ? [{ area, quem }] : []
  })
}

/** Só condições, sem teste nem dano, e a pessoa já está com todas: não há nada a fazer. */
const jaEsta = (t: Token, chave: string) => {
  const p = perigoDe(chave)
  return !!p && !p.pericia && !p.falha[0].dano && (p.falha[0].condicoes ?? []).every((c) => t.condicoes.includes(c))
}

/** As que agem agora nestes tokens (ou em todos), com quem elas pegam. */
export function areasQueAgem(cena: Cena, quando: QuandoDaArea, ids: string[]): { area: Efeito; quem: Token[] }[] {
  return cena.efeitos.flatMap((area) => {
    const r = area.ritual
    if (r?.quando !== quando || !r.chave || (quando !== 'comeco' && !ids.includes(r.autor))) return []
    const quem = atingidosPelaArea(cena, area).filter((t) => (quando !== 'comeco' || ids.includes(t.id)) && !jaEsta(t, r.chave))
    return quem.length ? [{ area, quem }] : []
  })
}

/** Uma rodada a menos nas de quem começou a vez; as que acabaram saem do mapa. */
export function gastarAreas(cena: Cena, autores: string[]): string[] {
  const acabaram: string[] = []
  cena.efeitos = cena.efeitos.filter(({ nome, ritual: r }) => {
    if (!r?.rodadas || !autores.includes(r.autor)) return true
    r.rodadas--
    if (!r.rodadas) acabaram.push(nome ?? 'Área')
    return r.rodadas > 0
  })
  return acabaram
}

/** As que andam junto com quem conjurou. Mudou alguma? */
export function levarAreas(cena: Cena): boolean {
  let mudou = false
  for (const e of cena.efeitos) {
    const t = e.ritual?.segue && cena.tokens.find((x) => x.id === e.ritual!.autor)
    if (!t || (t.x === e.x && t.y === e.y)) continue
    Object.assign(e, { x: t.x, y: t.y, x2: e.x2 + t.x - e.x, y2: e.y2 + t.y - e.y })
    mudou = true
  }
  return mudou
}

/** Cinerária e Rejeitar Névoa mudam a DT do que é conjurado de dentro delas. */
export const dtDasAreas = (cena: Cena, tokens: string[]): number => cena.efeitos.reduce((soma, e) => soma + (e.ritual?.dt && naArea(cena, e).some((t) => tokens.includes(t.id)) ? e.ritual.dt : 0), 0)
