import { describe, expect, it } from 'vitest'
import { cenaParaJogador, cenaSchema, cenaVazia, tokenSchema, type Area, type Cena, type Parede, type Token } from './cena'
import { naVista, vistasDe } from './visao'
import { AMOSTRAS, celulasVistas, comLuzes, emendar, malhaDe, Observador, paredesVistas, pedacosDe, RasterNevoa, Recebido } from './recorte'

const mapa = { imagem: 'a'.repeat(64), largura: 1280, altura: 640, video: false }
const cena = (extra: Partial<Cena> = {}): Cena => ({ ...cenaVazia(), mapa: { ...mapa }, ...extra })
const token = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x, y, tamanho: 1, jogadorMove: true, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, porta: Parede['porta'] = null): Parede => ({ id, x1, y1, x2, y2, porta })
const revelar = (x: number, y: number, l: number, a: number): Area => ({ modo: 'revelar', x, y, l, a })
const dele = (seus: string[] = [], move: string[] = seus, nome = 'Ana') => ({ seus, move, nome })

/** A mesma conta da máscara da tela: a última área que contém o ponto decide. */
function descoberto(areas: Area[], x: number, y: number): boolean {
  let sim = false
  for (const a of areas) {
    let dentro = false
    if (!('pontos' in a)) dentro = x >= a.x && x < a.x + a.l && y >= a.y && y < a.y + a.a
    else if (a.largura) {
      for (let i = 0; i + 3 < a.pontos.length; i += 2) {
        const [xa, ya, xb, yb] = a.pontos.slice(i, i + 4)
        const t = (xb - xa) ** 2 + (yb - ya) ** 2
        const u = t ? Math.max(0, Math.min(1, ((x - xa) * (xb - xa) + (y - ya) * (yb - ya)) / t)) : 0
        if (Math.hypot(x - xa - u * (xb - xa), y - ya - u * (yb - ya)) <= a.largura / 2) dentro = true
      }
    } else {
      let voltas = 0
      for (let i = 0; i < a.pontos.length; i += 2) {
        const k = (i + 2) % a.pontos.length
        const [xa, ya, xb, yb] = [a.pontos[i], a.pontos[i + 1], a.pontos[k], a.pontos[k + 1]]
        if (ya <= y !== yb <= y && xa + ((y - ya) * (xb - xa)) / (yb - ya) <= x) voltas += ya < yb ? 1 : -1
      }
      dentro = voltas !== 0
    }
    if (dentro) sim = a.modo === 'revelar'
  }
  return sim
}

describe('malha', () => {
  it('não muda quando o mapa muda de tamanho na mesa', () => {
    const grande = malhaDe(cena({ mapa: { ...mapa, largura: 4000, altura: 500 } }), mapa)
    expect(grande).toMatchObject({ celula: 10, colunas: 128, linhas: 64 })
    expect(grande.px).toBeCloseTo(4000 / 128 / AMOSTRAS)
    expect(malhaDe(cena(), { largura: 4096, altura: 4096 }).celula).toBe(32)
    expect(malhaDe(cena(), { largura: 300, altura: 200 }).celula).toBe(8)
  })
})

