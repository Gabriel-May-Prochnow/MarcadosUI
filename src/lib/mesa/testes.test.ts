import { describe, expect, it } from 'vitest'
import { fimDoTeste, passou, periciasDoTeste, placar, podeRolar, semFicha, type PedidoTeste } from './testes'

const quem = ['a', 'b'].map((ficha) => ({ ficha, nome: ficha }))
const pedido = (p: Partial<PedidoTeste> = {}): PedidoTeste => ({ id: 't', motivo: '', pericia: 'percepcao', dt: 15, verDt: true, ajuste: 0, sucessos: null, segredo: false, quem, jogadas: [], ...p })
const jogada = (ficha: string, passou: boolean, pericia = 'percepcao') => ({ ficha, pericia, total: 10, passou })

describe('teste pedido', () => {
  it('compara com a DT, e o 20 no dado passa sempre', () => {
    expect([passou(15, 3, 15), passou(14, 3, 15), passou(5, 20, 15), passou(30, 3, null)]).toEqual([true, false, true, null])
  })
  it('um teste para cada um: acaba quando todos rolam, e ninguém rola duas vezes', () => {
    const p = pedido({ jogadas: [jogada('a', false)] })
    expect([podeRolar(p, 'a'), podeRolar(p, 'b'), podeRolar(p, 'c'), fimDoTeste(p)]).toEqual([false, true, false, null])
    p.jogadas.push(jogada('b', true))
    expect(fimDoTeste(p)).toBe('feito')
  })
  it('em grupo: joga em rodadas até os sucessos ou a terceira falha', () => {
    const p = pedido({ sucessos: 3, jogadas: [jogada('a', true)] })
    expect([podeRolar(p, 'a'), podeRolar(p, 'b')]).toEqual([false, true])
    p.jogadas.push(jogada('b', false))
    expect([podeRolar(p, 'a'), placar(p)]).toEqual([true, { sucessos: 1, falhas: 1 }])
    expect(fimDoTeste({ ...p, jogadas: [...p.jogadas, jogada('a', true), jogada('b', true)] })).toBe('sucesso')
    const falhou = { ...p, jogadas: [...p.jogadas, jogada('a', false), jogada('b', false)] }
    expect([fimDoTeste(falhou), podeRolar(falhou, 'a')]).toEqual(['falha', false])
  })
  it('em grupo com perícia livre, cada uma vale uma vez', () => {
    const p = pedido({ sucessos: 3, pericia: '', jogadas: [jogada('a', true, 'luta')] })
    expect(periciasDoTeste(p)).not.toContain('luta')
    expect(periciasDoTeste({ ...p, sucessos: null })).toContain('luta')
    expect(periciasDoTeste(pedido())).toEqual(['percepcao'])
  })
  it('quem sai não prende a rodada, e o que já fez pelo grupo continua', () => {
    const p = semFicha(pedido({ sucessos: 3, jogadas: [jogada('a', true)] }), 'b')
    expect([podeRolar(p, 'a'), placar(p).sucessos]).toEqual([true, 1])
    expect(fimDoTeste(semFicha(pedido({ jogadas: [jogada('a', true)] }), 'b'))).toBe('feito')
  })
})
