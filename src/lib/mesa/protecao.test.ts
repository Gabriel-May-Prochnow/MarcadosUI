import { describe, expect, it } from 'vitest'
import { comCobertura, contaDaCamuflagem, dtDoDanoMassivo, naoViu, type Protecao } from './protecao'

const com = (camuflagem: Protecao['camuflagem']): Protecao => ({ cobertura: false, camuflagem })

describe('cobertura e camuflagem', () => {
  it('a cobertura soma 5 na Defesa', () => {
    expect(comCobertura({ valor: 15, motivos: ['a'] }, { cobertura: true, camuflagem: 0 })).toEqual({ valor: 20, motivos: ['a', '+5, cobertura'] })
    expect(comCobertura({ valor: 15, motivos: [] }, com(50)).valor).toBe(15)
  })
  it('o d10 falha com 1 ou 2, ou de 1 a 5 na total', () => {
    const falham = (p: Protecao) => Array.from({ length: 10 }, (_, i) => i + 1).filter((d) => naoViu(p, d))
    expect(falham(com(0))).toEqual([])
    expect(falham(com(20))).toEqual([1, 2])
    expect(falham(com(50))).toEqual([1, 2, 3, 4, 5])
  })
  it('diz o que o d10 fez', () => {
    expect(contaDaCamuflagem(com(0), 1)).toBe('')
    expect(contaDaCamuflagem(com(20), 2)).toBe('Camuflagem: 2 no d10, errou')
    expect(contaDaCamuflagem(com(50), 6)).toBe('Camuflagem total: 6 no d10, não atrapalhou')
  })
})

describe('dano massivo', () => {
  it('só a partir da metade da Vida total, e sem cair', () => {
    expect(dtDoDanoMassivo(41, 20, 21)).toBeNull()
    expect(dtDoDanoMassivo(41, 21, 20)).toBe(19)
    expect(dtDoDanoMassivo(40, 20, 0)).toBeNull()
    expect(dtDoDanoMassivo(0, 5, 1)).toBeNull()
  })
  it('a DT sobe 2 a cada 10 de dano', () => expect([9, 10, 19, 35].map((d) => dtDoDanoMassivo(18, d, 1))).toEqual([15, 17, 17, 21]))
})
