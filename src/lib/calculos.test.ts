import { describe, expect, it } from 'vitest'
import { agenteSchema } from './esquema'
import { calcular, cargaMaxima, limitesDaPatente, nivelDoNex } from './calculos'

// Agente de conferência: números batem com a ficha estudada no Contexto.md (seção 4).
const ocultista = agenteSchema.parse({
  info: { classCalc: 'Ocultista' },
  attributes: { AGI: 0, FOR: 9, INT: 3, PRE: 2, VIG: 3 },
  nex: 70,
  skills: {
    vontade: { training: 15, other: 10 },
    ocultismo: { training: 15, other: 4 },
    fortitude: { training: 15 },
    reflexos: { training: 0, other: -5 },
  },
  abilities: [{ title: 'Poder de sangue', automation: [{ target: 'pv.max', perNex: 2 }] }],
  inventory: {
    rank: 'Oficial de operações',
    items: [
      { name: 'Machado', spaces: 2, category: 1 },
      { name: 'Granada', spaces: 1, qty: 3, category: 'II' },
      { name: 'Mochila', spaces: 30, category: 0 },
    ],
  },
})

describe('nível pelo NEX', () => {
  it('converte NEX em nível', () => {
    expect(nivelDoNex(5)).toBe(1)
    expect(nivelDoNex(70)).toBe(14)
    expect(nivelDoNex(95)).toBe(19)
    expect(nivelDoNex(99)).toBe(20)
  })
})

describe('cálculos da ficha de conferência', () => {
  const c = calcular(ocultista)

  it('PV com automação de +2 por NEX = 108', () => {
    expect(c.pv.calculado).toBe(108)
    expect(c.pv.max).toBe(108)
    expect(c.pv.manual).toBe(false)
  })

  it('SAN = 85', () => {
    expect(c.san.max).toBe(85)
  })

  it('PE pela classe: (4 + PRE) + 13 × (4 + PRE)', () => {
    expect(c.pe.max).toBe(6 + 13 * 6)
  })

  it('PE por turno (limite) = NEX / 5', () => {
    expect(c.limitePe).toBe(14)
  })

  it('bônus de perícia = treino + outros', () => {
    expect(c.pericias.vontade.bonus).toBe(25)
    expect(c.pericias.ocultismo.bonus).toBe(19)
    expect(c.pericias.ocultismo.valorAtributo).toBe(3)
  })

  it('defesa, bloqueio e esquiva', () => {
    expect(c.defesa).toBe(10)
    expect(c.bloqueio).toBe(15)
    expect(c.esquiva).toBe(0)
  })

  it('carga: máximo FOR × 5 e atual = espaços × quantidade', () => {
    expect(c.cargaMax).toBe(45)
    expect(c.cargaAtual).toBe(2 + 3 + 30)
    expect(c.sobrecarregado).toBe(false)
  })

  it('conta itens por categoria (aceita algarismo romano)', () => {
    expect(c.itensPorCategoria).toEqual([1, 3, 0, 0])
  })

  it('DT de rituais = 10 + limite de PE + PRE', () => {
    expect(c.dtRituais).toBe(10 + 14 + 2)
  })
})

describe('overrides e regras auxiliares', () => {
  it('o máximo de PD vem da classe, da Presença e do NEX, sem os bônus de Sanidade', () => {
    const pd = (classCalc: string) => calcular(agenteSchema.parse({ nex: 50, info: { classCalc }, attributes: { PRE: 2 }, optionalRules: { determination: true } })).pd.max
    // NEX 50% = nível 10: inicial + Presença, e mais (por NEX + Presença) em cada um dos outros nove.
    expect(['Combatente', 'Especialista', 'Ocultista'].map(pd)).toEqual([53, 64, 75])
  })

  it('máximo manual substitui o calculado', () => {
    const a = agenteSchema.parse({ resources: { pe: { maxOverride: 182 } } })
    const c = calcular(a)
    expect(c.pe.max).toBe(182)
    expect(c.pe.manual).toBe(true)
  })

  it('DT de rituais manual', () => {
    const c = calcular(agenteSchema.parse({ rituals: { dt: 30 } }))
    expect(c.dtRituais).toBe(30)
  })

  it('carga máxima mínima de 2 com FOR 0', () => {
    expect(cargaMaxima(0)).toBe(2)
    expect(cargaMaxima(3)).toBe(15)
  })

  it('deslocamento em quadrados', () => {
    const c = calcular(agenteSchema.parse({ movement: { meters: 9 } }))
    expect(c.deslocamentoQuadrados).toBe(6)
  })

  it('limites por patente', () => {
    expect(limitesDaPatente('Oficial de operações')).toEqual([3, 3, 2, 1])
    expect(limitesDaPatente('Mundano')).toBeNull()
  })

  it('Combatente NEX 5% com VIG 2 e PRE 1', () => {
    const c = calcular(
      agenteSchema.parse({ info: { classCalc: 'Combatente' }, attributes: { VIG: 2, PRE: 1 }, nex: 5 }),
    )
    expect(c.pv.max).toBe(22)
    expect(c.pe.max).toBe(3)
    expect(c.san.max).toBe(12)
  })

  describe('classes do Homebrews 1.1', () => {
    const agente = (classCalc: string, nex: number) =>
      calcular(agenteSchema.parse({ info: { classCalc }, attributes: { VIG: 2, PRE: 3 }, nex }))

    it.each([
      // [classe, NEX, PV, PE, SAN]
      ['Arcano', 5, 19, 6, 16],
      ['Arcano', 10, 25, 11, 20],
      ['Arcano', 50, 73, 51, 52],
      ['Arcano', 99, 133, 101, 92],
      ['Holista', 5, 16, 6, 18],
      ['Holista', 10, 21, 12, 22],
      ['Holista', 50, 61, 60, 54],
      ['Holista', 99, 111, 120, 94],
    ] as const)('%s NEX %i%%: PV %i, PE %i, SAN %i', (classe, nex, pv, pe, san) => {
      const c = agente(classe, nex)
      expect(c.pv.max).toBe(pv)
      expect(c.pe.max).toBe(pe)
      expect(c.san.max).toBe(san)
    })
  })
})
