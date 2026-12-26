import { describe, expect, it } from 'vitest'
import { cenaVazia, tokenSchema, type Token } from './cena'
import { naArea, type Forma } from './efeitos'

const LADO = 70
const token = (coluna: number, linha: number, mais: Partial<Token> = {}): Token =>
  tokenSchema.parse({ id: `${coluna},${linha}`, nome: 'T', imagem: null, cor: '#ffffff', x: 35 + coluna * LADO, y: 35 + linha * LADO, tamanho: 1, jogadorMove: false, ...mais })
/** Área com as medidas em quadrados. */
const pegos = (tipo: Forma['tipo'], [x, y, x2, y2]: number[], tokens: Token[]) =>
  naArea({ ...cenaVazia(), tokens }, { tipo, x: x * LADO, y: y * LADO, x2: x2 * LADO, y2: y2 * LADO }).map((t) => t.id)

describe('quem está na área', () => {
  it('círculo: basta uma parte; encostar na borda não conta', () => {
    expect(pegos('circulo', [0.5, 0.5, 2.5, 0.5], [token(0, 0), token(2, 0), token(3, 0), token(0, 2), token(2, 2)])).toEqual(['0,0', '2,0', '0,2'])
  })

  it('linha: um quadrado de largura, sem os vizinhos', () => {
    expect(pegos('linha', [0, 0.5, 4, 0.5], [token(0, 0), token(3, 0), token(4, 0), token(1, 1), token(-1, 0)])).toEqual(['0,0', '3,0'])
  })

  it('cone: abre com a distância e não pega quem está atrás', () => {
    expect(pegos('cone', [0, 0.5, 4, 0.5], [token(1, 0), token(3, 1), token(0, 2), token(-1, 0), token(5, 0)])).toEqual(['1,0', '3,1'])
  })

  it('token grande conta pela borda; objeto só com PV', () => {
    expect(pegos('circulo', [0.5, 0.5, 1.5, 0.5], [token(2, 0, { tamanho: 3 }), token(0, 0, { objeto: true }), token(1, 0, { objeto: true, pv: { atual: 5, max: 5 } })])).toEqual(['2,0', '1,0'])
  })
})