describe('névoa em amostras', () => {
  it('dá o mesmo que a máscara da tela, com áreas sorteadas', () => {
    let semente = 7
    const sorte = (n: number) => ((semente = (semente * 16807) % 2147483647) / 2147483647) * n
    for (let volta = 0; volta < 30; volta++) {
      const areas: Area[] = Array.from({ length: 1 + Math.floor(sorte(6)) }, () => {
        const modo = sorte(1) < 0.6 ? 'revelar' : 'cobrir'
        const pontos = Array.from({ length: 2 * (3 + Math.floor(sorte(5))) }, (_, i) => Math.round(sorte(i % 2 ? 640 : 1280)))
        const tipo = Math.floor(sorte(3))
        return tipo === 0 ? { modo, x: sorte(1200), y: sorte(600), l: sorte(600), a: sorte(400) } : tipo === 1 ? { modo, pontos } : { modo, pontos, largura: 5 + sorte(150) }
      })
      const m = malhaDe(cena(), mapa)
      const a = new RasterNevoa().calcular(m, areas)
      for (let j = 0, i = 0; j < m.linhas * AMOSTRAS; j++)
        for (let k = 0; k < m.colunas * AMOSTRAS; k++, i++) {
          const [x, y] = [(k + 0.5) * m.px, (j + 0.5) * m.py]
          if (!!a[i] !== descoberto(areas, x, y)) throw new Error(`${volta}: ${x},${y} ${JSON.stringify(areas)}`)
        }
    }
  })

  it('aproveita o que já foi pintado e refaz quando uma área some', () => {
    const m = malhaDe(cena(), mapa)
    const r = new RasterNevoa()
    const [a, b] = [revelar(0, 0, 100, 100), revelar(500, 500, 100, 100)]
    const um = r.calcular(m, [a])
    expect(r.calcular(m, [structuredClone(a)])).toBe(um)
    expect(r.calcular(m, [a, b])).toEqual(new RasterNevoa().calcular(m, [a, b]))
    expect(r.calcular(m, [b])).toEqual(new RasterNevoa().calcular(m, [b]))
  })
})

describe('olhar', () => {
  const nevoa = (...areas: Area[]) => ({ ligada: true, areas })

  it('sem névoa e sem visão, não há o que esconder', () => {
    expect(new Observador().olhar(cena({ tokens: [token('a', 10, 10)] }), ['a'])).toBeNull()
  })

  it('sem olhos ou com tudo coberto, não vê nada', () => {
    expect(new Observador().olhar(cena({ visaoLigada: true }), [])!.amostras.some(Boolean)).toBe(false)
    expect(new Observador().olhar(cena({ nevoa: nevoa() }), [])!.amostras.some(Boolean)).toBe(false)
  })

  it('a parede segura a visão e a porta aberta deixa passar', () => {
    const c = cena({ visaoLigada: true, tokens: [token('a', 200, 320)], paredes: [parede('p', 640, 0, 640, 640), parede('d', 640, 0, 640, 640, 'aberta')] })
    const o = new Observador()
    const olhar = o.olhar(c, ['a'])!
    expect(olhar.ve({ x: 600, y: 320 })).toBe(true)
    expect(olhar.ve({ x: 700, y: 320 })).toBe(false)
    c.paredes = c.paredes.slice(1)
    expect(o.olhar(c, ['a'])!.ve({ x: 700, y: 320 })).toBe(true)
  })

  it('no escuro vale o alcance ou o que a luz de alguém clareia', () => {
    const c = cena({ visaoLigada: true, escuro: true, tokens: [token('a', 200, 320, { alcance: 3 }), token('tocha', 900, 320, { luz: 3 })] })
    const olhar = new Observador().olhar(c, ['a'])!
    expect(olhar.ve({ x: 300, y: 320 })).toBe(true)
    expect(olhar.ve({ x: 550, y: 320 })).toBe(false)
    expect(olhar.ve({ x: 900, y: 320 })).toBe(true)
    expect(olhar.luzes.map((l) => l.id)).toEqual(['tocha'])
    c.paredes = [parede('p', 640, 0, 640, 640)]
    expect(new Observador().olhar(c, ['a'])!.luzes).toEqual([])
  })

  it('olha de onde o token saiu enquanto ele é arrastado', () => {
    const c = cena({ visaoLigada: true, tokens: [token('a', 900, 320)], paredes: [parede('p', 640, 0, 640, 640)] })
    const olhar = new Observador().olhar(c, ['a'], mapa, () => ({ x: 200, y: 320 }))!
    expect(olhar.ve({ x: 900, y: 320 })).toBe(false)
  })

  it('a névoa vale por cima da visão', () => {
    const c = cena({ visaoLigada: true, nevoa: nevoa(revelar(0, 0, 400, 640)), tokens: [token('a', 200, 320), token('x', 700, 320)] })
    const olhar = new Observador().olhar(c, ['a'])!
    expect(olhar.ve({ x: 300, y: 320 })).toBe(true)
    expect(olhar.ve({ x: 700, y: 320 })).toBe(false)
    expect(olhar.veToken(c.tokens[1], 70)).toBe(false)
  })
})

