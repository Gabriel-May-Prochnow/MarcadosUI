import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { CONDICOES } from './condicoes'
import { rolarExpressao } from './dados'
import { PERIGOS, dadosDaQueda, dtDoPerigo, enfrentar, resumoDoPerigo, type PerigoNaFicha } from './perigos'

const tres = () => 3
const chaves = new Set<string>(CONDICOES.map((c) => c.chave))

describe('perigos', () => {
  it('a tabela só usa condições e dados que existem', () => {
    for (const [chave, p] of Object.entries(PERIGOS)) {
      expect(!!p.pericia, chave).toBe(p.dt !== undefined)
      for (const g of [...p.falha, ...(p.passa && p.passa !== 'metade' ? [p.passa] : [])]) {
        for (const c of g.condicoes ?? []) expect(chaves.has(c), `${chave}: ${c}`).toBe(true)
        for (const d of [g.dano, g.dura]) if (d) expect(() => rolarExpressao(d)).not.toThrow()
      }
      if (p.grupo === 'doenca') expect(p.falha).toHaveLength(3)
    }
  })

  it('veneno por rodada: conta as rodadas e pede o teste em cada uma', () => {
    const um = enfrentar('estricnina', undefined, false, tres)
    expect(um.golpe?.dano).toBe('2d12')
    expect(um.fica?.left).toBe(2)
    const dois = enfrentar('estricnina', um.fica!, true, tres)
    expect(dois).toMatchObject({ metade: true, golpe: { dano: '2d12' } })
    expect(enfrentar('estricnina', dois.fica!, false, tres).fica).toBeNull()
  })

  it('ricina: o primeiro teste decide, e quem falha só para com a cura', () => {
    const mal = enfrentar('ricina', undefined, false, tres).fica!
    expect(mal.left).toBeNull()
    expect(dtDoPerigo('ricina', mal)).toBeNull()
    expect(enfrentar('ricina', mal, false, tres).golpe?.dano).toBe('4d6')
    const bem = enfrentar('ricina', undefined, true, tres).fica!
    expect(bem.left).toBe(2)
    expect(enfrentar('ricina', bem, false, tres).golpe?.dano).toBe('2d6')
  })

  it('doença: piora a cada falha e só cura com dois testes seguidos', () => {
    expect(enfrentar('febre-hemorragica', undefined, true, tres)).toMatchObject({ curou: true, fica: null })
    const um = { ...enfrentar('febre-hemorragica', undefined, false, tres).fica!, conditions: ['fraco'] }
    expect(um.stage).toBe(1)
    const passou = enfrentar('febre-hemorragica', um, true, tres).fica!
    expect(passou.passes).toBe(1)
    const pior = enfrentar('febre-hemorragica', passou, false, tres)
    expect(pior).toMatchObject({ saem: ['fraco'], golpe: { condicoes: ['debilitado'] }, fica: { stage: 2, passes: 0 } })
    const a = enfrentar('febre-hemorragica', pior.fica!, true, tres).fica!
    expect(enfrentar('febre-hemorragica', a, true, tres)).toMatchObject({ curou: true, fica: null })
  })

  it('doença muda os números da ficha, também com o máximo escrito à mão', () => {
    const a = criarAgente({ attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 1, VIG: 1 } })
    const doente = (key: string, stage: number, lost = 0): PerigoNaFicha => ({ key, stage, lost, tests: 1, passes: 0, left: null, conditions: [] })
    a.hazards = [doente('putrefacao-acelerada', 2), doente('mente-embaralhada', 1), doente('infecticidio', 1, 9)]
    a.resources.pv.maxOverride = 40
    const c = calcular(a)
    expect([c.atributos.VIG, c.atributos.INT, c.pv.max]).toEqual([0, 1, 31])
    expect(resumoDoPerigo(a.hazards[2])).toContain('−9 de Vida máxima')
  })

  it('fome: a DT sobe e cada falha pesa mais', () => {
    expect(dtDoPerigo('fome')).toBe(15)
    const um = enfrentar('fome', undefined, false, tres).fica!
    expect(dtDoPerigo('fome', um)).toBe(16)
    expect(enfrentar('fome', { ...um, conditions: ['fraco'] }, false, tres)).toMatchObject({ golpe: { condicoes: ['debilitado'] }, saem: ['fraco'] })
    expect(enfrentar('fome', um, true, tres)).toMatchObject({ golpe: null, fica: { stage: 1, tests: 2 } })
  })

  it('fumaça: só duas falhas seguidas tiram Vida', () => {
    const um = enfrentar('fumaca', undefined, false, tres)
    expect(um.golpe?.dano).toBeUndefined()
    expect(enfrentar('fumaca', um.fica!, false, tres).golpe?.dano).toBe('1d6')
    const passou = enfrentar('fumaca', um.fica!, true, tres).fica!
    expect(enfrentar('fumaca', passou, false, tres).golpe?.dano).toBeUndefined()
  })

  it('queda', () => {
    expect([dadosDaQueda(3, false), dadosDaQueda(100, false), dadosDaQueda(9, true), dadosDaQueda(4, true)]).toEqual([2, 40, 2, 0])
  })
})
