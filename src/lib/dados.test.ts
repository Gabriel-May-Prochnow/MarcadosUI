import { describe, expect, it } from 'vitest'
import {
  ErroExpressao,
  formatarDetalhe,
  lerExpressao,
  rolarAtaque,
  rolarExpressao,
  rolarTeste,
  type Aleatorio,
} from './dados'

/** Gera um aleatório que devolve os valores de dado indicados, em ordem. */
function sequencia(lados: number, ...valores: number[]): Aleatorio {
  let i = 0
  return () => {
    const v = valores[i++ % valores.length]
    return (v - 1 + 0.5) / lados
  }
}

describe('leitura de expressões', () => {
  it('aceita formatos comuns', () => {
    expect(lerExpressao('2d6+3')).toHaveLength(2)
    expect(lerExpressao('d20')).toEqual([{ sinal: 1, tipo: 'dado', quantidade: 1, lados: 20 }])
    expect(lerExpressao(' 1d8 + 1d6 - 2 ')).toHaveLength(3)
    expect(lerExpressao('3D8')).toHaveLength(1)
  })

  it('recusa expressões inválidas', () => {
    expect(() => lerExpressao('')).toThrow(ErroExpressao)
    expect(() => lerExpressao('2d')).toThrow(ErroExpressao)
    expect(() => lerExpressao('abc')).toThrow(ErroExpressao)
    expect(() => lerExpressao('2d6 3')).toThrow(ErroExpressao)
    expect(() => lerExpressao('1000d6')).toThrow(ErroExpressao)
  })
})

describe('rolagem de expressão', () => {
  it('soma dados e modificador', () => {
    const r = rolarExpressao('2d6+3', { aleatorio: sequencia(6, 4, 2) })
    expect(r.total).toBe(9)
    expect(r.detalhe).toBe('[4, 2]+3 = 9')
  })

  it('subtrai termos negativos', () => {
    const r = rolarExpressao('1d6-1d6-1', { aleatorio: sequencia(6, 5, 2) })
    expect(r.total).toBe(2)
  })

  it('multiplicador de crítico multiplica só os dados', () => {
    const r = rolarExpressao('1d12+2', { multiplicador: 2, bonus: 3, aleatorio: sequencia(12, 6, 6) })
    expect(r.dados).toHaveLength(2)
    expect(r.total).toBe(6 + 6 + 2 + 3)
  })
})

describe('teste de perícia', () => {
  it('rola tantos d20 quanto o atributo e mantém o maior', () => {
    const r = rolarTeste(3, 19, sequencia(20, 9, 19, 8))
    expect(r.natural).toBe(19)
    expect(r.total).toBe(38)
    expect(r.detalhe).toBe('[9d, 19, 8d]+19 = 38')
  })

  it('atributo 0 rola 2d20 e mantém o menor', () => {
    const r = rolarTeste(0, 5, sequencia(20, 15, 4))
    expect(r.dados).toHaveLength(2)
    expect(r.natural).toBe(4)
    expect(r.total).toBe(9)
  })

  it('formata modificador negativo e zero', () => {
    expect(formatarDetalhe([{ valor: 10, lados: 20, mantido: true }], -5, 5)).toBe('[10]-5 = 5')
    expect(formatarDetalhe([{ valor: 10, lados: 20, mantido: true }], 0, 10)).toBe('[10] = 10')
  })
})

describe('ataque', () => {
  const base = {
    valorAtributoPericia: 1,
    bonusPericia: 5,
    ataqueBonus: 2,
    dano: '1d12',
    valorAtributoDano: 3,
    margemCritico: 19,
    multiplicadorCritico: 3,
  }

  it('acerto normal', () => {
    const r = rolarAtaque(base, sequencia(20, 10, 1))
    expect(r.critico).toBe(false)
    expect(r.ataque.total).toBe(17)
    expect(r.dano.dados).toHaveLength(1)
  })

  it('crítico pela margem multiplica os dados de dano', () => {
    const r = rolarAtaque(base, sequencia(20, 19))
    expect(r.critico).toBe(true)
    expect(r.dano.dados).toHaveLength(3)
  })

  it('dano extra é somado', () => {
    const r = rolarAtaque({ ...base, danoExtra: '1d6' }, sequencia(20, 10))
    expect(r.dano.dados).toHaveLength(2)
    const r2 = rolarAtaque({ ...base, danoExtra: '+2' }, sequencia(20, 10))
    expect(r2.dano.modificador).toBe(5)
  })

  it('danos adicionais somam mas não multiplicam no crítico', () => {
    const r = rolarAtaque({ ...base, danosAdicionais: ['2d6', '0', ''] }, sequencia(20, 19))
    expect(r.critico).toBe(true)
    // 3 dados do crítico (1d12 x3) + 2 do adicional
    expect(r.dano.dados).toHaveLength(5)
    expect(r.dano.total).toBe(r.dano.dados.reduce((s, d) => s + d.valor, 0) + 3)
  })
})
