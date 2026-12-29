import { describe, expect, it } from 'vitest'
import { AMEACAS } from '../catalogo/ameacas'
import { agenteSchema } from '../esquema'
import { tokenDaAmeaca } from './ameacas'
import { acaoCompleta, defesasDaFicha, foraDeCombate, grupoDaVez, nomeComVezes, partesDaAcao, rolarGolpe, vezesDaAcao } from './ataques'
import { cenaVazia, tokenSchema, type Acao, type Cena } from './cena'

/** Sorteia os números dados, nesta ordem, em dados de `lados`. */
const sorteio = (...dados: [valor: number, lados: number][]) => () => {
  const [valor, lados] = dados.shift()!
  return (valor - 0.5) / lados
}
const acao = (a: Partial<Acao>): Acao => ({ id: 'a', nome: 'Garras', teste: { dados: 1, bonus: 5 }, dano: '2d6+3', alcance: 'toque', ...a })

describe('ataques dos inimigos', () => {
  it('no 20 natural dobra os dados do dano, e não o bônus', () => {
    const g = rolarGolpe(acao({}), sorteio([20, 20], [1, 6], [2, 6], [3, 6], [4, 6]))
    expect([g.ataque, g.critico, g.dano]).toEqual([25, true, 13])
    expect(rolarGolpe(acao({}), sorteio([19, 20], [1, 6], [2, 6]))).toMatchObject({ critico: false, dano: 6 })
  })

  it('segue a margem e o multiplicador do ataque', () => {
    const g = rolarGolpe(acao({ dano: '1d6', margem: 16, multiplicador: 4 }), sorteio([16, 20], [1, 6], [1, 6], [1, 6], [1, 6]))
    expect([g.critico, g.dano]).toEqual([true, 4])
  })

  it('separa o dano por tipo', () => {
    expect(partesDaAcao('4d4+20+4d10', 'perfuração + Sangue')).toEqual([{ expressao: '4d4+20', tipo: 'perfuração' }, { expressao: '+4d10', tipo: 'Sangue' }])
    expect(partesDaAcao('1d6+1d8+2', 'corte')).toEqual([{ expressao: '1d6+1d8+2', tipo: 'corte' }])
    expect(rolarGolpe(acao({ dano: '1d6+2+1d8', tipoDano: 'corte + Morte' }), sorteio([10, 20], [4, 6], [5, 8])).partes).toEqual([{ valor: 6, tipo: 'corte' }, { valor: 5, tipo: 'Morte' }])
  })

  it('as ameaças do livro chegam ao token com tipo, vezes e crítico', () => {
    for (const a of AMEACAS)
      tokenDaAmeaca(a).acoes.forEach((x, i) => {
        const livro = a.ataques[i]
        expect(vezesDaAcao(x), a.nome).toBe(livro.quantidade)
        expect(partesDaAcao(x.dano, x.tipoDano).map((p) => `${p.expressao.replace(/^\+/, '')} ${p.tipo}`.trim()).join(' + '), a.nome).toBe(livro.dano)
      })
    expect(tokenDaAmeaca(AMEACAS.find((a) => a.id === 'assassino')!).acoes.find((x) => x.nome.startsWith('Pistola'))).toMatchObject({ margem: 16, multiplicador: 4, vezes: 2 })
  })

  it('token de antes: lê o ×2 do nome e busca o resto no livro', () => {
    const livro = AMEACAS.find((a) => a.id === 'assassino')!
    const { vezes: _v, margem: _m, multiplicador: _x, tipoDano: _t, ...antiga } = tokenDaAmeaca(livro).acoes[0]
    expect(vezesDaAcao(antiga)).toBe(2)
    expect(acaoCompleta(antiga, livro, (a) => tokenDaAmeaca(a).acoes)).toMatchObject({ margem: 19, tipoDano: 'corte' })
    expect(acaoCompleta({ ...antiga, dano: '9d6' }, livro, (a) => tokenDaAmeaca(a).acoes).margem).toBeUndefined()
    expect([nomeComVezes(antiga), nomeComVezes(acao({ vezes: 3 })), nomeComVezes(acao({}))]).toEqual(['Faca ×2', 'Garras ×3', 'Garras'])
  })
})

const token = (id: string, extra = {}) => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x: 0, y: 0, tamanho: 1, jogadorMove: true, pv: { atual: 10, max: 10 }, ...extra })
const cena = (...tokens: ReturnType<typeof token>[]): Cena => ({ ...cenaVazia(), tokens, iniciativa: { rodada: 1, vez: tokens[0].id, ordem: tokens.map((t, i) => ({ id: t.id, valor: 20 - i })) } })

describe('iguais que agem juntos', () => {
  const ids = (c: Cena, id: string) => grupoDaVez(c, id).map((t) => t.id)

  it('junta os seguidos na ordem, sem os caídos, até aparecer alguém diferente', () => {
    const c = cena(token('Zumbi'), token('Zumbi 2', { pv: { atual: 0, max: 10 } }), token('Zumbi 3'), token('Bia', { dono: 'Bia' }), token('Zumbi 4'))
    expect(ids(c, 'Zumbi')).toEqual(['Zumbi', 'Zumbi 3'])
    expect(ids(c, 'Zumbi 4')).toEqual(['Zumbi 4'])
  })

  it('não mistura escondidos, outras ameaças nem personagens', () => {
    expect(ids(cena(token('Zumbi'), token('Zumbi 2', { oculto: true })), 'Zumbi')).toEqual(['Zumbi'])
    expect(ids(cena(token('Zumbi', { ameaca: 'a' }), token('Zumbi 2', { ameaca: 'b' })), 'Zumbi')).toEqual(['Zumbi'])
    expect(ids(cena(token('Ana', { dono: 'Ana' }), token('Ana 2', { dono: 'Ana' })), 'Ana')).toEqual(['Ana'])
  })

  it('só inimigo com 0 PV sai de combate', () => {
    const caido = { pv: { atual: 0, max: 10 } }
    expect([foraDeCombate(token('z', caido)), foraDeCombate(token('z')), foraDeCombate(token('b', { ...caido, dono: 'Bia' })), foraDeCombate(token('z', { pv: null }))]).toEqual([true, false, false, false])
  })
})

describe('resistências da ficha', () => {
  it('lê o que veio do C.R.I.S. e o que está escrito', () => {
    const a = agenteSchema.parse({ resistances: 'Balístico 5, químico: 2. Mental 10', extras: { resistencias: { Corte: 3, Fogo: 0 }, vulnerabilidades: ['Morte'], imunidades: [] } })
    expect(defesasDaFicha(a)).toEqual({ resistencias: ['Corte 3', 'Balístico 5', 'Mental 10', 'Químico 2'], vulnerabilidades: ['Morte'], imunidades: [] })
    expect(defesasDaFicha(agenteSchema.parse({ resistances: 'RD 2' })).resistencias).toEqual(['Dano 2'])
    expect(defesasDaFicha(agenteSchema.parse({})).resistencias).toEqual([])
  })
})
