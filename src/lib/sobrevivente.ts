// O sobrevivente: pessoa comum no NEX 0%, que sobe por estágio e pode virar outra classe (puro, testado).
// A ficha guarda NEX 5% e o estágio em `info.stage`; a classe das contas diz se ele ainda é sobrevivente.
// Quem junta as habilidades é `sobreviventeSubir.ts`. Sobrevivendo ao Horror, p. 30 a 32.

import type { Agente, ChaveRecurso } from './esquema'
import { CLASSES } from './regras'

export const ehSobrevivente = (agente: Agente) => agente.info.classCalc === 'Sobrevivente'
export const estagioDe = (agente: Agente) => Math.max(ehSobrevivente(agente) ? 1 : 0, agente.info.stage)

/** "Estágio 2" ou "NEX 40%". */
export const rotuloDoNex = (agente: Agente) => (ehSobrevivente(agente) ? `Estágio ${estagioDe(agente)}` : `NEX ${agente.nex}%`)

/** O que cada estágio depois do primeiro soma. */
const POR_ESTAGIO: Record<ChaveRecurso, number> = { pv: 2, pe: 1, san: 2, pd: 2 }

/**
 * Máximos de quem é ou já foi sobrevivente; null nas outras fichas. Quem vira outra classe fica com o que tinha e
 * soma o que a classe dá: sempre a diferença entre ela e uma base comum, que serve também às do homebrew.
 */
export function baseDoSobrevivente(agente: Agente): Record<ChaveRecurso, number> | null {
  const estagio = estagioDe(agente)
  if (!estagio) return null
  const { VIG, PRE } = agente.attributes
  const s = CLASSES.Sobrevivente
  const r = {
    pv: s.pvInicial + VIG + (estagio - 1) * POR_ESTAGIO.pv,
    pe: s.peInicial + PRE + (estagio - 1) * POR_ESTAGIO.pe,
    san: s.sanInicial + (estagio - 1) * POR_ESTAGIO.san,
    pd: s.pdInicial + PRE + (estagio - 1) * POR_ESTAGIO.pd,
  }
  if (ehSobrevivente(agente)) return r
  const c = CLASSES[agente.info.classCalc]
  const mais = (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5))) - 1
  return {
    pv: r.pv + c.pvInicial - 12 + mais * (c.pvPorNex + VIG),
    pe: r.pe + c.peInicial - 2 + mais * (c.pePorNex + PRE),
    san: r.san + c.sanInicial - 12 + mais * c.sanPorNex,
    pd: r.pd + c.pdInicial - 6 + mais * (c.pdPorNex + PRE),
  }
}
