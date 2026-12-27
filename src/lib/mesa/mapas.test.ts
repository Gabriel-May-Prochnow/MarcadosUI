import { describe, expect, it } from 'vitest'
import { cenaParaJogador, cenaSchema, cenaVazia, dimensoes, imagensDaCena, lerCena, mapasDa, tokenSchema, vaiInteiro, type Cena, type MapaNaCena } from './cena'
import { emCasas, losangoDe } from './chao'
import { cabem, empilharMapa, encaixarMapa, girarMapa, guardarMapas, imagemDoConjunto, lugarDoMapaNovo, mapaEm, mudarMapa, ondeEstava, tirarMapa } from './mapas'
import { Observador, Recebido } from './recorte'

const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const C = 'c'.repeat(64)
const mapa = (id: string, imagem: string, x: number, y: number, largura = 700, altura = 700, mais: Partial<MapaNaCena> = {}): MapaNaCena => ({ id, imagem, x, y, largura, altura, giro: 0, video: false, ...mais })
const token = (id: string, x: number, y: number, mais = {}) => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x, y, tamanho: 1, jogadorMove: true, ...mais })

/** Dois mapas de 10 × 10 quadrados, lado a lado, com coisas em cima do segundo. */
function dois(): Cena {
  const c = cenaVazia()
  guardarMapas(c, [mapa('mapa', A, 0, 0), mapa('b', B, 700, 0)])
  c.tokens = [token('ana', 105, 105), token('bia', 805, 105)]
  c.paredes = [{ id: 'p', x1: 770, y1: 70, x2: 770, y2: 210, porta: null }]
  c.nevoa.areas = [{ modo: 'revelar', x: 770, y: 0, l: 140, a: 70 }, { modo: 'revelar', x: 0, y: 0, l: 1400, a: 70 }]
  c.luzes = [{ id: 'l', x: 875, y: 175, metros: 6 }]
  return c
}

