import { describe, expect, it } from 'vitest'
import { criarCartao, type Cartao, type TipoCartao } from './casos'
import { alinhar, caixaDe, esticar, girar, giroDe, pontoDe } from './quadro'

const k = (tipo: TipoCartao, mais: Partial<Cartao> = {}) => ({ ...criarCartao('k1', tipo, { x: 1000, y: 800, largura: 200, ...mais }), autor: '' }) as Cartao
const perto = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(Math.abs(a.x - b.x)).toBeLessThan(0.3)
  expect(Math.abs(a.y - b.y)).toBeLessThan(0.3)
}

describe('mexer no quadro', () => {
  it('puxar um canto deixa o canto oposto parado, em qualquer giro', () => {
    for (const giro of [0, 30, -110])
      for (const x of [-1, 1] as const)
        for (const y of [-1, 1] as const) {
          const c = k('retangulo', { altura: 100, giro })
          const oposto = { x: x < 0 ? 200 : 0, y: y < 0 ? 100 : 0 }
          const ate = pontoDe(c, giro, { x: x < 0 ? -50 : 260, y: y < 0 ? -40 : 170 })
          const n = esticar(c, 100, giro, { x, y }, ate)
          perto(pontoDe({ x: n.x!, y: n.y! }, giro, { x: x < 0 ? n.largura! : 0, y: y < 0 ? n.altura! : 0 }), pontoDe(c, giro, oposto))
          expect([n.largura, n.altura].map((v) => Math.round(v!))).toEqual([x < 0 ? 250 : 260, y < 0 ? 140 : 170])
        }
  })
  it('no texto, o canto aumenta a letra junto e o lado só muda a largura', () => {
    const c = k('texto', { letra: 20 })
    expect(esticar(c, 100, 0, { x: 1, y: 1 }, { x: 1400, y: 1000 })).toMatchObject({ largura: 400, letra: 40, x: 1000, y: 800 })
    expect(esticar(c, 100, 0, { x: 1, y: 0 }, { x: 1300, y: 2000 })).toMatchObject({ largura: 300, letra: 20 })
  })
  it('nunca some nem vira do avesso', () => {
    expect(esticar(k('circulo', { altura: 100 }), 100, 0, { x: 1, y: 1 }, { x: 0, y: 0 })).toMatchObject({ largura: 40, altura: 24 })
    expect(esticar(k('texto', { letra: 16 }), 100, 0, { x: 1, y: 1 }, { x: 0, y: 0 }).letra).toBe(8)
  })
  it('gira em torno do meio e encaixa no reto', () => {
    const c = k('retangulo', { altura: 100, giro: 0 })
    const n = girar(c, 100, 0, 92)
    expect(n.giro).toBe(90)
    perto(pontoDe({ x: n.x!, y: n.y! }, 90, { x: 100, y: 50 }), { x: 1100, y: 850 })
    expect(girar(c, 100, 0, 200).giro).toBe(-160)
  })
  it('alinha com a borda ou o meio mais perto, e só se estiver perto', () => {
    const outra = { x1: 100, y1: 100, x2: 200, y2: 200 }
    expect(alinhar({ x1: 104, y1: 500, x2: 180, y2: 560 }, [outra], 6)).toEqual({ dx: -4, dy: 0, guias: [{ eixo: 'x', em: 100 }] })
    expect(alinhar({ x1: 300, y1: 500, x2: 380, y2: 560 }, [outra], 6).guias).toEqual([])
  })
  it('só o papel sem giro escolhido fica torto', () => {
    expect([giroDe(k('texto')), giroDe(k('nota', { giro: 0 }))]).toEqual([0, 0])
    expect(Math.abs(giroDe(k('nota')))).toBeLessThan(2)
    const c = caixaDe({ x: 0, y: 0 }, 100, 50, 90)
    perto({ x: c.x1, y: c.y1 }, { x: -50, y: 0 })
    perto({ x: c.x2, y: c.y2 }, { x: 0, y: 100 })
  })
})
