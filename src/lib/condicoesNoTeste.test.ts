import { describe, expect, it } from 'vitest'
import { CONDICOES } from './condicoes'
import { descontosDasCondicoes, resumoDaCondicao, somaDosDescontos, type TesteComCondicao } from './condicoesNoTeste'

const soma = (c: string[], t: TesteComCondicao, fora?: string[]) => somaDosDescontos(descontosDasCondicoes(c, t, fora))

describe('condições nos testes', () => {
  it('cada uma só nos testes em que pesa', () => {
    expect(soma(['abalado'], { atributo: 'INT' })).toBe(-1)
    expect(soma(['apavorado'], { atributo: 'INT', pericia: 'ocultismo' })).toBe(-2)
    expect(soma(['fraco'], { atributo: 'FOR', pericia: 'atletismo' })).toBe(-1)
    expect(soma(['fraco'], { atributo: 'INT', pericia: 'ocultismo' })).toBe(0)
    expect(soma(['frustrado'], { atributo: 'PRE', pericia: 'vontade' })).toBe(-1)
    expect(soma(['desprevenido'], { atributo: 'AGI', pericia: 'reflexos' })).toBe(-1)
    expect(soma(['caido'], { atributo: 'FOR', pericia: 'luta', ataque: 'perto' })).toBe(-2)
    expect(soma(['caido'], { atributo: 'AGI', pericia: 'pontaria', ataque: 'longe' })).toBe(0)
  })
  it('do mesmo grupo vale a pior; de grupos diferentes, somam', () => {
    expect(descontosDasCondicoes(['fraco', 'exausto', 'fatigado'], { atributo: 'VIG', pericia: 'fortitude' })).toEqual([{ chave: 'exausto', dados: -2 }])
    expect(soma(['abalado', 'fraco'], { atributo: 'VIG', pericia: 'fortitude' })).toBe(-2)
  })
  it('desligar uma deixa a outra do grupo valer', () => {
    expect(soma(['fraco', 'exausto'], { atributo: 'FOR' }, ['exausto'])).toBe(-1)
    expect(soma(['abalado'], { atributo: 'FOR' }, ['abalado'])).toBe(0)
  })
  it('toda condição que pesa tem resumo e existe na lista', () => {
    const chaves = new Set(CONDICOES.map((c) => c.chave as string))
    const testes: TesteComCondicao[] = ['reflexos', 'luta', 'percepcao', 'iniciativa', 'vontade'].flatMap((pericia) => [{ atributo: 'AGI' as const, pericia }, { atributo: 'PRE' as const, pericia, ataque: 'perto' as const }])
    for (const { chave } of CONDICOES) if (testes.some((t) => soma([chave], t))) expect(resumoDaCondicao(chave), chave).not.toBe('')
    for (const c of ['abalado', 'alquebrado', 'surdo']) expect(chaves.has(c)).toBe(true)
  })
})