describe('vários mapas na cena', () => {
  it('cena e cópia antigas, com um mapa só, abrem iguais', () => {
    const { mapas: _, ...antiga } = { ...cenaVazia(), mapa: { imagem: A, largura: 1400, altura: 1050, video: false } }
    const { cena, inteira } = lerCena(JSON.parse(JSON.stringify(antiga)))
    expect(inteira).toBe(true)
    expect(cena.mapa).toEqual({ imagem: A, largura: 1400, altura: 1050, video: false })
    expect(dimensoes(cena)).toEqual({ largura: 1400, altura: 1050 })
    expect(mapasDa(cena)).toEqual([mapa('mapa', A, 0, 0, 1400, 1050)])
  })

  it('o tabuleiro vai até a borda do último mapa, e as imagens são de todos', () => {
    const c = dois()
    expect(dimensoes(c)).toEqual({ largura: 1400, altura: 700 })
    expect(imagensDaCena(c)).toEqual([A, B])
    expect(cenaSchema.safeParse(c).success).toBe(true)
    expect(cenaParaJogador(c, false).mapas).toHaveLength(1)
  })

  it('mapa estragado sai sem levar os outros', () => {
    const c = dois()
    const { cena, inteira } = lerCena({ ...c, mapas: [...c.mapas, { id: 'x', imagem: 'nada', largura: 5, altura: 5 }] })
    expect(inteira).toBe(false)
    expect(mapasDa(cena).map((m) => m.id)).toEqual(['mapa', 'b'])
  })

  it('mapa à esquerda e acima empurra a cena, e a grade continua casada', () => {
    const c = dois()
    c.grade.x = 10
    guardarMapas(c, [...mapasDa(c), mapa('c', C, -350, -100)])
    expect(mapasDa(c).map((m) => [m.id, m.x, m.y])).toEqual([['mapa', 350, 100], ['b', 1050, 100], ['c', 0, 0]])
    expect(c.origem).toEqual({ x: 350, y: 100 })
    expect(c.tokens[0]).toMatchObject({ x: 455, y: 205 })
    expect(c.paredes[0]).toMatchObject({ x1: 1120, y1: 170 })
    expect(c.nevoa.areas[0]).toMatchObject({ x: 1120, y: 100, l: 140, a: 70 })
    expect(c.grade).toMatchObject({ x: 10, y: 30 })
  })

  it('mover leva só o que está inteiro em cima do mapa', () => {
    const c = dois()
    expect(mudarMapa(c, 'b', { y: 140 }, true)).toBe(true)
    expect(c.tokens.map((t) => [t.x, t.y])).toEqual([[105, 105], [805, 245]])
    expect(c.paredes[0]).toMatchObject({ x1: 770, y1: 210, y2: 350 })
    expect(c.luzes[0]).toMatchObject({ x: 875, y: 315 })
    expect(c.nevoa.areas).toMatchObject([{ x: 770, y: 140 }, { x: 0, y: 0, l: 1400 }])
    const parado = dois()
    mudarMapa(parado, 'b', { y: 140 }, false)
    expect(parado.tokens[1]).toMatchObject({ x: 805, y: 105 })
  })

  it('o que está debaixo de outro mapa é do que aparece', () => {
    const c = dois()
    guardarMapas(c, [...mapasDa(c), mapa('c', C, 700, 0, 210, 210)])
    mudarMapa(c, 'b', { y: 700 }, true)
    expect(c.tokens[1]).toMatchObject({ x: 805, y: 105 })
  })

  it('esticar e girar acompanham o desenho; quatro giros voltam ao começo', () => {
    const c = dois()
    mudarMapa(c, 'b', { largura: 1400, altura: 1400 }, true)
    expect(c.tokens[1]).toMatchObject({ x: 910, y: 210 })
    const g = dois()
    const antes = JSON.stringify([g.tokens, g.paredes, g.nevoa, g.luzes])
    girarMapa(g, 'b', true)
    // Canto de cima à esquerda vai para o de cima à direita.
    expect(g.tokens[1]).toMatchObject({ x: 1295, y: 105 })
    expect(g.nevoa.areas[0]).toMatchObject({ x: 1330, y: 70, l: 70, a: 140 })
    for (let i = 0; i < 3; i++) girarMapa(g, 'b', true)
    expect(JSON.stringify([g.tokens, g.paredes, g.nevoa, g.luzes])).toBe(antes)
  })

  it('empilhar troca a ordem e tirar deixa o resto; o último não sai', () => {
    const c = dois()
    empilharMapa(c, 'mapa', true)
    expect(mapasDa(c).map((m) => m.id)).toEqual(['b', 'mapa'])
    tirarMapa(c, 'mapa')
    // Sobrou o da direita: ele vem para o canto, com o que tem em cima.
    expect(mapasDa(c)).toEqual([mapa('b', B, 0, 0)])
    expect(c.tokens.map((t) => [t.x, t.y])).toEqual([[0, 105], [105, 105]])
    tirarMapa(c, 'b')
    expect(c.mapa?.imagem).toBe(B)
  })

  it('não deixa o conjunto passar do que a mesa aguenta', () => {
    const c = dois()
    const antes = JSON.stringify(c)
    expect(mudarMapa(c, 'b', { x: 19_900 }, true)).toBe(false)
    expect(JSON.stringify(c)).toBe(antes)
    expect(cabem(mapasDa(c))).toBe(true)
  })

  it('encaixe anda de quadrado em quadrado; sem ele, gruda na borda do vizinho', () => {
    const c = dois()
    const b = mapasDa(c)[1]
    expect(encaixarMapa(c, b, 745, 30, 10)).toEqual({ x: 770, y: 0 })
    expect(encaixarMapa(c, b, 706, 33, 10, false)).toEqual({ x: 700, y: 33 })
    expect(encaixarMapa(c, b, -694, 705, 10, false)).toEqual({ x: -700, y: 700 })
  })

  it('na grade isométrica, o mapa anda de losango em losango e as linhas acompanham o conjunto', () => {
    for (const tipo of ['isometrica', 'dimetrica'] as const) {
      const c = dois()
      Object.assign(c.grade, { tipo, encaixar: true })
      const { largura, altura } = losangoDe(c.grade)
      const b = mapasDa(c)[1]
      const p = encaixarMapa(c, b, b.x + largura / 2 + 3, b.y + altura / 2 - 3, 10)
      expect(p.x).toBeCloseTo(b.x + largura / 2)
      expect(p.y).toBeCloseTo(b.y + altura / 2)
      // Para a esquerda do outro: tudo é empurrado, e a grade continua no mesmo lugar do desenho.
      expect(mudarMapa(c, 'b', { x: -700, y: -50 }, false)).toBe(true)
      const casas = emCasas(c.grade, c.grade.x - 700, c.grade.y - 50)
      for (const n of [casas.i, casas.j]) expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6)
    }
  })

  it('mapa novo entra à direita, com os quadrados do tamanho dos da cena', () => {
    const c = dois()
    expect(lugarDoMapaNovo(c, { largura: 1000, altura: 500 }, 0.7)).toEqual({ x: 1400, y: 0, largura: 700, altura: 350, giro: 0 })
    // Margem de meio quadrado no desenho: entra deslocado, e as linhas batem.
    const l = lugarDoMapaNovo(c, { largura: 1000, altura: 500 }, 0.7, { x: 50, y: 50 })
    expect((l.x + 35) % 70).toBe(0)
    expect(Math.abs(l.x - 1400)).toBeLessThanOrEqual(35)
  })

  it('a imagem do conjunto segue o mapa mais detalhado e tem teto', () => {
    const c = dois()
    const tamanho = (n: number) => () => ({ largura: n, altura: n })
    expect(imagemDoConjunto(c, tamanho(1400), vaiInteiro)).toEqual({ largura: 2800, altura: 1400 })
    const grande = imagemDoConjunto(c, tamanho(8000), vaiInteiro)!
    expect(grande.largura * grande.altura).toBeLessThan(32_100_000)
    c.mapa!.video = c.mapas[0].video = true
    expect(imagemDoConjunto(c, tamanho(1400), vaiInteiro)).toBeUndefined()
  })

  it('sabe onde cada pedaço do mapa estava antes', () => {
    const antes = [mapa('mapa', A, 0, 0), mapa('b', B, 700, 0)]
    const agora = [mapa('mapa', A, 0, 0), mapa('b', B, 0, 700), mapa('c', C, 700, 0)]
    expect(ondeEstava(antes, agora, { x: 100, y: 800 })).toEqual({ x: 800, y: 100 })
    expect(ondeEstava(antes, agora, { x: 800, y: 100 })).toBeNull()
    expect(mapaEm(agora, { x: 800, y: 800 })).toBeUndefined()
  })
})

