import { describe, expect, it } from 'vitest'
import { conferirNevoa, tokenCoberto } from '../../mesa/nevoa'
import { cenaSchema, cenaVazia, type Area } from './cena'
import { comMetros } from './efeitos'

describe('névoa sobre um ponto', () => {
  const revelar = { modo: 'revelar', x: 100, y: 100, l: 200, a: 200 } satisfies Area

  it('sem áreas, tudo está coberto', () => {
    expect(conferirNevoa([])(10, 10)).toBe(true)
  })

  it('vale a última área que passa pelo ponto', () => {
    const cobrir = { modo: 'cobrir', x: 150, y: 150, l: 50, a: 50 } satisfies Area
    expect(conferirNevoa([revelar, cobrir])(170, 170)).toBe(true)
    expect(conferirNevoa([cobrir, revelar])(170, 170)).toBe(false)
    expect(conferirNevoa([revelar, cobrir])(120, 120)).toBe(false)
  })

  it('polígono em L não conta a parte de fora', () => {
    const l = conferirNevoa([{ modo: 'revelar', pontos: [0, 0, 100, 0, 100, 30, 30, 30, 30, 100, 0, 100] }])
    expect(l(80, 15)).toBe(false)
    expect(l(15, 80)).toBe(false)
    expect(l(80, 80)).toBe(true)
  })

  it('pincel vale até meia largura do traço, também num clique só', () => {
    const traco = conferirNevoa([{ modo: 'revelar', pontos: [0, 50, 100, 50], largura: 20 }])
    expect(traco(50, 59)).toBe(false)
    expect(traco(50, 61)).toBe(true)
    const circulo = conferirNevoa([{ modo: 'revelar', pontos: [50, 50, 50, 50], largura: 20 }])
    expect(circulo(57, 57)).toBe(false)
    expect(circulo(58, 58)).toBe(true)
  })

  it('token só some se estiver todo coberto', () => {
    const coberto = conferirNevoa([revelar])
    expect(tokenCoberto(coberto, { x: 80, y: 200 }, 35)).toBe(false)
    expect(tokenCoberto(coberto, { x: 50, y: 200 }, 35)).toBe(true)
  })
})

it('área de efeito com metros demais continua valendo na cena', () => {
  const cena = cenaVazia()
  cena.grade.metros = 0.01
  const e = comMetros(cena, { id: 'e', tipo: 'linha' as const, cor: '#ffffff', x: 20_000, y: 0, x2: 20_100, y2: 0 }, 10_000)
  expect(cenaSchema.safeParse({ ...cena, efeitos: [e] }).success).toBe(true)
})
