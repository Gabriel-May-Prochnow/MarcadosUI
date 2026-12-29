import { describe, expect, it } from 'vitest'
import type { Rolagem } from '../armazenamento'
import { AMEACAS } from '../catalogo/ameacas'
import { expressaoValida } from '../dados'
import { agenteSchema } from '../esquema'
import { criaturaVazia } from './criatura'
import { abaloDaPerda, dadosContraMedo, danoDaLinha, danoParaPD, juntarPresencas, perdaMental, presencaDoToken, resistenciaMental, rotuloDaPresenca, ultimaPresenca } from './presenca'

const p = (vd: number, dt: number, dano: string) => ({ vd, dt, dano, nexImune: 30 })

describe('Presença Perturbadora', () => {
  it('vem do catálogo pela ameaça do token', () => {
    expect(presencaDoToken({ nome: '', ameaca: 'zumbi-de-sangue', criatura: null }, AMEACAS)).toEqual({ dt: 15, dano: '2d6', nexImune: 25, vd: 20 })
    expect(presencaDoToken({ nome: '', ameaca: null, criatura: null }, AMEACAS)).toBeNull()
    expect(presencaDoToken({ nome: '', ameaca: AMEACAS.find((a) => !a.presenca)!.id, criatura: null }, AMEACAS)).toBeNull()
  })

  it('vale para as criaturas do mestre, com ou sem VD', () => {
    const presenca = { dt: 22, dano: '4d6', nexImune: 60 }
    const token = (vd: number | null) => ({ nome: 'Eco', ameaca: null, criatura: { ...criaturaVazia(), vd, presenca } })
    expect(presencaDoToken(token(140), [])).toEqual({ ...presenca, vd: 140 })
    expect(presencaDoToken(token(null), [])).toEqual({ ...presenca, vd: 0 })
    expect(presencaDoToken({ nome: 'Eco', ameaca: null, criatura: criaturaVazia() }, [])).toBeNull()
  })

  it('com várias criaturas vale a de VD mais alto, com +1d6 por criatura a mais', () => {
    expect(juntarPresencas([])).toBeNull()
    expect(juntarPresencas([p(20, 15, '2d6')])).toMatchObject({ dt: 15, dano: '2d6', qual: 0 })
    const tres = juntarPresencas([p(20, 15, '2d6'), p(140, 25, '4d8'), p(20, 15, '2d6')])!
    expect(tres).toMatchObject({ dt: 25, dano: '4d8+2d6', qual: 1 })
    expect(expressaoValida(tres.dano)).toBe(true)
  })

  it('quem falha perde tudo, quem passa perde metade para baixo', () => {
    expect(perdaMental(9, false)).toBe(9)
    expect(perdaMental(9, true)).toBe(4)
    expect(perdaMental(9, false, 5)).toBe(4)
    expect(perdaMental(9, true, 5)).toBe(0)
    expect(perdaMental(9, false, Infinity)).toBe(0)
  })

  it('lê a resistência a dano mental da ficha', () => {
    const de = (a: object) => resistenciaMental({ extras: {}, resistances: '', inventory: agenteSchema.parse({}).inventory, ...a })
    expect(de({})).toBe(0)
    expect(de({ extras: { resistencias: { mental: 5, fogo: 10 } } })).toBe(5)
    expect(de({ resistances: 'Balístico 2, Mental 10' })).toBe(10)
    expect(de({ resistances: 'Elemental 10' })).toBe(0)
    expect(de({ extras: { imunidades: ['Mental'] } })).toBe(Infinity)
  })

  it('conta a resistência mental dos itens, sem somar a mesma duas vezes', () => {
    const com = (item: object, resistances = '') => resistenciaMental(agenteSchema.parse({ resistances, inventory: { items: [{ name: 'Vestimenta', ...item }] } }))
    const maldicao = (m: object) => com({ mods: [{ kind: 'maldicao', ...m }] })
    expect(maldicao({ name: 'Escudo Mental', catalogId: 'acessorio-escudo-mental', description: 'Resistência mental 10' })).toBe(10)
    expect(maldicao({ name: 'escudo mental' })).toBe(10)
    expect(maldicao({ name: 'Resistência Mental' })).toBe(10)
    expect(maldicao({ name: 'Resistência Mental 5' })).toBe(5)
    expect(maldicao({ name: 'Outra', description: 'Você recebe resistência a dano mental 15.' })).toBe(15)
    expect(maldicao({ name: 'Outra', description: 'Dá 5 de resistência mental.' })).toBe(5)
    expect(com({ description: 'Resistência Mental: 10' }, 'Mental 10')).toBe(10)
    // Nada disto é resistência mental de quem usa.
    expect(maldicao({ name: 'Proteção Elemental', description: 'Resistência 10 contra um elemento' })).toBe(0)
    expect(maldicao({ name: 'Outra', description: 'Causa 10 de dano mental.' })).toBe(0)
    expect(maldicao({ name: 'Outra', description: 'Gaste 2 PE para receber resistência mental 10.' })).toBe(0)
  })

  it('com Determinação, os dados descem um passo e caem à metade, para cima', () => {
    expect(['9d8', '8d6', '3d6', '1d6', '2d4', 'd8'].map(danoParaPD)).toEqual(['5d6', '4d4', '2d4', '1d4', '1d3', '1d6'])
    // Mais de uma criatura: a metade é do total de dados.
    expect(danoParaPD('9d8+1d6')).toBe('5d6')
    expect(danoParaPD('9d8 + 2d6')).toBe('5d6+1d4')
    expect(danoParaPD('4d6+5')).toBe('2d4+5')
  })

  it('cada personagem perde pelo dano do recurso dele; pedido de antes vale um dano só', () => {
    const p = { dano: 30, comPD: { expressao: '5d6', dano: 12 } }
    expect([danoDaLinha(p, { chave: 'san' }), danoDaLinha(p, { chave: 'pd' }), danoDaLinha({ dano: 30 }, { chave: 'pd' })]).toEqual([30, 12, 30])
    expect([abaloDaPerda(10, 11, 40), abaloDaPerda(30, 11, 40), abaloDaPerda(40, 11, 40), abaloDaPerda(5, 0, 40)]).toEqual(['enlouquecendo', 'perturbado', '', ''])
  })

  it('Cicatrizes Psicológicas só dá o dado a quem joga com Determinação', () => {
    const de = (determination: boolean, title = 'Cicatrizes Psicológicas') => dadosContraMedo(agenteSchema.parse({ optionalRules: { determination }, abilities: [{ title }] }))
    expect([de(true), de(false), de(true, 'Outra')]).toEqual([1, 0, 0])
  })

  it('o Escudo lê do registro o último resultado de cada ficha', () => {
    const agora = Date.parse('2026-12-27T12:00:00Z')
    const r = (sheetId: string, total: number, passou: boolean, createdAt = '2026-12-27T11:00:00Z', secret = true) =>
      ({ sheetId, total, createdAt, secret, label: rotuloDaPresenca(15, { passou, perda: 7, chave: 'pd' }) }) as Rolagem
    const lista = [r('a', 20, true), r('a', 9, false), r('b', 20, true), r('c', 9, false, '2026-12-20T11:00:00Z'), r('d', 9, false, undefined, false)]
    expect(ultimaPresenca(lista, 'a', agora)).toEqual({ total: 9, passou: false, texto: 'falhou (9 contra DT 15), −7 PD' })
    expect(ultimaPresenca(lista, 'b', agora)?.passou).toBe(true)
    expect(ultimaPresenca(lista, 'c', agora)).toBeNull()
    expect(ultimaPresenca(lista, 'd', agora)).toBeNull()
  })
})
