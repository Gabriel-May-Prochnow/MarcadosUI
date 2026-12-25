import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { limitarNovas, ondeMaisNova, planejarSincronizacao } from './sincronizacao'

const agente = (id: string, nome: string, updatedAt: string) => {
  const a = criarAgente({ id, info: { name: nome } })
  a.updatedAt = updatedAt
  return a
}

describe('cópia em bloco entre navegador e nuvem', () => {
  it('ficha só na origem entra; só no destino fica intocada', () => {
    const p = planejarSincronizacao(
      [agente('origem', 'Só na origem', '2026-12-01T00:00:00.000Z')],
      [agente('destino', 'Só no destino', '2026-12-01T00:00:00.000Z')],
    )
    expect(p.gravar.map((a) => a.id)).toEqual(['origem'])
    expect(p.novas).toBe(1)
  })

  it('origem mais nova substitui a do destino', () => {
    const p = planejarSincronizacao(
      [agente('x', 'Nova', '2026-12-10T00:00:00.000Z')],
      [agente('x', 'Antiga', '2026-12-01T00:00:00.000Z')],
    )
    expect(p.gravar[0].info.name).toBe('Nova')
    expect(p.substituidas).toBe(1)
    expect(p.listaSubstituidas.map((a) => a.id)).toEqual(['x'])
  })

  it('destino mais novo é mantido', () => {
    const p = planejarSincronizacao(
      [agente('x', 'Origem', '2026-12-01T00:00:00.000Z')],
      [agente('x', 'Editada depois no destino', '2026-12-10T00:00:00.000Z')],
    )
    expect(p.gravar).toEqual([])
    expect(p.destinoMaisNovo.map((a) => a.info.name)).toEqual(['Editada depois no destino'])
  })

  it('mesma data de alteração conta como já em dia', () => {
    const a = agente('x', 'Igual', '2026-12-01T00:00:00.000Z')
    const p = planejarSincronizacao([a], [structuredClone(a)])
    expect(p.iguais).toBe(1)
    expect(p.gravar).toEqual([])
  })

  it('com limite, só entram as fichas novas que cabem; substituições não ocupam vaga', () => {
    const destino = [agente('velha', 'Velha', '2026-12-01T00:00:00.000Z')]
    const origem = [
      agente('velha', 'Velha editada', '2026-12-10T00:00:00.000Z'),
      agente('n1', 'Nova 1', '2026-12-01T00:00:00.000Z'),
      agente('n2', 'Nova 2', '2026-12-01T00:00:00.000Z'),
      agente('n3', 'Nova 3', '2026-12-01T00:00:00.000Z'),
    ]
    const { plano, naoCabem } = limitarNovas(planejarSincronizacao(origem, destino), 2)
    expect(plano.gravar.map((a) => a.id)).toEqual(['velha', 'n1', 'n2'])
    expect(plano.novas).toBe(2)
    expect(naoCabem.map((a) => a.id)).toEqual(['n3'])
    expect(limitarNovas(planejarSincronizacao(origem, destino), 0).naoCabem).toHaveLength(3)
  })
})

describe('aviso de versão mais atualizada', () => {
  it('diz onde está a mais nova, e nada sobre fichas iguais ou guardadas num lugar só', () => {
    const conta = [
      { id: 'a', updatedAt: '2026-12-10T00:00:00.000Z' },
      { id: 'b', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'igual', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'só na conta', updatedAt: '2026-12-01T00:00:00.000Z' },
    ]
    const aparelho = [
      { id: 'a', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'b', updatedAt: '2026-12-10T00:00:00.000Z' },
      { id: 'igual', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'só no aparelho', updatedAt: '2026-12-01T00:00:00.000Z' },
    ]
    expect([...ondeMaisNova(conta, aparelho)]).toEqual([['a', 'conta'], ['b', 'aparelho']])
  })
})
