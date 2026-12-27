import { describe, expect, it } from 'vitest'
import { conferirNevoa } from '../../mesa/nevoa'
import { salaNoPonto } from './salas'

const mapa = { largura: 1000, altura: 700 }
const quadro = (x1: number, y1: number, x2: number, y2: number) => [
  { x1, y1, x2, y2: y1 },
  { x1: x2, y1, x2, y2 },
  { x1: x2, y1: y2, x2: x1, y2 },
  { x1, y1: y2, x2: x1, y2: y1 },
]
const coberto = (pontos: number[]) => conferirNevoa([{ modo: 'revelar', pontos }])

describe('sala em volta de um ponto', () => {
  it('para nas paredes e mostra a grossura delas', () => {
    const c = coberto(salaNoPonto({ x: 200, y: 200 }, [...quadro(100, 100, 400, 300), ...quadro(400, 100, 700, 300)], mapa, 50, 1200)!)
    expect([[110, 110], [390, 290], [103, 200], [420, 200], [80, 200], [600, 600]].map(([x, y]) => c(x, y))).toEqual([false, false, false, true, true, true])
  })

  it('corredor em volta de uma sala: o miolo continua coberto, a coluna não', () => {
    const paredes = [...quadro(100, 100, 900, 600), ...quadro(300, 250, 600, 450), ...quadro(740, 300, 780, 340)]
    const c = coberto(salaNoPonto({ x: 200, y: 200 }, paredes, mapa, 50, 1200)!)
    expect([[200, 500], [880, 350], [450, 350], [760, 320], [50, 50]].map(([x, y]) => c(x, y))).toEqual([false, false, true, false, true])
  })

  it('vão estreito sem porta também separa; o largo, não', () => {
    const duas = (vao: number) => [...quadro(100, 100, 900, 500), { x1: 500, y1: 100, x2: 500, y2: 300 - vao / 2 }, { x1: 500, y1: 300 + vao / 2, x2: 500, y2: 500 }]
    const vista = (vao: number, x: number, y: number) => {
      const c = coberto(salaNoPonto({ x, y }, duas(vao), mapa, 50, 1200)!)
      return [[110, 110], [480, 480], [700, 300], [880, 120]].map(([p, q]) => c(p, q))
    }
    expect(vista(50, 300, 300)).toEqual([false, false, true, true])
    // Tocar encostado na parede vale o mesmo.
    expect(vista(50, 106, 490)).toEqual([false, false, true, true])
    expect(vista(90, 300, 300)).toEqual([false, false, false, false])
  })

  it('corredor de um quadrado de largura abre inteiro', () => {
    const c = coberto(salaNoPonto({ x: 150, y: 125 }, quadro(100, 100, 900, 145), mapa, 50, 1200)!)
    expect([c(110, 110), c(890, 140), c(500, 200)]).toEqual([false, false, true])
  })

  it('parede torta não deixa vazar pela diagonal', () => {
    const c = coberto(salaNoPonto({ x: 100, y: 600 }, [{ x1: 0, y1: 0, x2: 1000, y2: 700 }], mapa, 50, 1200)!)
    expect([c(100, 600), c(900, 100)]).toEqual([false, true])
  })

  it('em cima da parede não há sala, e o limite de pontos vale', () => {
    expect(salaNoPonto({ x: 100, y: 200 }, quadro(100, 100, 400, 300), mapa, 50, 1200)).toBeNull()
    const zigue = Array.from({ length: 200 }, (_, i) => ({ x1: i * 5, y1: i % 2 ? 300 : 340, x2: i * 5 + 5, y2: i % 2 ? 340 : 300 }))
    expect(salaNoPonto({ x: 500, y: 600 }, zigue, mapa, 50, 60)!.length).toBeLessThanOrEqual(60)
  })
})
