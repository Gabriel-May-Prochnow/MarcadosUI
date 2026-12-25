import { describe, expect, it } from 'vitest'
import { cenaVazia, tokenSchema, type Parede } from './cena'
import { areaVisivel, comMemoria, comPorta, encostar, enxerga, longeDaParede, naVista, salaEncostada, semParede, semRepetir, usarPorta, vistasDe, type Segmento } from './visao'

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

  it('da beirada do mapa e de cima de uma parede também se vê', () => {
    for (const de of [{ x: 0, y: 400 }, { x: 1000, y: 800 }, { x: 300, y: 0 }]) expect(enxerga(areaVisivel(de, [], contorno), { x: 500, y: 390 })).toBe(true)
    const area = areaVisivel({ x: 500, y: 400 }, [{ x1: 500, y1: 0, x2: 500, y2: 800 }], contorno)
    expect([enxerga(area, { x: 300, y: 400 }), enxerga(area, { x: 700, y: 400 })]).toEqual([true, true])
  })

  it('o token aparece se uma parte dele está à vista, mas não por encostar na parede', () => {
    const c = cenaVazia()
    c.tokens = [tokenSchema.parse({ id: 'a', nome: 'a', imagem: null, cor: '#ffffff', x: 105, y: 105, tamanho: 1, jogadorMove: true })]
    c.paredes = [{ id: 'p', x1: 210, y1: 0, x2: 210, y2: 140, porta: null }, { id: 'q', x1: 0, y1: 140, x2: 210, y2: 140, porta: null }]
    const ve = (x: number, y: number, meio: number) => vistasDe(c, ['a'], (t) => t).some((v) => naVista(v, { x, y }, meio))
    expect(ve(245, 105, 35)).toBe(false)
    expect(ve(245, 105, 70)).toBe(true)
  })
})

describe('paredes e portas', () => {
  const p = (id: string, x1: number, y1: number, x2: number, y2: number, porta: Parede['porta'] = null): Parede => ({ id, x1, y1, x2, y2, porta })
  const ids = () => {
    let n = 0
    return () => `n${n++}`
  }
  const passa = (paredes: Parede[], y: number) => enxerga(areaVisivel({ x: 100, y }, paredes.filter((s) => s.porta !== 'aberta'), { largura: 1000, altura: 1000 }), { x: 900, y })
  const porta = { x1: 502, y1: 300, x2: 498, y2: 400 }
  const abrir = (paredes: Parede[], grossura?: number) => usarPorta(paredes, paredes.find((s) => s.porta)!.id, ids(), grossura)

  it.each([
    ['uma por cima da outra', [p('a', 500, 0, 500, 1000), p('b', 500, 1000, 500, 0)], 1],
    ['uma depois da outra', [p('a', 500, 0, 500, 350), p('b', 500, 350, 500, 1000)], 1],
    ['os dois lados de uma parede grossa', [p('a', 500, 0, 500, 1000), p('b', 515, 0, 515, 1000)], 20],
  ])('a porta abre o vão inteiro: %s', (_, paredes, grossura) => {
    const comEla = comPorta(paredes, porta, 15, ids(), grossura)
    expect(passa(comEla, 350)).toBe(false)
    const aberta = abrir(comEla, grossura)
    expect([passa(aberta, 350), passa(aberta, 200), passa(aberta, 600)]).toEqual([true, false, false])
  })

  it('a porta marcada num vão fecha o vão, de ponta a ponta', () => {
    const comEla = comPorta([p('a', 500, 0, 500, 300), p('b', 500, 400, 500, 1000)], { x1: 501, y1: 292, x2: 500, y2: 409 }, 15, ids())
    expect(comEla.find((s) => s.porta)).toMatchObject({ x1: 500, y1: 300, x2: 500, y2: 400 })
    expect(comEla).toHaveLength(3)
  })

  it('porta de uma cena antiga, com outra parede por cima, abre', () => {
    const paredes = [p('a', 500, 0, 500, 300), p('d', 500, 300, 500, 400, 'fechada'), p('b', 500, 400, 500, 1000), p('c', 500, 0, 500, 1000)]
    expect(passa(abrir(paredes), 350)).toBe(true)
    expect(passa(abrir(abrir(paredes)), 350)).toBe(false)
  })

  it('a parede que cruza a porta fica', () => {
    const comEla = comPorta([p('a', 500, 0, 500, 1000), p('t', 500, 350, 900, 350)], porta, 15, ids())
    expect(comEla.some((s) => s.id === 't')).toBe(true)
  })

  it('apagar a porta fecha a parede; a porta solta só some', () => {
    const fechada = semParede([p('a', 500, 0, 500, 300), p('d', 500, 300, 500, 400, 'aberta'), p('b', 500, 400, 500, 1000)], 'd')
    expect(fechada).toHaveLength(1)
    expect([fechada[0].y1, fechada[0].y2].sort((x, y) => x - y)).toEqual([0, 1000])
    expect(semParede([p('d', 0, 0, 10, 0, 'fechada'), p('a', 0, 50, 10, 50)], 'd').map((s) => s.id)).toEqual(['a'])
  })

  it('paredes novas encostam nas que existem e não se repetem', () => {
    const paredes = [p('a', 500, 0, 500, 300), p('d', 500, 300, 500, 400, 'aberta'), p('b', 500, 400, 500, 1000)]
    expect(encostar(paredes, { x: 508, y: 150 }, 10)).toEqual({ x: 500, y: 150 })
    expect(encostar(paredes, { x: 508, y: 5 }, 10)).toEqual({ x: 500, y: 0 })
    expect(encostar(paredes, { x: 520, y: 150 }, 10)).toEqual({ x: 520, y: 150 })
    expect(salaEncostada(paredes, { x1: 494, y1: 200, x2: 800, y2: 600 }, 10)).toEqual({ x1: 500, y1: 200, x2: 800, y2: 600 })
    // O lado que já tem parede e porta não é refeito: a porta aberta continua aberta.
    expect(semRepetir(paredes, [{ x1: 500, y1: 200, x2: 500, y2: 600 }, { x1: 500, y1: 200, x2: 800, y2: 200 }])).toEqual([{ x1: 500, y1: 200, x2: 800, y2: 200 }])
  })

  it('a luz posta em cima da parede fica de um lado só', () => {
    expect(longeDaParede([p('a', 500, 0, 500, 1000)], { x: 503, y: 200 }, 8)).toEqual({ x: 508, y: 200 })
    expect(longeDaParede([p('a', 500, 0, 500, 1000)], { x: 520, y: 200 }, 8)).toEqual({ x: 520, y: 200 })
    expect(Math.abs(longeDaParede([p('a', 500, 0, 500, 1000)], { x: 500, y: 200 }, 8).x - 500)).toBe(8)
  })
})
