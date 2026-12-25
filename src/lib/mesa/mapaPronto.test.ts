import { describe, expect, it } from 'vitest'
import { cenaParaJogador, cenaSchema, cenaVazia, LIMITE_PAREDES, tokenSchema } from './cena'
import { aplicarMapaPronto, ehMapaPronto, lerMapaPronto } from './mapaPronto'
import { Observador } from './recorte'
import { atravessa } from './visao'

const imagem = btoa('\x89PNG' + 'x'.repeat(200))
const arquivo = (extra: object = {}) =>
  JSON.stringify({
    format: 0.3,
    resolution: { map_origin: { x: 1, y: 1 }, map_size: { x: 20, y: 10 }, pixels_per_grid: 100 },
    line_of_sight: [[{ x: 1, y: 1 }, { x: 6, y: 1 }, { x: 11, y: 1 }, { x: 11, y: 6 }]],
    portals: [{ position: { x: 11, y: 7 }, bounds: [{ x: 11, y: 6 }, { x: 11, y: 8 }], closed: true }],
    lights: [{ position: { x: 3, y: 3 }, range: 4, color: 'ffffff' }],
    image: imagem,
    ...extra,
  })

describe('mapa pronto', () => {
  it('lê grade, paredes, portas e luzes', () => {
    const m = lerMapaPronto(arquivo())
    expect(m.imagem.type).toBe('image/png')
    // O ponto no meio da reta sai.
    expect(m.paredes).toEqual([{ x1: 0, y1: 0, x2: 10, y2: 0 }, { x1: 10, y1: 0, x2: 10, y2: 5 }])
    const cena = cenaVazia()
    cena.mapa = { imagem: 'a'.repeat(64), largura: 1000, altura: 500, video: false }
    let n = 0
    aplicarMapaPronto(cena, m, () => `i${n++}`)
    expect(cena.grade.tamanho).toBe(50)
    expect(cena.paredes.map((p) => [p.x1, p.y1, p.x2, p.y2, p.porta])).toEqual([[0, 0, 500, 0, null], [500, 0, 500, 250, null], [500, 250, 500, 350, 'fechada']])
    expect(cena.luzes).toEqual([{ id: 'i3', x: 100, y: 100, metros: 6 }])
    expect(cenaSchema.safeParse(cena).success).toBe(true)
    expect(cenaParaJogador(cena, false).luzes).toEqual([])
  })
  it('simplifica uma caverna enorme até caber', () => {
    const volta = Array.from({ length: 9000 }, (_, i) => ({ x: 10 + 8 * Math.cos(i / 1432) + Math.sin(i) * 0.05, y: 5 + 4 * Math.sin(i / 1432) }))
    const { paredes } = lerMapaPronto(arquivo({ line_of_sight: [volta] }))
    expect(paredes.length).toBeGreaterThan(20)
    expect(paredes.length).toBeLessThan(LIMITE_PAREDES)
  })
  it('recusa o que não entende', () => {
    expect(() => lerMapaPronto('{')).toThrow(/estragado/)
    expect(() => lerMapaPronto('{}')).toThrow(/entender/)
    expect(() => lerMapaPronto(arquivo({ image: '%'.repeat(200) }))).toThrow(/imagem/)
    expect([ehMapaPronto('Casa.DD2VTT'), ehMapaPronto('casa.png')]).toEqual([true, false])
  })
})

describe('paredes que seguram', () => {
  const parede = [{ x1: 100, y1: 0, x2: 100, y2: 100 }]
  it('barra quem atravessa ou para em cima, e solta quem sai de cima', () => {
    expect(atravessa(parede, { x: 50, y: 50 }, { x: 150, y: 50 })).toBe(true)
    expect(atravessa(parede, { x: 50, y: 50 }, { x: 100, y: 50 })).toBe(true)
    expect(atravessa(parede, { x: 100, y: 50 }, { x: 150, y: 50 })).toBe(false)
    expect(atravessa(parede, { x: 50, y: 50 }, { x: 90, y: 50 })).toBe(false)
    expect(atravessa(parede, { x: 50, y: 150 }, { x: 150, y: 150 })).toBe(false)
  })
})

describe('luz parada', () => {
  it('no escuro, mostra o lugar iluminado e quem está nele', () => {
    const cena = { ...cenaVazia(), visaoLigada: true, escuro: true, luzes: [{ id: 'l', x: 700, y: 700, metros: 3 }] }
    const token = (id: string, x: number) => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x, y: 700, tamanho: 1, jogadorMove: true })
    cena.tokens = [token('eu', 100), token('claro', 750), token('escuro', 1200)]
    const olhar = new Observador().olhar(cena, ['eu'])!
    expect(cena.tokens.map((t) => olhar.veToken(t, 70))).toEqual([true, true, false])
    expect(olhar.luzes).toHaveLength(1)
  })
})
