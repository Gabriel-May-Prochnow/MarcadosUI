import { describe, expect, it } from 'vitest'
import { noAlcance } from './alcance'
import { cenaSorteada, gabarito, sorteio, telaDe, token } from './bancada'
import { cenaSchema, cenaVazia, gradePelaMarcacao, lugarLivre, medir, posicaoFinal, type Cena } from './cena'
import { achatamento, cantosNoChao, deCasas, emCasas, losangoDe } from './chao'
import { comMetros, desenhoDoEfeito, efeitoArrastado, metrosDoEfeito, naArea, type Forma } from './efeitos'
import { casasDoTraco, partesDoTraco, pontaDaGrade } from './pincel'

/** Losangos de 100 por 50 (ou 100 por 57,7), a partir do meio do alto do mapa. */
const LADO = 100 / Math.SQRT2
const cenaIso = (tipo: 'isometrica' | 'dimetrica' = 'dimetrica', extra: Partial<Cena> = {}): Cena => {
  const c = cenaVazia()
  Object.assign(c.grade, { tipo, tamanho: LADO, metros: 1.5, x: 0, y: 0 })
  return Object.assign(c, { mapa: { imagem: 'a'.repeat(64), largura: 1000, altura: 1000, video: false } }, extra)
}
const TIPOS = ['isometrica', 'dimetrica'] as const

