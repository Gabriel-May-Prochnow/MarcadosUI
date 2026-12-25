import { describe, expect, it } from 'vitest'
import { areaVisivel, comMemoria, enxerga, type Segmento } from './visao'

describe('área vista', () => {
  const contorno = { largura: 1000, altura: 800 }
  const paredes: Segmento[] = Array.from({ length: 60 }, (_, i) => {
    const [x1, y1] = [(i * 137) % 1000, (i * 211) % 800]
    return { x1, y1, x2: x1 + ((i * 53) % 160) - 80, y2: y1 + ((i * 97) % 160) - 80 }
  })
  const cruza = (a: { x: number; y: number }, b: { x: number; y: number }, s: Segmento) => {
    const lado = (p: { x: number; y: number }, q: { x: number; y: number }, r: { x: number; y: number }) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
    const [c, d] = [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]
    return lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0
  }

  it('tira os pontos que sobram sem mudar o que se vê', () => {
    const de = { x: 503, y: 397 }
    const area = areaVisivel(de, paredes, contorno)
    expect(area.length).toBeLessThan(paredes.length * 4)
    let erros = 0
    for (let x = 7; x < 1000; x += 17) for (let y = 5; y < 800; y += 13) if (enxerga(area, { x, y }) === paredes.some((s) => cruza(de, { x, y }, s))) erros++
    // Só pode divergir em cima da borda.
    expect(erros).toBeLessThan(20)
  })

  it('não refaz a conta do mesmo lugar', () => {
    const areaDe = comMemoria(paredes, contorno)
    expect(areaDe({ x: 100, y: 100 })).toBe(areaDe({ x: 100, y: 100 }))
  })
})
