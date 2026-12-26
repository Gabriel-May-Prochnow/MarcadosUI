import { describe, expect, it } from 'vitest'
import { lerDoJogador, lerDoMestre } from './protocolo'
import { comPontos, corDeQuemAponta, DURACAO_RASTRO, rastroEm, SILENCIO_RASTRO, sumiu } from './rastro'

describe('rastro de quem aponta', () => {
  it('liga os pontos e some aos poucos, mas o ponteiro parado continua', () => {
    let r = comPontos(undefined, 'a', 'Ana', [0, 0], 0)
    r = comPontos(r, 'a', 'Ana', [10, 0], 100)
    expect(rastroEm(r, 100)).toEqual({ trechos: [{ x1: 0, y1: 0, x2: 10, y2: 0, forca: 1 }], ponta: { x: 10, y: 0 } })
    expect(rastroEm(r, 600).trechos[0].forca).toBe(0.5)
    expect(rastroEm(r, 100 + DURACAO_RASTRO)).toEqual({ trechos: [], ponta: { x: 10, y: 0 } })
  })

  it('depois de parado, o trecho novo sai de onde o ponteiro estava', () => {
    let r = comPontos(undefined, 'a', 'Ana', [0, 0, 5, 0], 0)
    r = comPontos(r, 'a', 'Ana', [20, 0], 5000)
    expect(r.pontos).toHaveLength(2)
    expect(rastroEm(r, 5000).trechos).toEqual([{ x1: 5, y1: 0, x2: 20, y2: 0, forca: 1 }])
  })

  it('apontar de novo em outro lugar não risca o caminho entre os dois', () => {
    let r = comPontos(undefined, 'a', 'Ana', [0, 0], 0)
    r = comPontos(r, 'a', 'Ana', [], 10)
    expect(rastroEm(r, 10).ponta).toBeNull()
    r = comPontos(r, 'a', 'Ana', [500, 500], 20)
    expect(rastroEm(r, 20)).toEqual({ trechos: [], ponta: { x: 500, y: 500 } })
  })

  it('os pontos que chegam juntos aparecem um a um, sempre na ordem', () => {
    let r = comPontos(undefined, 'a', 'Ana', [0, 0, 10, 0], 0, 50)
    expect(rastroEm(r, 30).ponta).toEqual({ x: 0, y: 0 })
    r = comPontos(r, 'a', 'Ana', [20, 0, 30, 0], 10, 50)
    expect(r.pontos.map((p) => p.em)).toEqual([...r.pontos.map((p) => p.em)].sort((a, b) => a - b))
    expect(rastroEm(r, 60).ponta).toEqual({ x: 30, y: 0 })
  })

  it('sai da tela quando acaba ou quando para de chegar notícia', () => {
    const r = comPontos(undefined, 'a', 'Ana', [0, 0], 0)
    expect(sumiu(r, SILENCIO_RASTRO)).toBe(false)
    expect(sumiu(r, SILENCIO_RASTRO + 1)).toBe(true)
    expect(sumiu(comPontos(r, 'a', 'Ana', [], 0), DURACAO_RASTRO + 1)).toBe(true)
  })

  it('cada pessoa tem a sua cor', () => {
    const cores = ['Mestre', 'Ana', 'Beto'].map((n) => corDeQuemAponta(n, ['Ana', 'Beto']))
    expect(new Set(cores).size).toBe(3)
  })

  it('só aceita pontos em pares, e poucos de cada vez', () => {
    const ler = (pontos: unknown) => lerDoJogador(JSON.stringify({ t: 'rastro', pontos }))
    expect(ler([1, 2, 3, 4])).toBeTruthy()
    expect(ler([])).toBeTruthy()
    expect(ler([1, 2, 3])).toBeNull()
    expect(ler(Array(200).fill(1))).toBeNull()
    expect(ler(['x', 1])).toBeNull()
    expect(lerDoMestre(JSON.stringify({ t: 'rastro', quem: 'a', nome: 'Ana', pontos: [1, 2] }))).toBeTruthy()
  })
})
