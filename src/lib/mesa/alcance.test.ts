import { describe, expect, it } from 'vitest'
import { alcanceDoAtaque, alcancesDaFicha, lerAlcance, noAlcance, raioDoAlcance, type ChaveAlcance } from './alcance'
import { cenaVazia, tokenSchema, type Token } from './cena'

const LADO = 70
/** Token no quadrado (coluna, linha), a contar de quem ataca. */
const token = (id: string, coluna: number, linha: number, mais: Partial<Token> = {}): Token =>
  tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x: 35 + coluna * LADO, y: 35 + linha * LADO, tamanho: 1, jogadorMove: false, ...mais })
const alcancados = (chave: ChaveAlcance, tokens: Token[], metros = 1.5) => {
  const cena = { ...cenaVazia(), tokens }
  cena.grade.metros = metros
  return noAlcance(cena, tokens[0], chave).map((t) => t.id)
}

describe('alcance dos ataques', () => {
  it('cada alcance pega o último quadrado do livro e não o seguinte', () => {
    for (const [chave, quadrados] of [['toque', 1], ['curto', 6], ['medio', 12], ['longo', 24], ['extremo', 60]] as const)
      expect(alcancados(chave, [token('eu', 0, 0), token('dentro', quadrados, 0), token('fora', 0, quadrados + 1)])).toEqual(['dentro'])
  })

  it('toque pega os oito vizinhos', () => {
    const vizinhos = [-1, 0, 1].flatMap((x) => [-1, 0, 1].filter((y) => x || y).map((y) => token(`${x},${y}`, x, y)))
    expect(alcancados('toque', [token('eu', 0, 0), ...vizinhos, token('longe', 2, 1)])).toHaveLength(8)
  })

  it('basta uma parte do alvo grande', () => {
    expect(alcancados('curto', [token('eu', 0, 0), token('grande', 7.5, 0, { tamanho: 3 }), token('normal', 7.5, 0)])).toEqual(['grande'])
  })

  it('quem ataca grande ou pequeno alcança a partir da borda do espaço dele', () => {
    expect(alcancados('toque', [token('eu', 0, 0, { tamanho: 3 }), token('perto', 2, 0), token('longe', 3, 0)])).toEqual(['perto'])
    expect(alcancados('toque', [token('eu', 0, 0, { tamanho: 0.5 }), token('perto', 1, 1)])).toEqual(['perto'])
  })

  it('segue a escala do mapa', () => {
    expect(alcancados('curto', [token('eu', 0, 0), token('a', 3, 0), token('b', 4, 0)], 3)).toEqual(['a'])
    expect(raioDoAlcance(cenaVazia(), token('eu', 0, 0), 'curto')).toBe(6.5 * LADO)
  })

  it('lê o alcance da ficha e do catálogo', () => {
    expect(['Curto', 'Médio', 'Longo', 'Extremo', 'Corpo a corpo', '1,5m', 'Médio ou toque', 'Distância', 'Ilimitado'].map(lerAlcance)).toEqual(['curto', 'medio', 'longo', 'extremo', 'toque', 'toque', 'medio', null, null])
    expect(alcanceDoAtaque({ range: '-', skill: 'luta' })).toBe('toque')
    expect(alcanceDoAtaque({ range: '-', skill: 'pontaria' })).toBe(null)
    expect(alcanceDoAtaque({ range: 'Longo', skill: 'pontaria' })).toBe('longo')
    const arma = (name: string, range: string) => ({ name, range, skill: 'pontaria' })
    expect([...alcancesDaFicha([arma('Faca', 'Curto'), arma('Faca', 'Longo'), arma('Faca', 'Médio'), arma('Tiro', '-'), arma('Tiro', 'Curto'), arma('', 'Curto')])]).toEqual([['Faca', 'longo'], ['Tiro', null], ['Ataque', 'curto']])
  })

  it('do mais perto ao mais longe, sem objetos do cenário, a não ser os que têm PV', () => {
    expect(alcancados('curto', [token('eu', 0, 0), token('b', 5, 0), token('mesa', 1, 0, { objeto: true }), token('a', 0, 2), token('barril', 0, 3, { objeto: true, pv: { atual: 5, max: 5 } })])).toEqual(['a', 'barril', 'b'])
  })
})
