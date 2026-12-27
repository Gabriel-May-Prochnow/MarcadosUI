import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { paredesDosRiscos } from './acharParedes'
import { reconhecer, reconhecerMapa } from './reconhecer'
import { salaNoPonto } from './salas'
import { tracar } from './tracar'
import { areaVisivel, enxerga } from './visao'

const [L, A, Q] = [640, 448, 40]
const arquivo = readFileSync('src/lib/mesa/reconhecedor.bin')
const numeros = arquivo.buffer.slice(arquivo.byteOffset, arquivo.byteOffset + arquivo.length) as ArrayBuffer

/** Mapa inventado: duas salas com piso de ladrilho e uma passagem no meio da parede entre elas. */
function mapa(fundo: number[], parede: number[], piso: number[]) {
  const c = new Uint8ClampedArray(L * A * 4).fill(255)
  let semente = 7
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647
  const pintar = (x: number, y: number, l: number, a: number, cor: number[], ruido = 0) => {
    for (let j = y; j < y + a; j++) {
      for (let i = x; i < x + l; i++) {
        const n = (acaso() - 0.5) * ruido
        for (let k = 0; k < 3; k++) c[(j * L + i) * 4 + k] = cor[k] + n
      }
    }
  }
  pintar(0, 0, L, A, fundo, 4)
  for (let y = 80; y < 360; y += 20) for (let x = 80; x < 560; x += 20) pintar(x, y, 20, 20, piso.map((v) => v + ((x + y) / 20) % 2 * 14), 12)
  for (const [x, y, l, a] of [[75, 75, 490, 10], [75, 355, 490, 10], [75, 75, 10, 290], [555, 75, 10, 290], [315, 75, 10, 110], [315, 245, 10, 120]]) {
    pintar(x, y, l, a, parede.map((v) => v * 0.4))
    pintar(x + 1, y + 1, l - 2, a - 2, parede, 10)
  }
  return c
}

describe('névoa automática, da imagem às paredes', () => {
  const casos: [string, number[], number[], number[]][] = [
    ['parede preta sobre fundo preto', [4, 4, 4], [6, 6, 6], [130, 115, 95]],
    ['parede clara sobre fundo escuro', [25, 24, 28], [170, 165, 155], [95, 70, 50]],
    ['parede escura no meio do gramado', [80, 110, 60], [55, 50, 48], [165, 150, 125]],
  ]
  it.each(casos)('%s', (_, fundo, parede, piso) => {
    const achado = reconhecerMapa(mapa(fundo, parede, piso), L, A, Q, numeros)
    const riscos = tracar(achado, L, A, { sensibilidade: 0.5, quadrado: Q })
    expect(riscos.length).toBeLessThan(24)
    const contorno = { largura: L, altura: A }
    const ve = (passagens: 'aberta' | 'fechada') => {
      const p = paredesDosRiscos(riscos, passagens, () => 'x').filter((s) => s.porta !== 'aberta')
      const area = areaVisivel({ x: 180, y: 215 }, p, contorno)
      return [[180, 120], [450, 215], [450, 100], [20, 215]].map(([x, y]) => enxerga(area, { x, y }))
    }
    expect(ve('aberta')).toEqual([true, true, false, false])
    expect(ve('fechada')).toEqual([true, false, false, false])
    const sala = salaNoPonto({ x: 180, y: 215 }, riscos, contorno, Q, 1200)!
    expect(Math.max(...sala.filter((_, i) => !(i % 2)))).toBeLessThan(340)
  }, 60_000)

  it('números de outra versão são recusados', () => {
    expect(() => reconhecer(new Uint8ClampedArray(32 * 32 * 4), 32, 32, new ArrayBuffer(numeros.byteLength + 4))).toThrow()
  })
})
