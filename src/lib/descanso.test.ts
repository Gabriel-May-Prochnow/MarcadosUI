import { describe, expect, it } from 'vitest'
import { calcular } from './calculos'
import { ITENS } from './catalogo'
import { agenteSchema } from './esquema'
import { acoesDeFabricar, custoDoFarmaceutico, daParaFabricar, dtParaFabricar, novaFabricacao } from './fabricar'
import { resultadoDaFolga } from './folga'
import { bonusNoDano, bonusValeEm, contarAcoes, dadoDoBonus, ganhosDoInterludio, novoInterludio } from './interludio'

const agente = (titulos: string[] = [], mais = {}) => agenteSchema.parse({ nex: 50, attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 2, VIG: 2 }, abilities: titulos.map((title, i) => ({ id: `h${i}`, title })), ...mais })
const item = (id: string) => ITENS.find((i) => i.id === id)!

describe('dados dos bônus guardados', () => {
  it('as habilidades de leitura e exercício mudam o dado', () => {
    expect(dadoDoBonus(agente(), 'reading')).toBe('1d6')
    expect(dadoDoBonus(agente(['Absorver Conhecimento']), 'reading')).toBe('1d8')
    expect(dadoDoBonus(agente(['Leitor Contumaz', 'Absorver Conhecimento', 'O Inteligentão']), 'reading', 1)).toBe('3d10')
    expect(dadoDoBonus(agente(['Treinamento Militarizado']), 'exercise')).toBe('1d8')
  })
  it('Leitor Contumaz vale em qualquer teste; Militarizado e tática valem no dano', () => {
    expect(bonusValeEm(agente(), 'reading', 'FOR')).toBe(false)
    expect(bonusValeEm(agente(['Leitor Contumaz']), 'reading', 'FOR')).toBe(true)
    expect([bonusNoDano(agente(), 'exercise'), bonusNoDano(agente(['Treinamento Militarizado']), 'exercise'), bonusNoDano(agente(), 'tactics')]).toEqual([false, true, true])
  })
})

describe('interlúdio com habilidades', () => {
  const com = (m: object) => ({ ...novoInterludio(), ...m })
  it('meditar dá o dobro do limite, o drone soma 2 e o notebook, 1', () => {
    expect(ganhosDoInterludio(com({ meditar: true }), 7).pe).toBe(14)
    expect(ganhosDoInterludio(com({ meditar: true, descanso: 'precaria' }), 7).pe).toBe(7)
    expect(ganhosDoInterludio(com({ dormir: true, drone: true }), 7)).toMatchObject({ pv: 9, pe: 9 })
    expect(ganhosDoInterludio(com({ relaxar: true }), 7, false, true).san).toBe(9)
  })
  it('com Gororoba, comer não gasta ação', () => {
    expect(contarAcoes(com({ alimentar: true, dormir: true }), agente())).toBe(2)
    expect(contarAcoes(com({ alimentar: true, dormir: true }), agente(['Gororoba']))).toBe(1)
  })
  it('o manual treina a perícia; aprimorado, soma mais 5; o lazer muda o PE', () => {
    const pericia = (r: object, skills = {}) => calcular(agente([], { restBonuses: r, skills })).pericias.medicina.bonus
    expect(pericia({ manual: 'medicina' })).toBe(5)
    expect(pericia({ manual: 'medicina', manualPlus: true })).toBe(10)
    expect(pericia({ manual: 'medicina' }, { medicina: { training: 10 } })).toBe(10)
    expect(calcular(agente([], { restBonuses: { leisure: -3 } })).pe.max).toBe(calcular(agente()).pe.max - 3)
  })
})

describe('fabricar', () => {
  it('DT por categoria, improvisado com 5 a menos', () => {
    expect([0, 1, 2, 3, 4].map((categoria) => dtParaFabricar({ categoria, improvisado: false }))).toEqual([15, 20, 25, 30, 35])
    expect(dtParaFabricar({ categoria: 1, improvisado: true })).toBe(15)
    expect(custoDoFarmaceutico({ categoria: 1 })).toBe(4)
  })
  it('nada paranormal, e consumível leva uma ação', () => {
    expect(ITENS.filter(daParaFabricar).some((i) => i.elemento || i.tipo === 'amaldicoado')).toBe(false)
    const lista = (a = agente()) => [item('granada-de-fragmentacao'), item('cicatrizante'), item('taser')].map((i) => novaFabricacao(a, i))
    expect(acoesDeFabricar(agente(), lista())).toBe(4)
    expect(acoesDeFabricar(agente(['Fabricação Própria']), lista())).toBe(2)
    const f = agente(['Farmacêutico de Campo'])
    expect(acoesDeFabricar(f, lista(f))).toBe(3)
  })
})

describe('folga', () => {
  const t = (total: number, natural = 10) => ({ total, natural })
  it('cada interesse rende o seu, e um 20 melhora', () => {
    expect(resultadoDaFolga('relacionamento', [t(20), t(25)], 5).dados).toBe(1)
    expect(resultadoDaFolga('relacionamento', [t(20), t(25, 20)], 5).dados).toBe(3)
    expect(resultadoDaFolga('relacionamento', [t(20, 20), t(10)], 5).dados).toBe(0)
    expect(resultadoDaFolga('relacionamento', [t(9), t(10)], 5).problema).toBe(true)
    expect(resultadoDaFolga('trabalho', [t(20), t(25, 20)], 5).texto).toContain('categoria II')
    expect([[t(20), t(20)], [t(20, 20), t(20)], [t(1), t(1)]].map((x) => resultadoDaFolga('lazer', x, 5).pe)).toEqual([2, 5, -5])
  })
})
