import { describe, expect, it } from 'vitest'
import { acharPeriodo, perfis } from './acharGrade'

/** Mapa inventado: manchas e ruído, com ou sem linhas de grade por cima. */
function mapa(l: number, a: number, grade?: { t: number; x: number; y: number; forca: number }, assoalho = false) {
  let semente = 7
  const sorteio = () => (semente = (semente * 16807) % 2147483647) / 2147483647
  const m = new Uint8ClampedArray(l * a)
  const manchas = Array.from({ length: 40 }, () => ({ x: sorteio() * l, y: sorteio() * a, r: 20 + sorteio() * 120, v: sorteio() * 90 - 45 }))
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      let v = 110 + (sorteio() - 0.5) * 24
      for (const s of manchas) if ((x - s.x) ** 2 + (y - s.y) ** 2 < s.r * s.r) v += s.v
      if (assoalho && x % 17 === 0) v -= 30
      if (grade) {
        const perto = (n: number) => Math.abs(n - Math.round(n / grade.t) * grade.t) < 0.75
        if (perto(x - grade.x) || perto(y - grade.y)) v -= grade.forca
      }
      m[y * l + x] = v
    }
  }
  const p = perfis(m, l, a)
  return acharPeriodo(p.colunas, p.linhas)
}

describe('achar a grade do mapa', () => {
  for (const g of [{ t: 50, x: 0, y: 0, forca: 40 }, { t: 70, x: 23, y: 41, forca: 15 }, { t: 37.4, x: 12.3, y: 5.8, forca: 25 }]) {
    it(`quadrado de ${g.t}, começando em ${g.x} × ${g.y}`, () => {
      const r = mapa(900, 640, g)!
      expect(r.tamanho).toBeCloseTo(g.t, 0)
      // Erro acumulado no fim do mapa menor que 2 pixels.
      const erro = (n: number, alvo: number) => Math.abs(((n - alvo + g.t * 1.5) % g.t) - g.t / 2)
      expect(Math.abs(r.tamanho - g.t) * (900 / g.t)).toBeLessThan(2)
      expect(erro(r.x, g.x)).toBeLessThan(1.5)
      expect(erro(r.y, g.y)).toBeLessThan(1.5)
    })
  }
  it('sem grade, ou com linhas numa direção só, não inventa', () => {
    expect(mapa(900, 640)).toBeNull()
    expect(mapa(900, 640, undefined, true)).toBeNull()
  })
})