describe('o que o jogador recebe com vários mapas', () => {
  const imagem = (c: Cena) => imagemDoConjunto(c, () => ({ largura: 700, altura: 700 }), vaiInteiro)
  let serie = 0
  const mandar = (r: Recebido, c: Cena) => {
    const olhar = new Observador().olhar(c, ['ana'], imagem(c))
    const { cena } = r.recortar(c, cenaParaJogador(c, false), 'cena', olhar, { seus: ['ana'], move: ['ana'], nome: 'Ana' }, () => ++serie)
    return { cena, pedacos: r.faltam() }
  }
  /** Lugares da cena cobertos pelos pedaços. */
  const veio = (c: Cena, pedacos: ReturnType<Recebido['faltam']>, x: number, y: number) =>
    pedacos.some((p) => {
      const f = p.largura / dimensoes(c).largura
      const [i, j] = [Math.floor((x * f) / p.celula) - p.coluna, Math.floor((y * f) / p.celula) - p.linha]
      return i >= 0 && j >= 0 && i < p.colunas && j < p.linhas && p.celulas[j * p.colunas + i] === '1'
    })

  it('com névoa, só vai o revelado, e os arquivos dos mapas parados não vão', () => {
    const c = dois()
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 350, a: 700 }] }
    const r = new Recebido()
    const { cena, pedacos } = mandar(r, c)
    expect(cena.tokens.map((t) => t.id)).toEqual(['ana'])
    expect(veio(c, pedacos, 100, 100)).toBe(true)
    expect(veio(c, pedacos, 800, 100)).toBe(false)
    expect([...r.imagens]).toEqual([])
  })

  it('mapa animado no meio dos parados vai inteiro, e só ele', () => {
    const c = dois()
    c.mapas[0].video = true
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 0, y: 0, l: 350, a: 700 }] }
    const r = new Recebido()
    mandar(r, c)
    expect(r.serie).toBeGreaterThan(0)
    expect([...r.imagens]).toEqual([B])
  })

  it('o que já foi visto acompanha o mapa, e um mapa novo no lugar continua escondido', () => {
    const c = dois()
    c.nevoa = { ligada: true, areas: [{ modo: 'revelar', x: 700, y: 0, l: 350, a: 700 }] }
    const r = new Recebido()
    expect(veio(c, mandar(r, c).pedacos, 800, 100)).toBe(true)
    c.nevoa.areas = []
    const depois = dois()
    depois.nevoa = { ligada: true, areas: [] }
    guardarMapas(depois, [mapa('mapa', A, 0, 0), mapa('b', B, 0, 700), mapa('c', C, 700, 0)])
    const { pedacos } = mandar(r, depois)
    expect(veio(depois, pedacos, 100, 800)).toBe(true)
    expect(veio(depois, pedacos, 800, 100)).toBe(false)
    expect(veio(depois, pedacos, 500, 800)).toBe(false)
  })
})
