import { describe, expect, it } from 'vitest'
import { rolarAtaque } from '../dados'
import { acertou, danoQuePassa, defesaCom, escreverTipos, faltaTipo, lerTipos } from './acerto'

const alvo = (mais: Partial<Parameters<typeof danoQuePassa>[2]> = {}) => ({ resistencias: [], vulnerabilidades: [], imunidades: [], ...mais })
const p = (valor: number, tipo = '') => ({ valor, tipo })

describe('acertou ou errou', () => {
  it('igual à Defesa acerta; sem Defesa, não se sabe', () => {
    expect([16, 17, 18].map((ataque) => acertou({ ataque }, 17))).toEqual([false, true, true])
    expect(acertou({ ataque: 30 }, null)).toBeNull()
  })

  it('os tipos vão e voltam pelo detalhe da rolagem', () => {
    const partes = [p(14, 'Balístico'), p(6, 'Sangue'), p(2)]
    expect(lerTipos(`Ataque [9]+5 = 14 · Dano [6]+8 = 22${escreverTipos(partes)}`)).toEqual(partes)
    expect(escreverTipos([p(3)])).toBe('')
    expect(lerTipos('Ataque [9]+5 = 14 · Dano [6]+8 = 14')).toEqual([])
  })

  it('a rolagem separa o dano por tipo, e a soma é o total', () => {
    const r = rolarAtaque({ valorAtributoPericia: 2, bonusPericia: 5, ataqueBonus: 0, dano: '2d6', danoExtra: '1d4', valorAtributoDano: 3, margemCritico: 1, multiplicadorCritico: 2, tipoDano: 'Corte', danosAdicionais: [{ expressao: '1d8', tipo: 'Morte' }, { expressao: ' ', tipo: 'Fogo' }] })
    expect(r.partes.map((x) => x.tipo)).toEqual(['Corte', 'Morte'])
    expect(r.partes[0].valor + r.partes[1].valor).toBe(r.dano.total)
  })
})

describe('Defesa com condições', () => {
  const valor = (condicoes: string[], perto: boolean | null = null) => defesaCom(20, condicoes, perto).valor
  it('as iguais não somam: vale a pior', () => {
    expect([valor([]), valor(['vulneravel']), valor(['desprevenido', 'vulneravel']), valor(['indefeso', 'cego']), valor(['sangrando'])]).toEqual([20, 18, 15, 10, 20])
  })
  it('caído: pior de perto, melhor de longe, e sem saber a distância não muda', () => {
    expect([valor(['caido'], true), valor(['caido'], false), valor(['caido']), valor(['caido', 'desprevenido'], true), valor(['caido', 'desprevenido'], false)]).toEqual([15, 25, 20, 15, 20])
    expect(defesaCom(20, ['caido', 'vulneravel'], true)).toEqual({ valor: 15, motivos: ['−5, caído'] })
    expect(defesaCom(20, ['surpreendido'], null).motivos).toEqual(['−5, surpreendido'])
  })
})

describe('resistências', () => {
  it('cada uma desconta só do seu tipo, somando as partes iguais', () => {
    const a = alvo({ resistencias: ['Balístico 5', 'Sangue 10'] })
    expect(danoQuePassa(14, [p(14, 'Balístico')], a).valor).toBe(9)
    expect(danoQuePassa(20, [p(14, 'Balístico'), p(6, 'Sangue')], a)).toEqual({ valor: 9, motivos: ['−5 de balístico', '−6 de sangue'], fisico: 9 })
    expect(danoQuePassa(9, [p(4, 'Balístico'), p(5, 'Balístico')], a).valor).toBe(4)
    expect(danoQuePassa(14, [p(14, 'Corte')], a)).toEqual({ valor: 14, motivos: [], fisico: 14 })
    expect(danoQuePassa(20, [p(8, 'Corte'), p(12, 'Energia')], alvo()).fisico).toBe(8)
  })

  it('vulnerável sofre o dobro, e "Dano 20" vale para tudo', () => {
    expect(danoQuePassa(15, [p(15, 'Energia')], alvo({ vulnerabilidades: ['Energia'] })).valor).toBe(30)
    expect(danoQuePassa(30, [p(10, 'Corte'), p(20, 'Morte')], alvo({ resistencias: ['Dano 20'], vulnerabilidades: ['Morte'] })).valor).toBe(30)
    expect(danoQuePassa(12, [], alvo({ resistencias: ['Dano 20'] })).valor).toBe(0)
  })

  it('metade vem antes da resistência e não perde pontos', () => {
    expect(danoQuePassa(14, [p(14, 'Balístico')], alvo({ resistencias: ['Balístico 5'] }), true).valor).toBe(2)
    expect(danoQuePassa(10, [p(5, 'Corte'), p(5, 'Morte')], alvo(), true).valor).toBe(5)
  })

  it('imunidades como estão no catálogo', () => {
    const passa = (imunidade: string, tipo: string) => danoQuePassa(10, [p(10, tipo)], alvo({ imunidades: [imunidade] })).valor
    expect(['Dano', 'Dano balístico', 'De corte', 'Dano de Morte', 'Fogo'].map((x, i) => passa(x, ['Corte', 'Balístico', 'Corte', 'Morte', 'Fogo'][i]))).toEqual([0, 0, 0, 0, 0])
    expect([passa('Dano (exceto fogo)', 'Fogo'), passa('Dano (exceto fogo)', 'Corte')]).toEqual([10, 0])
    expect(['Efeitos de Morte', 'Condições', 'Atordoado', 'Condições de paralisia'].map((x) => passa(x, 'Morte'))).toEqual([10, 10, 10, 10])
  })

  it('tipos que não batem com o total não valem, e avisa quando falta o tipo', () => {
    const a = alvo({ resistencias: ['Corte 5'] })
    expect(danoQuePassa(20, [p(10, 'Corte')], a).valor).toBe(20)
    expect([faltaTipo([], a), faltaTipo([p(3, 'Corte')], a), faltaTipo([], alvo())]).toEqual([true, false, false])
  })
})