describe('grade isométrica', () => {
  it('a 2 por 1 tem o dobro da largura; a outra tem os lados a 30 graus', () => {
    expect(losangoDe(cenaIso().grade)).toMatchObject({ largura: expect.closeTo(100), altura: expect.closeTo(50) })
    const { largura, altura } = losangoDe(cenaIso('isometrica').grade)
    expect((Math.atan2(altura, largura) * 180) / Math.PI).toBeCloseTo(30)
  })

  it.each(TIPOS)('casas e pixels vão e voltam: %s', (tipo) => {
    const { grade } = cenaIso(tipo)
    const p = deCasas(grade, 3, -2)
    expect(emCasas(grade, p.x, p.y)).toEqual({ i: expect.closeTo(3), j: expect.closeTo(-2) })
  })

  it.each([
    [1, 510, 270, 500, 275],
    [1, 540, 251, 550, 250],
    [2, 510, 260, 500, 250],
    [3, 510, 270, 500, 275],
  ])('token de lado %i encaixa no losango', (tamanho, x, y, px, py) => {
    expect(posicaoFinal(cenaIso(), { tamanho }, x, y)).toEqual({ x: expect.closeTo(px), y: expect.closeTo(py) })
    expect(posicaoFinal(cenaIso(), { tamanho }, x, y, false)).toEqual({ x, y })
  })

  it.each(TIPOS)('na beirada, a casa escolhida fica dentro do mapa: %s', (tipo) => {
    const c = cenaIso(tipo)
    const { entre } = sorteio(7)
    for (let i = 0; i < 300; i++) {
      const p = posicaoFinal(c, { tamanho: 1 }, i % 2 ? entre(-20, 30) : entre(0, 1000), i % 3 ? entre(980, 1020) : entre(0, 1000))
      expect(p.x >= 0 && p.x <= 1000 && p.y >= 0 && p.y <= 1000).toBe(true)
      expect(posicaoFinal(c, { tamanho: 1 }, p.x, p.y)).toEqual({ x: expect.closeTo(p.x), y: expect.closeTo(p.y) })
    }
  })

  it('quem entra num losango ocupado vai para o vizinho, sem cobrir ninguém', () => {
    const c = cenaIso()
    for (let i = 0; i < 9; i++) c.tokens.push(token(`t${i}`, lugarLivre(c, { tamanho: 1 }, 500, 275)))
    const casas = c.tokens.map((t) => emCasas(c.grade, t.x, t.y)).map(({ i, j }) => `${i.toFixed(1)} ${j.toFixed(1)}`)
    expect(new Set(casas).size).toBe(9)
    const [a, ...resto] = c.tokens.map((t) => emCasas(c.grade, t.x, t.y))
    expect(resto.every((b) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j)) < 1.01)).toBe(true)
  })

  it.each(TIPOS)('a régua conta as casas iguais nos dois sentidos: %s', (tipo) => {
    const c = cenaIso(tipo)
    const de = { x: 500, y: 300 }
    for (const [i, j] of [[4, 0], [0, 4], [-4, 0], [0, -4]]) {
      const p = deCasas(c.grade, i, j)
      expect(medir(c, de, { x: de.x + p.x, y: de.y + p.y })).toBe('4 quadrados · 6 m')
    }
  })

  it.each(TIPOS)('alinhar à mão acha a grade desenhada: %s', (tipo) => {
    const { grade } = cenaIso(tipo)
    const { largura, altura } = losangoDe(grade)
    // Bloco de 3 × 3 com a ponta de cima em (430, 210).
    const g = gradePelaMarcacao({ x: 430 - 1.5 * largura, y: 210, l: 3 * largura, a: 3 * altura }, 3, tipo)!
    expect(g.tamanho).toBeCloseTo(LADO)
    const c = emCasas(grade, 430 - g.x, 210 - g.y)
    expect([Math.abs(c.i - Math.round(c.i)), Math.abs(c.j - Math.round(c.j))]).toEqual([expect.closeTo(0), expect.closeTo(0)])
  })

  it('o toque pega os oito vizinhos do chão, e nenhum depois deles', () => {
    const c = cenaIso()
    const eu = token('eu', { x: 500, y: 275 })
    c.tokens.push(eu)
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const p = deCasas(c.grade, i, j)
      if (i || j) c.tokens.push(token(`${i} ${j}`, { x: 500 + p.x, y: 275 + p.y }))
    }
    const ids = noAlcance(c, eu, 'toque').map((t) => t.id)
    expect(ids).toHaveLength(8)
    expect(ids.every((id) => id.split(' ').every((n) => Math.abs(+n) <= 1))).toBe(true)
  })

  it.each(TIPOS)('círculo, cone e linha pegam os mesmos tokens que num mapa visto de cima: %s', (tipo) => {
    const iso = cenaIso(tipo)
    const k = achatamento(iso.grade)
    const plana = cenaIso()
    Object.assign(plana.grade, { tipo: 'quadrada' })
    const { entre } = sorteio(3)
    for (let i = 0; i < 300; i++) {
      const p = { x: entre(0, 1000), y: entre(0, 500) }
      plana.tokens.push(token(`t${i}`, { x: p.x, y: p.y * k }, { tamanho: i % 3 ? 1 : 2 }))
      iso.tokens.push(token(`t${i}`, p, { tamanho: i % 3 ? 1 : 2 }))
    }
    for (const t of ['circulo', 'cone', 'linha'] as const) {
      const e: Forma = { tipo: t, x: 480, y: 200, x2: 700, y2: 290 }
      const deCima = naArea(plana, { ...e, y: e.y * k, y2: e.y2 * k }).map((x) => x.id)
      expect(deCima.length).toBeGreaterThan(2)
      expect(naArea(iso, e).map((x) => x.id)).toEqual(deCima)
    }
  })

  it('a área acompanha a grade e o tamanho em metros', () => {
    const c = cenaIso()
    const e = efeitoArrastado(c, 'circulo', { x: 503, y: 252 }, { x: 500, y: 330 })
    expect(e).toMatchObject({ x: expect.closeTo(500), y: expect.closeTo(250) })
    expect(metrosDoEfeito(c, e)).toBeCloseTo(3)
    expect(metrosDoEfeito(c, comMetros(c, e, 9))).toBeCloseTo(9)
    // Raio de 6 casas: 424 de largura e metade de altura.
    expect(desenhoDoEfeito(c, { tipo: 'circulo', x: 500, y: 250, x2: 500 + 6 * LADO, y2: 250 })).toContain('a424.26 212.13')
  })

  it.each(TIPOS)('o pincel de casas pinta losangos inteiros: %s', (tipo) => {
    const c = cenaIso(tipo)
    const { altura } = losangoDe(c.grade)
    const pontos = casasDoTraco(c, [], { x: 500, y: altura * 5.5 }, { x: 500, y: altura * 5.5 }, 1)
    expect(pontos).toEqual([500, expect.closeTo(altura * 5.5, 0)])
    const [p] = partesDoTraco({ pontos, largura: LADO, ponta: pontaDaGrade(c.grade) })!
    expect(Math.max(...p.filter((_, i) => !(i % 2))) - Math.min(...p.filter((_, i) => !(i % 2)))).toBeCloseTo(100)
    expect(Math.max(...p.filter((_, i) => i % 2)) - Math.min(...p.filter((_, i) => i % 2))).toBeCloseTo(altura)
    expect(casasDoTraco(c, [], { x: 500, y: 300 }, { x: 500, y: 300 }, 3)).toHaveLength(18)
  })

  it('a sala marcada tem os lados ao longo dos losangos', () => {
    const { grade } = cenaIso()
    const [a, b, c, d] = cantosNoChao(grade, { x: 500, y: 100 }, { x: 550, y: 225 })
    expect([a, c]).toEqual([{ x: 500, y: 100 }, { x: 550, y: 225 }])
    for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]]) expect(Math.abs((q.y - p.y) / (q.x - p.x))).toBeCloseTo(0.5)
  })

  it('cena guardada antes da grade isométrica continua valendo', () => {
    const antiga = JSON.parse(JSON.stringify(cenaVazia()))
    antiga.tokens = [{ id: 'a', nome: 'a', imagem: null, cor: '#ffffff', x: 1, y: 1, tamanho: 1, jogadorMove: true }]
    expect(cenaSchema.parse(antiga).tokens[0].deitado).toBe(false)
  })
})

