import { describe, expect, it } from 'vitest'
import { cenaVazia, tokenSchema, type Cena, type Token } from './cena'
import { ajustesDoAtaque, nomeDosDados, somaDosAjustes } from './posicao'

const LADO = 70
const token = (id: string, coluna: number, linha: number, mais: Partial<Token> = {}): Token =>
  tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x: 35 + coluna * LADO, y: 35 + linha * LADO, tamanho: 1, jogadorMove: false, ...mais })
const heroi = (id: string, c: number, l: number, mais: Partial<Token> = {}) => token(id, c, l, { dono: id, ...mais })
const inimigo = (id: string, c: number, l: number, mais: Partial<Token> = {}) => token(id, c, l, { ameaca: 'x', ...mais })
const cenaCom = (...tokens: Token[]): Cena => ({ ...cenaVazia(), tokens })
/** O primeiro ataca o segundo. */
const de = (perto: boolean, ...t: Token[]) => ajustesDoAtaque(cenaCom(...t), t[0], t[1], perto).map((a) => `${a.motivo} ${a.dados}`)

describe('dados do ataque pela situação', () => {
  it('flanqueia com um aliado do outro lado do alvo', () => {
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), heroi('b', 2, 1))).toEqual(['Flanqueando 1'])
    expect(de(true, heroi('a', 0, 0), inimigo('z', 1, 1), heroi('b', 2, 2))).toEqual(['Flanqueando 1'])
    expect(de(true, inimigo('z', 0, 1), heroi('a', 1, 1), inimigo('y', 2, 1))).toEqual(['Flanqueando 1'])
  })
  it('não flanqueia ao lado, longe, sozinho ou com quem não pode lutar', () => {
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), heroi('b', 1, 2))).toEqual([])
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), heroi('b', 3, 1))).toEqual([])
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), inimigo('y', 2, 1))).toEqual([])
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), heroi('b', 2, 1, { condicoes: ['inconsciente'] }))).toEqual([])
    expect(de(true, heroi('a', 0, 1), inimigo('z', 1, 1), heroi('b', 2, 1, { pv: { atual: 0, max: 10 } }))).toEqual([])
    // Um NPC sem ataques não ajuda os inimigos.
    expect(de(true, inimigo('z', 0, 1), heroi('a', 1, 1), token('npc', 2, 1))).toEqual([])
  })
  it('atirar em quem luta corpo a corpo', () => {
    expect(de(false, heroi('a', 8, 1), inimigo('z', 1, 1), heroi('b', 2, 1))).toEqual(['Alvo no corpo a corpo -1'])
    expect(de(false, heroi('a', 2, 1), inimigo('z', 1, 1))).toEqual(['Alvo no corpo a corpo -1'])
    expect(de(false, heroi('a', 8, 1), inimigo('z', 1, 1), inimigo('y', 2, 1))).toEqual([])
  })
  it('flanqueia nos losangos', () => {
    const cena = cenaCom(heroi('a', 0, 0), inimigo('z', 0, 0), heroi('b', 0, 0))
    Object.assign(cena.grade, { tipo: 'dimetrica' })
    // Uma casa em sentidos opostos: na tela, meia largura para o lado e meia altura para baixo.
    const passo = (cena.grade.tamanho * Math.SQRT1_2)
    Object.assign(cena.tokens[0], { x: 500 - passo, y: 500 - passo / 2 })
    Object.assign(cena.tokens[1], { x: 500, y: 500 })
    Object.assign(cena.tokens[2], { x: 500 + passo, y: 500 + passo / 2 })
    expect(ajustesDoAtaque(cena, cena.tokens[0], cena.tokens[1], true).map((a) => a.motivo)).toEqual(['Flanqueando'])
  })
  it('condições de quem ataca: do mesmo grupo vale a pior, caído só de perto', () => {
    const a = heroi('a', 0, 0, { condicoes: ['abalado', 'apavorado', 'fraco', 'ofuscado', 'caido', 'surdo'] })
    expect(ajustesDoAtaque(cenaCom(a), a, undefined, true).map((x) => x.dados)).toEqual([-2, -1, -1, -2])
    expect(ajustesDoAtaque(cenaCom(a), a, undefined, false).map((x) => x.dados)).toEqual([-2, -1, -1])
  })
  it('soma o que não foi desligado', () => {
    const ajustes = [{ motivo: 'Flanqueando', dados: 1 }, { motivo: 'Ofuscado', dados: -1 }]
    expect([somaDosAjustes(ajustes), somaDosAjustes(ajustes, ['Ofuscado']), nomeDosDados(1), nomeDosDados(-2), nomeDosDados(0)]).toEqual([0, 1, '+1 dado', '−2 dados', ''])
  })
})
