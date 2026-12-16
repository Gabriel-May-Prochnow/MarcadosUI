import { describe, expect, it } from 'vitest'
import { agenteSchema } from './esquema'
import { calcular } from './calculos'
import { ajustarAtual, resumoEscudo } from './escudo'

describe('Escudo do Mestre', () => {
  it('resume os recursos com o máximo calculado e as defesas', () => {
    const agente = agenteSchema.parse({
      info: { name: 'Roberto', classCalc: 'Combatente' },
      nex: 10,
      resources: { pv: { current: 7 } },
    })
    const calc = calcular(agente)
    const r = resumoEscudo(agente)
    expect(r.nome).toBe('Roberto')
    expect(r.recursos.map((x) => x.rotulo)).toEqual(['PV', 'SAN', 'PE'])
    expect(r.recursos[0]).toMatchObject({ atual: 7, max: calc.pv.max })
    expect(r.defesa).toBe(calc.defesa)
    expect(r.esquiva).toBe(calc.esquiva)
  })

  it('com Determinação mostra PV e PD', () => {
    const agente = agenteSchema.parse({ optionalRules: { determination: true } })
    expect(resumoEscudo(agente).recursos.map((x) => x.rotulo)).toEqual(['PV', 'PD'])
  })

  it('junta as resistências do texto e as vindas do C.R.I.S.', () => {
    const agente = agenteSchema.parse({
      resistances: 'Balístico 5',
      extras: { resistencias: { Sangue: 10, Morte: 0 }, imunidades: ['Medo'], vulnerabilidades: [] },
    })
    expect(resumoEscudo(agente).resistencias).toEqual(['Balístico 5', 'Sangue 10', 'Imune: Medo'])
  })

  it('condições e marcas', () => {
    const agente = agenteSchema.parse({ conditions: { dying: true, deathMarks: [true, true, false] } })
    const r = resumoEscudo(agente)
    expect(r.morrendo).toBe(true)
    expect(r.marcasMorte).toBe(2)
    expect(r.enlouquecendo).toBe(false)
  })

  it('ajuste do mestre fica entre 0 e o máximo', () => {
    expect(ajustarAtual(5, -10, 20)).toBe(0)
    expect(ajustarAtual(18, 5, 20)).toBe(20)
    expect(ajustarAtual(10, -1, 20)).toBe(9)
  })
})