describe('paredes que o jogador recebe', () => {
  it('só as que ele viu, e a porta fechada como parede', () => {
    const c = cena({
      visaoLigada: true,
      tokens: [token('a', 200, 320)],
      paredes: [parede('p1', 640, 0, 640, 300), parede('secreta', 640, 300, 640, 340, 'fechada'), parede('p2', 640, 340, 640, 640), parede('atras', 900, 100, 900, 500)],
    })
    const olhar = new Observador().olhar(c, ['a'])!
    expect(paredesVistas(c, olhar).map((p) => p.id)).toEqual(['p1', 'secreta', 'p2'])
    const r = new Recebido()
    const { cena: vista } = r.recortar(c, cenaParaJogador(c, false), 'c1', olhar, dele(['a']), () => 1)
    expect(vista.paredes).toEqual([{ id: 'p0', x1: 640, y1: 0, x2: 640, y2: 640, porta: null }])
  })

  it('emenda só o que está na mesma reta e se encosta', () => {
    const r = emendar([parede('a', 0, 0, 10, 0), parede('b', 20, 0, 10, 0), parede('c', 20, 0, 20, 10), parede('d', 50, 0, 60, 0), parede('e', 20, 10, 20, 5)])
    expect(r.map(({ x1, y1, x2, y2 }) => [x1, y1, x2, y2])).toEqual([[0, 0, 20, 0], [20, 0, 20, 10], [50, 0, 60, 0], [20, 10, 20, 5]])
  })
})

