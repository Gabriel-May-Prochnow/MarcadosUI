// Áreas de ritual no mapa: em quem agem e quando (`rituaisDeArea.ts` diz o que fazem). Puro, testado no Vitest.

import { perigoDe } from '../perigos'
import type { QuandoDaArea } from '../rituaisDeArea'
import type { Cena, Efeito, Token } from './cena'
import { naArea } from './efeitos'

/** Quem está dentro e sofre o que ela faz. */
export function atingidosPelaArea(cena: Cena, e: Efeito): Token[] {
  const { autor, poupa } = e.ritual ?? {}
  return naArea(cena, e).filter((t) => !t.objeto && !(poupa && t.id === autor))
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
