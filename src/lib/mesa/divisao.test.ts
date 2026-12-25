import { describe, expect, it } from 'vitest'
import { cenaVazia, LIMITE_TOKENS, tokenSchema, type Cena, type Token } from './cena'
import { cenaDoNome, chegada, chegar, mesmoPersonagem, mudarLugares, mudarTurma, quemVai, tirarTokens } from './divisao'

const token = (id: string, muda: Partial<Token> = {}): Token => ({ ...tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', x: 100, y: 100, tamanho: 1, jogadorMove: true }), ...muda })
const cena = (...tokens: Token[]): Cena => ({ ...cenaVazia(), tokens })
let n = 0
const novoId = () => `novo${++n}`

describe('quem está em cada cena', () => {
  it('sem lugar próprio, está na cena do grupo; o nome não liga para maiúsculas e acentos', () => {
    const lugares = [{ nome: 'João', cena: 'porao' }]
    expect(cenaDoNome(lugares, 'casa', ' joao ')).toBe('porao')
    expect(cenaDoNome(lugares, 'casa', 'Ana')).toBe('casa')
    expect(cenaDoNome(lugares, 'casa', null)).toBe('casa')
  })

  it('mandar para a cena do grupo tira o lugar próprio', () => {
    const fora = mudarLugares([], 'casa', ['Ana', 'Beto'], 'porao')
    expect(fora).toEqual([{ nome: 'Ana', cena: 'porao' }, { nome: 'Beto', cena: 'porao' }])
    expect(mudarLugares(fora, 'casa', ['ana'], 'casa')).toEqual([{ nome: 'Beto', cena: 'porao' }])
    expect(mudarLugares(fora, 'casa', ['Ana'], 'rua')).toEqual([{ nome: 'Beto', cena: 'porao' }, { nome: 'Ana', cena: 'rua' }])
  })

  it('a turma toda de uma cena muda sem mexer nas outras', () => {
    const lugares = [{ nome: 'Ana', cena: 'porao' }]
    expect(mudarTurma(lugares, 'casa', 'casa', 'rua')).toEqual({ principal: 'rua', lugares })
    expect(mudarTurma(lugares, 'casa', 'porao', 'rua')).toEqual({ principal: 'casa', lugares: [{ nome: 'Ana', cena: 'rua' }] })
    expect(mudarTurma(lugares, 'casa', 'porao', 'casa')).toEqual({ principal: 'casa', lugares: [] })
    expect(mudarTurma(lugares, 'casa', 'casa', 'porao')).toEqual({ principal: 'porao', lugares: [] })
  })
})

describe('personagens de uma cena para outra', () => {
  it('vai o personagem escolhido com quem o acompanha; inimigos e objetos ficam', () => {
    const c = cena(token('ana', { dono: 'Ana' }), token('cao', { presoA: 'ana' }), token('beto', { dono: 'Beto' }), token('vulto'), token('bau', { dono: 'Ana', objeto: true }))
    expect(quemVai(c, (t) => t.dono === 'Ana').map((t) => t.id)).toEqual(['ana', 'cao'])
    expect(quemVai(c, () => true).map((t) => t.id)).toEqual(['ana', 'cao', 'beto'])
  })

  it('chega com número novo, os PV de agora e ainda acompanhado', () => {
    const c = cena()
    chegar(c, [token('ana', { dono: 'Ana', pv: { atual: 3, max: 20 }, prazos: [{ chave: 'x', fim: 3 }] }), token('cao', { presoA: 'ana' })], 200, 200, false, novoId)
    const [ana, cao] = c.tokens
    expect(ana).toMatchObject({ nome: 'ana', pv: { atual: 3, max: 20 }, prazos: [] })
    expect(ana.id).not.toBe('ana')
    expect(cao.presoA).toBe(ana.id)
    expect([ana.x, ana.y]).not.toEqual([cao.x, cao.y])
  })

  it('quem já tinha token na cena não se repete, e só sai do lugar para chegar pelo pino', () => {
    const c = cena(token('velho', { dono: 'Ana', nome: 'Ana', x: 700, y: 700, pv: { atual: 20, max: 20 } }))
    const ana = token('ana', { dono: 'Ana', nome: 'Ana', pv: { atual: 5, max: 20 } })
    chegar(c, [ana], 200, 200, false, novoId)
    expect(c.tokens).toHaveLength(1)
    expect(c.tokens[0]).toMatchObject({ id: 'velho', x: 700, y: 700, pv: { atual: 5 } })
    chegar(c, [ana], 200, 200, true, novoId)
    expect(Math.hypot(c.tokens[0].x - 200, c.tokens[0].y - 200)).toBeLessThan(c.grade.tamanho)
  })

  it('sem lugar para todos, dá erro e não muda nada', () => {
    const c = cena(...Array.from({ length: LIMITE_TOKENS }, (_, i) => token(`t${i}`)))
    expect(() => chegar(c, [token('ana', { dono: 'Ana' })], 0, 0, false, novoId)).toThrow()
    expect(c.tokens).toHaveLength(LIMITE_TOKENS)
  })

  it('tirar da cena tira da iniciativa e solta quem acompanhava', () => {
    const c = cena(token('ana'), token('cao', { presoA: 'ana' }))
    c.iniciativa = { rodada: 1, vez: 'ana', ordem: [{ id: 'ana', valor: 9 }, { id: 'cao', valor: 2 }] }
    tirarTokens(c, ['ana'])
    expect(c.tokens).toMatchObject([{ id: 'cao', presoA: null }])
    expect(c.iniciativa).toMatchObject({ vez: 'cao', ordem: [{ id: 'cao' }] })
  })

  it('o mesmo personagem é o da mesma ficha ou, sem ficha, o do mesmo dono e nome', () => {
    expect(mesmoPersonagem(token('a', { fichaId: 'f' }), token('b', { fichaId: 'f' }))).toBe(true)
    expect(mesmoPersonagem(token('a', { fichaId: 'f', dono: 'Ana' }), token('a', { dono: 'Ana' }))).toBe(false)
    expect(mesmoPersonagem(token('zumbi'), token('zumbi'))).toBe(false)
  })

  it('chega pelo pino que leva de volta', () => {
    const c = cena()
    expect(chegada(c, 'casa').pino).toBe(false)
    c.pinos = [{ id: 'p', x: 50, y: 60, cena: 'casa' } as Cena['pinos'][number]]
    expect(chegada(c, 'casa')).toEqual({ x: 50, y: 60, pino: true })
  })
})
