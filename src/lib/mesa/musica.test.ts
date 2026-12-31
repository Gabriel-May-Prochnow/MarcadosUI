import { describe, expect, it } from 'vitest'
import { aoMudarPedido, depoisDe, juntarListas, lerListas, listaPedida, ordemDaVolta } from './musica'

const h = (c: string) => c.repeat(64)
const [a, b, c] = ['a', 'b', 'c'].map(h)

describe('ordem das músicas', () => {
  it('sem misturar, segue a lista e recomeça', () => {
    const lista = { faixas: [a, b], misturar: false }
    const primeira = { ordem: ordemDaVolta(lista, Math.random), posicao: 0 }
    const segunda = depoisDe(primeira, lista, Math.random)
    expect(segunda.ordem[segunda.posicao]).toBe(b)
    expect(depoisDe(segunda, lista, Math.random)).toEqual({ ordem: [a, b], posicao: 0 })
  })
  it('misturada, toca todas e nunca repete a última na volta seguinte', () => {
    const lista = { faixas: [a, b, c], misturar: true }
    for (let i = 0; i < 200; i++) {
      const ordem = ordemDaVolta(lista, Math.random, b)
      expect([...ordem].sort()).toEqual([a, b, c])
      expect(ordem[0]).not.toBe(b)
    }
  })
  it('uma música só continua sendo ela', () => {
    const lista = { faixas: [a], misturar: true }
    expect(depoisDe({ ordem: [a], posicao: 0 }, lista, Math.random)).toEqual({ ordem: [a], posicao: 0 })
  })
})

describe('o que a cena pede', () => {
  const existe = (id: string) => id !== 'apagada'
  it('no combate vale a do combate; sem ela, a da cena', () => {
    expect(listaPedida({ combate: true, daCena: 'x', doCombate: 'luta' }, existe)).toBe('luta')
    expect(listaPedida({ combate: false, daCena: 'x', doCombate: 'luta' }, existe)).toBe('x')
    expect(listaPedida({ combate: true, daCena: 'x', doCombate: 'apagada' }, existe)).toBe('x')
    expect(listaPedida({ combate: true, daCena: 'apagada' }, existe)).toBeNull()
  })
  it('a que o mestre pôs à mão só sai para dar lugar a outra', () => {
    const mao = { lista: 'm', sozinha: false }
    expect(aoMudarPedido(mao, null)).toBe('nada')
    expect(aoMudarPedido(mao, 'x')).toBe('tocar')
    expect(aoMudarPedido({ lista: 'luta', sozinha: true }, null)).toBe('parar')
    expect(aoMudarPedido({ lista: 'x', sozinha: true }, 'x')).toBe('nada')
    expect(aoMudarPedido(undefined, null)).toBe('nada')
  })
})

describe('listas guardadas', () => {
  it('a que tem defeito fica de fora', () => {
    expect(lerListas([{ id: '1', nome: 'Medo', faixas: [a] }, { id: '2', nome: 'x', faixas: ['../nada'] }, null])).toEqual([{ id: '1', nome: 'Medo', faixas: [a], misturar: false }])
    expect(lerListas(undefined)).toEqual([])
  })
  it('a cópia não troca as daqui', () => {
    const daqui = { id: '1', nome: 'Medo', faixas: [a], misturar: false }
    expect(juntarListas([daqui], [{ ...daqui, nome: 'Outra' }, { ...daqui, id: '2' }])).toEqual([daqui, { ...daqui, id: '2' }])
  })
})
