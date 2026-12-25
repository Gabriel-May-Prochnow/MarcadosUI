import { describe, expect, it } from 'vitest'
import { conferirNevoa } from '../../mesa/nevoa'
import { cenaSchema, cenaVazia, type Area } from './cena'
import { casasDoTraco, partesDoTraco, type Ponta } from './pincel'
import { AMOSTRAS, malhaDe, RasterNevoa } from './recorte'

const traco = (ponta: Ponta | undefined, pontos: number[], largura = 60): Area => ({ modo: 'revelar', pontos, largura, ponta })
const cobre = (a: Area, x: number, y: number) => !conferirNevoa([a])(x, y)

describe('pontas do pincel', () => {
  it('cada formato tem a sua quina', () => {
    const ponto = [100, 100, 100, 100]
    const quina = (ponta?: Ponta) => [cobre(traco(ponta, ponto), 128, 128), cobre(traco(ponta, ponto), 118, 118), cobre(traco(ponta, ponto), 128, 100)]
    expect(quina('quadrada')).toEqual([true, true, true])
    expect(quina()).toEqual([false, true, true])
    expect(quina('losango')).toEqual([false, false, true])
  })

  it('o traço não falha entre dois pontos', () => {
    const a = traco('quadrada', [100, 100, 300, 200])
    for (let u = 0; u <= 1; u += 0.05) expect(cobre(a, 100 + 200 * u, 100 + 100 * u)).toBe(true)
    expect(cobre(a, 300, 100)).toBe(false)
  })

  it('a conta do mestre é a mesma da tela', () => {
    const m = malhaDe(cenaVazia())
    let semente = 3
    const sorte = (n: number) => ((semente = (semente * 16807) % 2147483647) / 2147483647) * n
    for (const ponta of ['quadrada', 'losango', 'casas', 'hexagonos'] as const) {
      const areas = [traco(ponta, Array.from({ length: 12 }, () => 100.3 + sorte(1200)), 150), { ...traco(ponta, [600, 600, 700, 640], 90), modo: 'cobrir' as const }]
      const a = new RasterNevoa().calcular(m, areas)
      const coberto = conferirNevoa(areas)
      let erros = 0
      for (let j = 0; j < m.linhas * AMOSTRAS; j += 3) for (let k = 0; k < m.colunas * AMOSTRAS; k += 3) if (!!a[j * m.colunas * AMOSTRAS + k] === coberto((k + 0.5) * m.px, (j + 0.5) * m.py)) erros++
      expect(erros, ponta).toBeLessThan(5)
    }
  })

  it('casas da grade: inteiras, sem repetir e sem pular no arrasto rápido', () => {
    const c = cenaVazia()
    Object.assign(c.grade, { tamanho: 50, x: 10, y: 0 })
    expect(casasDoTraco(c, [], { x: 20, y: 20 }, { x: 20, y: 20 }, 1)).toEqual([35, 25])
    expect(casasDoTraco(c, [], { x: 20, y: 20 }, { x: 170, y: 20 }, 1)).toEqual([35, 25, 85, 25, 135, 25, 185, 25])
    expect(casasDoTraco(c, [35, 25], { x: 20, y: 20 }, { x: 20, y: 20 }, 1)).toEqual([35, 25])
    expect(casasDoTraco(c, [], { x: 60, y: 50 }, { x: 60, y: 50 }, 2)).toHaveLength(8)
  })

  it('casas de uma grade de hexágonos encostam umas nas outras', () => {
    const c = cenaVazia()
    Object.assign(c.grade, { tamanho: 50, tipo: 'hexagonal' })
    const pontos = casasDoTraco(c, [], { x: 500, y: 500 }, { x: 500, y: 500 }, 3)
    expect(pontos).toHaveLength(14)
    const area = traco('hexagonos', pontos, 50)
    const [x, y] = [0, 1].map((k) => pontos.filter((_, i) => i % 2 === k).reduce((s, n) => s + n, 0) / 7)
    for (let ang = 0; ang < 7; ang += 0.1) for (const r of [10, 25, 40, 55]) expect(cobre(area, x + r * Math.cos(ang), y + r * Math.sin(ang))).toBe(true)
  })

  it('o formato é guardado na cena, e o traço antigo continua redondo', () => {
    const c = cenaVazia()
    c.nevoa = { ligada: true, areas: [traco('losango', [1, 1, 2, 2]), { modo: 'revelar', pontos: [1, 1, 2, 2], largura: 5 }] }
    expect(cenaSchema.parse(c).nevoa.areas).toEqual(c.nevoa.areas)
    expect(partesDoTraco({ pontos: [1, 1, 2, 2], largura: 5 })).toBeNull()
  })
})