// A cena sorteada é vista de cima; encolhida na altura, tem de mostrar exatamente as mesmas coisas.
describe('visão, luz e névoa na grade isométrica', () => {
  const encolher = (c: Cena, tipo: (typeof TIPOS)[number]): Cena => {
    const r = structuredClone(c)
    const k = achatamento({ tipo })
    r.grade.tipo = tipo
    r.mapa!.altura = Math.ceil(r.mapa!.altura / k)
    for (const t of [...r.tokens, ...r.luzes]) t.y /= k
    for (const p of r.paredes) [p.y1, p.y2] = [p.y1 / k, p.y2 / k]
    for (const a of r.nevoa.areas) if (!('pontos' in a)) [a.y, a.a] = [a.y / k, a.a / k]
    return r
  }
  it.each(Array.from({ length: 40 }, (_, i) => i + 1))('cena %i', (semente) => {
    const { cena, olhos } = cenaSorteada(semente)
    // O pincel redondo é redondo na tela, não no chão.
    cena.nevoa.areas = cena.nevoa.areas.filter((a) => !('pontos' in a))
    const tipo = TIPOS[semente % 2]
    const k = achatamento({ tipo })
    const certo = gabarito(cena, olhos)
    const tela = telaDe(encolher(cena, tipo), olhos)
    const folga = 8
    const erradas: string[] = []
    let pontos = 0
    for (let y = 16; y < 640; y += 40) for (let x = 12; x < 1280; x += 40) {
      const ve = certo({ x, y })
      if ([[folga, 0], [-folga, 0], [0, folga], [0, -folga], [folga, folga], [-folga, folga], [folga, -folga], [-folga, -folga]].some(([dx, dy]) => certo({ x: x + dx, y: y + dy }) !== ve)) continue
      pontos++
      const p = { x, y: y / k }
      if (tela.mostra(p) !== ve) erradas.push(`jogador ${x} ${y}`)
      if (tela.olhar && tela.olhar.ve(p) !== ve) erradas.push(`mestre ${x} ${y}`)
    }
    expect(pontos).toBeGreaterThan(100)
    expect(erradas).toEqual([])
  })
})
