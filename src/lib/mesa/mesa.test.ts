import { describe, expect, it } from 'vitest'
import { cenaSchema, cenaVazia, dentroDoMapa, imagensDaCena, iniciais, posicaoFinal, proximaCor, tamanhoGradeInicial, type Token } from './cena'
import { lerDoJogador, lerDoMestre, LIMITE_IMAGEM, ReceptorImagens, type Cabecalho } from './protocolo'

const H1 = 'a'.repeat(64)
const H2 = 'b'.repeat(64)
const token = (m: Partial<Token> = {}): Token => ({
  id: 't1', nome: 'Goblin', imagem: null, cor: '#2fbfa5', x: 35, y: 35, tamanho: 1, jogadorMove: true, ...m,
})

describe('cena da mesa', () => {
  it('a cena vazia passa pelo esquema', () => {
    expect(cenaSchema.safeParse(cenaVazia()).success).toBe(true)
  })

  it('encaixa lado ímpar no meio do quadrado e lado par na linha', () => {
    const c = cenaVazia()
    expect(posicaoFinal(c, { tamanho: 1 }, 80, 100)).toEqual({ x: 105, y: 105 })
    expect(posicaoFinal(c, { tamanho: 2 }, 80, 100)).toEqual({ x: 70, y: 70 })
    expect(posicaoFinal(c, { tamanho: 0.5 }, 80, 100)).toEqual({ x: 105, y: 105 })
  })

  it('sem encaixe só segura dentro do mapa', () => {
    const c = cenaVazia()
    c.grade.encaixar = false
    expect(posicaoFinal(c, { tamanho: 1 }, 81.5, 100)).toEqual({ x: 81.5, y: 100 })
    expect(dentroDoMapa(c, -50, 99999)).toEqual({ x: 0, y: 1400 })
  })

  it('na beirada de um mapa que não é múltiplo da grade, fica no último quadrado', () => {
    const c = { ...cenaVazia(), mapa: { imagem: H1, largura: 150, altura: 150 } }
    expect(posicaoFinal(c, { tamanho: 1 }, 150, 0)).toEqual({ x: 105, y: 35 })
  })

  it('lista as imagens sem repetir, com o mapa primeiro', () => {
    const c = cenaVazia()
    c.tokens = [token({ imagem: H2 }), token({ id: 't2', imagem: H2 }), token({ id: 't3' })]
    c.mapa = { imagem: H1, largura: 10, altura: 10 }
    expect(imagensDaCena(c)).toEqual([H1, H2])
  })

  it('iniciais, cor nova e grade inicial', () => {
    expect(iniciais('Roberto de Córdova')).toBe('RC')
    expect(iniciais('  ')).toBe('?')
    const c = cenaVazia()
    c.tokens = [token({ cor: proximaCor(c) })]
    expect(proximaCor(c)).not.toBe(c.tokens[0].cor)
    expect(tamanhoGradeInicial(3000, 2000)).toBe(100)
    expect(tamanhoGradeInicial(50, 50)).toBe(10)
  })
})

describe('mensagens da mesa', () => {
  it('aceita as válidas e recusa o resto', () => {
    expect(lerDoJogador('{"t":"ola","nome":" Ana "}')).toEqual({ t: 'ola', nome: 'Ana' })
    expect(lerDoJogador('{"t":"mover","id":"t1","x":1,"y":2}')).toEqual({ t: 'mover', id: 't1', x: 1, y: 2 })
    for (const ruim of ['', 'x', '{"t":"ola","nome":""}', '{"t":"mover","id":"t1","x":"1","y":2}', '{"t":"pedir","imagem":"../x"}', 5])
      expect(lerDoJogador(ruim)).toBeNull()
  })

  it('o jogador não consegue mandar uma cena', () => {
    const cena = JSON.stringify({ t: 'cena', cena: cenaVazia() })
    expect(lerDoJogador(cena)).toBeNull()
    expect(lerDoMestre(cena)).toEqual({ t: 'cena', cena: cenaVazia() })
  })
})

describe('imagens em pedaços', () => {
  const receber = () => {
    const prontas: { c: Cabecalho; total: number }[] = []
    const r = new ReceptorImagens((c, b) => prontas.push({ c, total: b.reduce((n, x) => n + x.byteLength, 0) }))
    return { r, prontas }
  }
  const cab = (m = {}) => JSON.stringify({ imagem: H1, tipo: 'image/png', tamanho: 30, ...m })

  it('junta os pedaços, uma imagem depois da outra', () => {
    const { r, prontas } = receber()
    r.receber(cab())
    r.receber(new ArrayBuffer(20))
    expect(prontas).toHaveLength(0)
    r.receber(new ArrayBuffer(10))
    r.receber(cab({ imagem: H2, tamanho: 5 }))
    r.receber(new ArrayBuffer(5))
    expect(prontas.map((p) => [p.c.imagem, p.total])).toEqual([[H1, 30], [H2, 5]])
  })

  it('descarta tipo proibido, tamanho exagerado e bytes a mais', () => {
    const { r, prontas } = receber()
    for (const m of [{ tipo: 'image/svg+xml' }, { tamanho: LIMITE_IMAGEM + 1 }]) {
      r.receber(cab(m))
      r.receber(new ArrayBuffer(30))
    }
    r.receber(cab())
    r.receber(new ArrayBuffer(31))
    r.receber(new ArrayBuffer(30))
    expect(prontas).toHaveLength(0)
  })
})
