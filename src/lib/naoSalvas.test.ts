import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import type { Agente } from './esquema'
import { oQueMudou, porCima, recuperar } from './naoSalvas'

const ANTES = '2026-12-29T01:00:00.000Z'
const DEPOIS = '2026-12-29T01:00:05.000Z'
const AGORA = Date.parse('2026-12-29T02:00:00.000Z')
const base = (): Agente => ({ ...criarAgente(), updatedAt: ANTES })
const mudar = (a: Agente, fazer: (a: Agente) => void, updatedAt = DEPOIS) => {
  const novo = structuredClone(a)
  fazer(novo)
  return { ...novo, updatedAt }
}

describe('mudanças que não chegaram à conta', () => {
  it('junta o que mudou aqui com o que o mestre mudou no mesmo instante', () => {
    const ficha = base()
    const daqui = mudar(ficha, (a) => (a.info.name = 'Roberto'))
    const doMestre = mudar(ficha, (a) => (a.resources.pv.current = 3))
    const juntas = porCima(doMestre, oQueMudou(ficha, daqui))
    expect([juntas.info.name, juntas.resources.pv.current]).toEqual(['Roberto', 3])
    expect(doMestre.info.name).toBe(ficha.info.name)
  })

  it('não mexe em dono, campanha nem compartilhamento', () => {
    const ficha = base()
    expect(oQueMudou(ficha, mudar(ficha, (a) => ((a.ownerId = 'x'), (a.campaignId = 'y'))))).toEqual([])
  })

  it('a página fechou antes de salvar: entra na próxima abertura', () => {
    const ficha = base()
    const daqui = mudar(ficha, (a) => (a.resources.pv.current = 7))
    const guardada = { quando: DEPOIS, mudancas: oQueMudou(ficha, daqui) }
    expect(recuperar(ficha, guardada, AGORA)?.resources.pv.current).toBe(7)
    expect(recuperar(daqui, guardada, AGORA)).toBeNull()
    expect(recuperar(ficha, guardada, AGORA + 30 * 24 * 3600_000)).toBeNull()
  })

  it('o mestre mexeu depois: a Vida é a dele, e as notas daqui voltam', () => {
    const ficha = base()
    const daqui = mudar(ficha, (a) => ((a.resources.pv.current = 7), (a.info.name = 'Roberto')))
    const doMestre = mudar(ficha, (a) => (a.resources.pv.current = 2), '2026-12-29T01:10:00.000Z')
    const r = recuperar(doMestre, { quando: DEPOIS, mudancas: oQueMudou(ficha, daqui) }, AGORA)!
    expect([r.info.name, r.resources.pv.current]).toEqual(['Roberto', 2])
  })
})
