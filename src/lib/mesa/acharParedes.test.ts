import { describe, expect, it } from 'vitest'
import { paredesDaImagem } from './acharParedes'
import { areaVisivel, enxerga } from './visao'

const [L, A] = [600, 400]
function imagem(claro: () => number) {
  const c = new Uint8ClampedArray(L * A).map(claro)
  const pintar = (x: number, y: number, l: number, a: number, cor: number) => {
    for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) c[j * L + i] = cor
  }
  return { c, pintar }
}
const piso = () => 130 + Math.random() * 90

describe('achar as paredes do mapa', () => {
  it('parede com porta: vê pelo vão e não através dela; grade fina e mesa pequena não contam', () => {
    const { c, pintar } = imagem(piso)
    for (let x = 0; x < L; x += 40) pintar(x, 0, 1, A, 20)
    for (let y = 0; y < A; y += 40) pintar(0, y, L, 1, 20)
    pintar(296, 0, 8, 180, 15)
    pintar(296, 220, 8, 180, 15)
    pintar(100, 300, 12, 12, 15)
    const s = paredesDaImagem(c, L, A, 40, 900)!
    expect(s.length).toBeLessThan(14)
    const area = areaVisivel({ x: 200, y: 200 }, s, { largura: L, altura: A })
    expect([[250, 60], [400, 200], [400, 60], [90, 320]].map(([x, y]) => enxerga(area, { x, y }))).toEqual([true, true, false, true])
  })

  it('salas claras no meio do vazio escuro', () => {
    const { c, pintar } = imagem(() => Math.random() * 30)
    for (const [x, y, l, a] of [[40, 40, 200, 160], [360, 200, 200, 160], [240, 100, 200, 40], [400, 140, 40, 60]]) {
      for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) c[j * L + i] = piso()
    }
    void pintar
    const s = paredesDaImagem(c, L, A, 40, 900)!
    expect(s.length).toBeLessThan(30)
    const area = areaVisivel({ x: 100, y: 120 }, s, { largura: L, altura: A })
    expect([[200, 60], [350, 120], [500, 300]].map(([x, y]) => enxerga(area, { x, y }))).toEqual([true, true, false])
  })

  it('mapa sem parede escura', () => {
    expect(paredesDaImagem(imagem(piso).c, L, A, 40, 900)).toBeNull()
    expect(paredesDaImagem(imagem(() => 10).c, L, A, 40, 900)).toBeNull()
  })
})