describe('o que cada jogador recebe', () => {
  const montar = (c: Cena, r = new Recebido(), d = dele(['a']), cenaId = 'c1', serie = () => 7) => {
    const olhar = new Observador().olhar(c, ['a'], mapa)
    return { r, ...r.recortar(c, cenaParaJogador(c, false), cenaId, olhar, d, serie) }
  }
  const sala = () =>
    cena({
      visaoLigada: true,
      tokens: [token('a', 200, 320), token('perto', 400, 320), token('longe', 900, 320, { imagem: 'b'.repeat(64) }), token('movel', 1000, 100)],
      paredes: [parede('p', 640, 0, 640, 640)],
      iniciativa: { rodada: 2, vez: 'longe', ordem: [{ id: 'longe', valor: 20 }, { id: 'a', valor: 10 }] },
      efeitos: [{ id: 'e', tipo: 'circulo', cor: '#ffffff', x: 900, y: 300, x2: 950, y2: 300 }],
      desenhos: [
        { id: 'd1', cor: '#ffffff', largura: 3, pontos: [900, 100, 950, 100], autor: null },
        { id: 'd2', cor: '#ffffff', largura: 3, pontos: [900, 100, 950, 100], autor: 'Ana' },
        { id: 'd3', cor: '#ffffff', largura: 3, pontos: [300, 100, 950, 100], autor: null },
      ],
    })

  it('sem quem está atrás da parede, nem na iniciativa, nem a figura, nem o que há em volta', () => {
    const { cena: c, r } = montar(sala())
    expect(c.tokens.map((t) => t.id)).toEqual(['a', 'perto'])
    expect(c.iniciativa).toEqual({ rodada: 1, vez: 'a', ordem: [{ id: 'a', valor: null }] })
    expect(c.efeitos).toEqual([])
    expect(c.desenhos.map((d) => d.id)).toEqual(['d2', 'd3'])
    expect([...r.imagens]).toEqual([])
    expect(cenaSchema.safeParse(c).success).toBe(true)
  })

  it('os que ele move vão sempre, menos embaixo da névoa', () => {
    const c = sala()
    expect(montar(c, undefined, dele(['a'], ['a', 'movel'])).cena.tokens.map((t) => t.id)).toEqual(['a', 'perto', 'movel'])
    c.nevoa = { ligada: true, areas: [revelar(0, 0, 640, 640)] }
    expect(montar(c, undefined, dele(['a'], ['a', 'movel'])).cena.tokens.map((t) => t.id)).toEqual(['a', 'perto'])
  })

  it('o movimento de quem saiu da vista não vai', () => {
    const c = sala()
    const { r } = montar(c)
    const perto = c.tokens[1]
    expect(r.recebeMovimento(perto, 70)).toBe(true)
    expect(r.recebeMovimento({ ...perto, x: 900 }, 70)).toBe(false)
    expect(r.recebeMovimento({ ...c.tokens[0], x: 900 }, 70)).toBe(true)
    expect(r.recebeMovimento(c.tokens[2], 70)).toBe(false)
  })

  it('cada célula vai uma vez; outra cena ou outro mapa recomeça', () => {
    const c = sala()
    let n = 0
    const serie = () => ++n
    const { r } = montar(c, undefined, undefined, 'c1', serie)
    const primeira = r.faltam()
    expect(primeira.length).toBeGreaterThan(0)
    // Nada depois da parede (coluna 64), a não ser a célula encostada nela.
    expect(Math.max(...primeira.map((p) => p.coluna + p.colunas))).toBeLessThanOrEqual(65)
    montar(c, r, undefined, 'c1', serie)
    expect(r.faltam()).toEqual([])
    c.paredes = []
    montar(c, r, undefined, 'c1', serie)
    const resto = r.faltam()
    const celulas = (ps: typeof resto) => ps.reduce((s, p) => s + p.celulas.replaceAll('0', '').length, 0)
    expect(celulas(primeira) + celulas(resto)).toBe(128 * 64)
    expect(r.serie).toBe(1)
    montar(c, r, undefined, 'c2', serie)
    expect(r.serie).toBe(2)
    expect(celulas(r.faltam())).toBe(128 * 64)
  })

  it('quem cai e volta não esquece o que já viu', () => {
    const c = sala()
    const { r } = montar(c)
    const antes = r.faltam()
    c.tokens[0].x = 1200
    montar(c, r)
    const depois = r.faltam()
    const novo = new Recebido()
    novo.continuar(r)
    expect(montar(c, novo, undefined, 'c1', () => 8).cena.paredes).toHaveLength(1)
    const soma = (ps: typeof antes) => ps.reduce((s, p) => s + p.celulas.replaceAll('0', '').length, 0)
    expect([novo.serie, soma(novo.faltam())]).toEqual([8, soma(antes) + soma(depois)])
  })

  it('sem nada escondido, o mapa vai inteiro e as paredes ficam com o mestre', () => {
    const c = { ...sala(), visaoLigada: false }
    const { cena: vista, r } = montar(c)
    expect([r.serie, r.faltam(), vista.paredes]).toEqual([0, [], []])
    expect(vista.tokens).toHaveLength(4)
    expect(r.imagens.has(mapa.imagem)).toBe(true)
  })

  it('mapa em vídeo vai inteiro, mas os tokens escondidos não', () => {
    const c = sala()
    c.mapa!.video = true
    const { r, cena: vista } = montar(c)
    expect([r.serie, r.faltam(), r.imagens.has(mapa.imagem), vista.tokens.length]).toEqual([0, [], true, 2])
  })

  it('a luz de quem não aparece vai sem dizer de quem é', () => {
    // O jogador vê o clarão pela fresta, não a tocha.
    const c = cena({ visaoLigada: true, escuro: true, tokens: [token('a', 200, 100, { alcance: 1 }), token('tocha', 900, 500, { luz: 9 })], paredes: [parede('p', 640, 300, 640, 640)] })
    const { cena: vista, luzes } = montar(c)
    expect(vista.tokens.map((t) => t.id)).toEqual(['a'])
    expect(luzes).toEqual([{ x: 900, y: 500, tamanho: 1, luz: 9 }])
    expect(comLuzes(vista, luzes).tokens[1]).toMatchObject({ nome: '', luz: 9 })
  })
})

