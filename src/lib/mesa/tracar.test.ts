import { describe, expect, it } from 'vitest'
import type { Achado } from './reconhecer'
import { apagar, tracar, type Risco } from './tracar'

const [L, A] = [600, 400]
/** O que o reconhecedor pintaria: retângulos de parede e de passagem. */
function pintado(paredes: number[][], passagens: number[][] = [], forca = 230): Achado {
  const r = { parede: new Uint8Array(L * A), passagem: new Uint8Array(L * A) }
  const pintar = (m: Uint8Array, [x, y, l, a]: number[]) => {
    for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) m[j * L + i] = forca
  }
  paredes.forEach((p) => pintar(r.parede, p))
  passagens.forEach((p) => pintar(r.passagem, p))
  return r
}
const caixa = [[100, 100, 400, 8], [100, 292, 400, 8], [100, 100, 8, 200], [492, 100, 8, 200]]
const ajuste = { sensibilidade: 0.5, quadrado: 40 }
const pontas = (r: Risco) => [r.x1, r.y1, r.x2, r.y2].map(Math.round)
const perto = (r: Risco, x1: number, y1: number, x2: number, y2: number) => [[x1, y1, x2, y2], [x2, y2, x1, y1]].some((q) => q.every((v, i) => Math.abs(v - pontas(r)[i]) <= 3))

describe('riscos das paredes', () => {
  it('uma sala vira quatro paredes, no meio da faixa e com as quinas fechadas', () => {
    const r = tracar(pintado(caixa), L, A, ajuste)
    expect(r).toHaveLength(4)
    for (const [x1, y1, x2, y2] of [[104, 104, 496, 104], [104, 296, 496, 296], [104, 104, 104, 296], [496, 104, 496, 296]]) expect(r.some((s) => perto(s, x1, y1, x2, y2))).toBe(true)
  })

  it('vão marcado como passagem vira porta; sem marca e largo, fica aberto', () => {
    const partida = [...caixa, [296, 100, 8, 70], [296, 230, 8, 70]]
    const comPorta = tracar(pintado(partida, [[296, 170, 8, 60]]), L, A, ajuste)
    const portas = comPorta.filter((s) => s.passagem)
    expect(portas).toHaveLength(1)
    expect(perto(portas[0], 300, 170, 300, 230)).toBe(true)
    expect(tracar(pintado(partida), L, A, ajuste).filter((s) => s.passagem)).toHaveLength(0)
  })

  it('falha pequena no meio da parede é emendada', () => {
    const r = tracar(pintado([[50, 200, 200, 8], [260, 200, 200, 8]]), L, A, ajuste)
    expect(r).toHaveLength(1)
    expect(perto(r[0], 52, 204, 458, 204)).toBe(true)
  })

  it('parede até perto da beirada encosta nela', () => {
    const r = tracar(pintado([[6, 200, 300, 8]]), L, A, ajuste)
    expect(Math.min(...r.flatMap((s) => [s.x1, s.x2]))).toBeLessThanOrEqual(0.5)
  })

  it('mancha pequena não é parede; a sensibilidade traz o que é duvidoso', () => {
    expect(tracar(pintado([[200, 200, 12, 12]]), L, A, ajuste)).toHaveLength(0)
    const fraca = pintado([[100, 200, 300, 8]], [], 110)
    expect(tracar(fraca, L, A, { ...ajuste, sensibilidade: 0.2 })).toHaveLength(0)
    expect(tracar(fraca, L, A, { ...ajuste, sensibilidade: 0.9 })).toHaveLength(1)
  })

  it('parede torta continua torta, com poucos pontos', () => {
    const torta: number[][] = []
    for (let i = 0; i < 300; i++) torta.push([100 + i, 60 + Math.round(i * 0.6), 2, 9])
    const r = tracar(pintado(torta), L, A, ajuste)
    expect(r.length).toBeLessThanOrEqual(3)
    expect(Math.abs(r[0].y2 - r[0].y1)).toBeGreaterThan(50)
  })

  it('mapa sem nada', () => {
    expect(tracar(pintado([]), L, A, ajuste)).toEqual([])
  })
})

describe('apagar da proposta', () => {
  const reta = { x1: 0, y1: 50, x2: 100, y2: 50, passagem: false }
  it('o toque tira a mais perto, se houver uma perto', () => {
    const outra = { ...reta, y1: 80, y2: 80 }
    expect(apagar([reta, outra], [{ x: 40, y: 54, folga: 8 }])).toEqual([outra])
    expect(apagar([reta], [{ x: 40, y: 70, folga: 8 }])).toEqual([reta])
  })
  it('o retângulo corta só o que está dentro dele', () => {
    const r = apagar([reta], [{ x: 30, y: 40, l: 20, a: 20 }])
    expect(r.map((s) => [s.x1, s.x2])).toEqual([[0, 30], [50, 100]])
    expect(apagar([reta], [{ x: 30, y: 60, l: 20, a: 20 }])).toEqual([reta])
    expect(apagar([reta], [{ x: -5, y: 0, l: 200, a: 90 }])).toEqual([])
    expect(apagar([{ ...reta, passagem: true }], [{ x: 30, y: 40, l: 20, a: 20 }])).toEqual([])
  })
})
