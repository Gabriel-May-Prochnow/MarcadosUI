import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { novoItem } from './esquema'
import { bonusValeEm, contarAcoes, ganhosDoInterludio, itensQueAtrapalham, limiteDoBonus, novoInterludio, recuperar, type Interludio } from './interludio'

const com = (mudancas: Partial<Interludio>) => ({ ...novoInterludio(), ...mudancas })

describe('interlúdio', () => {
  it('dormir recupera PV e PE conforme o limite de PE e a qualidade do descanso', () => {
    const pvPe = (descanso: Interludio['descanso']) => {
      const g = ganhosDoInterludio(com({ dormir: true, descanso }), 7)
      return [g.pv, g.pe]
    }
    expect(pvPe('normal')).toEqual([7, 7])
    expect(pvPe('precaria')).toEqual([3, 3])
    expect(pvPe('confortavel')).toEqual([14, 14])
    expect(pvPe('luxuosa')).toEqual([21, 21])
  })

  it('sem dormir nem relaxar, nada se recupera', () => {
    expect(ganhosDoInterludio(com({ alimentar: true, exercitar: 1 }), 7)).toEqual({ pv: 0, pe: 0, san: 0, pd: 0, temporarios: 0, revisar: 0 })
  })

  it('com Determinação, dormir só recupera PV, relaxar recupera PD e o prato favorito dá temporários', () => {
    const tudo = com({ dormir: true, relaxar: true, juntos: 3, alimentar: true, prato: 'favorito', segundoPrato: 'energetico' })
    expect(ganhosDoInterludio(tudo, 7, true)).toEqual({ pv: 7, pe: 0, san: 0, pd: 10, temporarios: 2, revisar: 0 })
    expect(ganhosDoInterludio(com({ relaxar: true, descanso: 'confortavel' }), 7, true).pd).toBe(15)
  })

  it('relaxar conta quem relaxa junto, com a própria pessoa', () => {
    expect(ganhosDoInterludio(com({ relaxar: true }), 7).san).toBe(8)
    expect(ganhosDoInterludio(com({ relaxar: true, juntos: 4, descanso: 'confortavel' }), 7).san).toBe(18)
  })

  it('o prato melhora a outra ação, e só conta com a ação Alimentar-se', () => {
    const base = { dormir: true, alimentar: true, descanso: 'confortavel' } as const
    expect(ganhosDoInterludio(com({ ...base, prato: 'nutritivo' }), 7)).toMatchObject({ pv: 21, pe: 14 })
    expect(ganhosDoInterludio(com({ ...base, prato: 'energetico' }), 7)).toMatchObject({ pv: 14, pe: 21 })
    expect(ganhosDoInterludio(com({ ...base, alimentar: false, prato: 'nutritivo' }), 7).pv).toBe(14)
    expect(ganhosDoInterludio(com({ relaxar: true, alimentar: true, prato: 'favorito' }), 7).san).toBe(10)
    expect(ganhosDoInterludio(com({ alimentar: true, prato: 'rapido', revisar: ['investigacao'] }), 7).revisar).toBe(5)
  })

  it('o mesmo prato duas vezes acumula; Cuidados Prolongados dobra os PV', () => {
    expect(ganhosDoInterludio(com({ dormir: true, alimentar: true, prato: 'nutritivo', segundoPrato: 'nutritivo' }), 7).pv).toBe(21)
    expect(ganhosDoInterludio(com({ dormir: true, cuidados: true }), 7)).toMatchObject({ pv: 14, pe: 7 })
  })

  it('conta cada ação', () => {
    expect(contarAcoes(novoInterludio())).toBe(0)
    expect(contarAcoes(com({ dormir: true, exercitar: 1 }))).toBe(2)
    expect(contarAcoes(com({ alimentar: true, segundoPrato: 'rapido', ler: 2, revisar: ['ocultismo'], manutencao: 1 }))).toBe(5)
  })

  it('não passa do máximo nem tira pontos temporários', () => {
    expect(recuperar(10, 7, 40)).toBe(17)
    expect(recuperar(38, 7, 40)).toBe(40)
    expect(recuperar(45, 7, 40)).toBe(45)
  })

  it('cada bônus vale nos atributos dele, até o limite de Vigor ou Intelecto', () => {
    expect((['AGI', 'FOR', 'VIG', 'INT', 'PRE'] as const).map((a) => bonusValeEm(criarAgente(), 'exercise', a))).toEqual([true, true, true, false, false])
    expect((['AGI', 'FOR', 'VIG', 'INT', 'PRE'] as const).map((a) => bonusValeEm(criarAgente(), 'reading', a))).toEqual([false, false, false, true, true])
    const a = criarAgente()
    a.attributes.VIG = 3
    a.attributes.INT = 0
    expect([limiteDoBonus(a, 'exercise'), limiteDoBonus(a, 'reading')]).toEqual([3, 0])
  })

  it('lembra dos itens que atrapalham o descanso', () => {
    const a = criarAgente()
    expect(itensQueAtrapalham(a)).toEqual([])
    a.inventory.items.push({ ...novoItem(), catalogId: 'dedo-decepado' })
    expect(itensQueAtrapalham(a)).toHaveLength(1)
  })
})