describe('a tela do jogador', () => {
  it('chega à mesma vista que o mestre, em salas escuras sorteadas', () => {
    let semente = 11
    const sorte = (n: number) => ((semente = (semente * 16807) % 2147483647) / 2147483647) * n
    const casa = (n: number) => Math.floor(sorte(n)) * 80 + 40
    for (let volta = 0; volta < 60; volta++) {
      const paredes: Parede[] = []
      for (let i = 1; i < 4; i++) for (let j = 0; j < 2; j++) if (sorte(1) > 0.2) paredes.push(parede(`v${i}${j}`, i * 320, j * 320, i * 320, j * 320 + (sorte(1) < 0.5 ? 200 : 320), sorte(1) < 0.2 ? 'fechada' : null))
      for (let i = 0; i < 4; i++) if (sorte(1) > 0.3) paredes.push(parede(`h${i}`, i * 320, 320, i * 320 + (sorte(1) < 0.5 ? 220 : 320), 320))
      const c = cena({
        visaoLigada: true,
        escuro: volta % 4 > 0,
        nevoa: { ligada: volta % 5 === 0, areas: [revelar(100, 0, 900, 400)] },
        paredes,
        tokens: [token('a', casa(16), casa(8), { luz: sorte(1) < 0.5 ? 5 : null }), token('b', casa(16), casa(8), { luz: 8 })],
        luzes: [0, 1].map((i) => ({ id: `l${i}`, x: casa(16), y: casa(8), metros: 8 })),
      })
      const olhar = new Observador().olhar(c, ['a'], mapa)!
      const { cena: vista, luzes } = new Recebido().recortar(c, cenaParaJogador(c, false), 'c1', olhar, dele(['a']), () => 1)
      const vistas = vistasDe(comLuzes(vista, luzes), ['a'], (t) => t)
      const m = olhar.malha
      let erros = 0
      for (let y = m.py * 1.5; y < 640; y += m.py * 5) for (let x = m.px * 1.5; x < 1280; x += m.px * 5) if (olhar.semNevoa({ x, y }) && vistas.some((v) => naVista(v, { x, y }, 0)) !== olhar.ve({ x, y })) erros++
      // Só pode divergir em cima da borda; são mais de cinco mil pontos.
      expect(erros, `volta ${volta}`).toBeLessThan(80)
    }
  })

  it('a parede no escuro só vai se faz sombra onde ele veria', () => {
    // A luz da sala de cima passa pelo vão da direita; a parede do meio está no escuro para quem olha.
    const c = cena({ visaoLigada: true, escuro: true, tokens: [token('a', 200, 500)], luzes: [{ id: 'l', x: 700, y: 100, metros: 12 }], paredes: [parede('meio', 0, 320, 900, 320), parede('longe', 0, 100, 60, 100)] })
    const olhar = new Observador().olhar(c, ['a'], mapa)!
    const { cena: vista } = new Recebido().recortar(c, cenaParaJogador(c, false), 'c1', olhar, dele(['a']), () => 1)
    expect(vista.paredes.map((p) => [p.x1, p.y1, p.x2, p.y2])).toEqual([[0, 320, 900, 320]])
  })
})

describe('pedaços', () => {
  it('cobrem exatamente as células novas, em partes de até 16', () => {
    const m = malhaDe(cena(), mapa)
    const novas = Uint8Array.from({ length: m.colunas * m.linhas }, (_, i) => +(i % 7 === 0 || i % 128 > 100))
    const refeitas = new Uint8Array(novas.length)
    for (const p of pedacosDe(m, novas)) {
      expect(p.colunas <= 16 && p.linhas <= 16 && p.celulas.length === p.colunas * p.linhas).toBe(true)
      ;[...p.celulas].forEach((v, i) => v === '1' && refeitas[(p.linha + Math.floor(i / p.colunas)) * m.colunas + p.coluna + (i % p.colunas)]++)
    }
    expect(refeitas).toEqual(novas)
  })

  it('uma amostra basta para a célula ir', () => {
    const m = malhaDe(cena(), mapa)
    const a = new Uint8Array(m.colunas * m.linhas * AMOSTRAS * AMOSTRAS)
    a[m.colunas * AMOSTRAS * 5 + 9] = 1
    expect([...celulasVistas(m, a)].flatMap((v, i) => (v ? [i] : []))).toEqual([m.colunas + 2])
  })
})
