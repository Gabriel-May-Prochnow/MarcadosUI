import { describe, expect, it } from 'vitest'
import { acabou, bonusDaAcao, bonusDaAjuda, devolverAcao, maisUmaAcao, novaInvestigacao, pedirAcao, podeAgir, proximaRodada, resolverAcao, rodadasDisponiveis, todosAgiram, type AcaoInvestigacao } from './investigacao'

const nova = (tresFalhas = false) => novaInvestigacao({ id: 'i', nome: '', evento: '', rodadas: 2, tresFalhas, quem: ['a', 'b', 'c'].map((ficha) => ({ ficha, nome: ficha })) })
const acao = (ficha: string, mais: Partial<AcaoInvestigacao> = {}): AcaoInvestigacao => ({ id: `${ficha}1`, ficha, nome: ficha, tipo: 'procurar', pericia: 'percepcao', como: '', alvo: null, ...mais })
const bonus = (i: ReturnType<typeof nova>, ficha: string) => bonusDaAcao(i, { ficha, tipo: 'procurar' })

describe('investigação', () => {
  it('uma ação por rodada, e o mestre pode devolver ou dar outra', () => {
    const i = nova()
    expect(pedirAcao(i, acao('a'))).toBe(true)
    expect(pedirAcao(i, acao('a', { id: 'a2' }))).toBe(false)
    devolverAcao(i, 'a1')
    expect(podeAgir(i, 'a')).toBe(true)
    pedirAcao(i, acao('a'))
    resolverAcao(i, 'a1', { total: 20, passou: true })
    expect([podeAgir(i, 'a'), todosAgiram(i), i.feitos.length]).toEqual([false, false, 1])
    maisUmaAcao(i, 'a')
    expect(podeAgir(i, 'a')).toBe(true)
  })
  it('recusa ação sem perícia, de quem não está ou ajuda a si mesmo', () => {
    const i = nova()
    expect([acao('a', { pericia: '' }), acao('z'), acao('a', { tipo: 'ajudar', alvo: 'a' }), acao('a', { tipo: 'ajudar', alvo: 'z' })].map((a) => pedirAcao(i, a))).toEqual([false, false, false, false])
    expect(pedirAcao(i, acao('a', { tipo: 'outra', pericia: '' }))).toBe(true)
  })
  it('facilitar dá +2 aos aliados no próximo teste de procurar, uma vez, sem somar', () => {
    const i = nova()
    for (const f of ['a', 'b']) {
      pedirAcao(i, acao(f, { tipo: 'facilitar' }))
      resolverAcao(i, `${f}1`, { total: 20, passou: true })
    }
    expect(['a', 'b', 'c'].map((f) => bonus(i, f))).toEqual([2, 2, 2])
    expect(bonusDaAcao(i, { ficha: 'c', tipo: 'ajudar' })).toBe(0)
    pedirAcao(i, acao('c'))
    resolverAcao(i, 'c1', { total: 20, passou: true })
    expect(bonus(i, 'c')).toBe(0)
  })
  it('ajudar: +1 na DT 10 e mais 1 a cada 10 pontos', () => {
    expect([9, 10, 19, 20, 31].map(bonusDaAjuda)).toEqual([0, 1, 1, 2, 3])
    const i = nova()
    pedirAcao(i, acao('a', { tipo: 'ajudar', alvo: 'b' }))
    resolverAcao(i, 'a1', { total: 22, passou: true })
    expect([bonus(i, 'b'), bonus(i, 'c')]).toEqual([2, 0])
  })
  it('o tempo acaba depois da última rodada; três falhas em procurar tiram uma', () => {
    const i = nova(true)
    for (const f of ['a', 'b']) {
      pedirAcao(i, acao(f))
      resolverAcao(i, `${f}1`, { total: 2, passou: false })
    }
    // Sem teste não é falha.
    pedirAcao(i, acao('c'))
    resolverAcao(i, 'c1', { total: null, passou: null })
    expect([rodadasDisponiveis(i), todosAgiram(i)]).toEqual([2, true])
    proximaRodada(i)
    expect(acabou(i)).toBe(false)
    pedirAcao(i, acao('a'))
    resolverAcao(i, 'a1', { total: 2, passou: false })
    expect([rodadasDisponiveis(i), acabou(i), podeAgir(i, 'b')]).toEqual([1, true, false])
  })
})
