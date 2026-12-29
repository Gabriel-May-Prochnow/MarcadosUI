import { describe, expect, it } from 'vitest'
import { casa, cenaDeTeste, luz, token } from './bancada'
import { cenaParaJogador, transformar } from './cena'
import { acender, acompanharTipo, ajustarLuz, fonteDe, juntarTipos, lerTipos, noRumo, rumoPara, TIPOS_PRONTOS, usarTipo } from './luzes'
import { lerCopia, montarCopia } from './copia'
import { lerDoJogador } from './protocolo'

const tipo = (id: string) => TIPOS_PRONTOS.find((t) => t.id === id)!
const quadrada = { tipo: 'quadrada' as const }

describe('luz do token', () => {
  it('usar um tipo já acende; apagar guarda o que ele leva', () => {
    const t = token('ana', casa(3, 3))
    expect(fonteDe(t)).toBeNull()
    acender(t, true)
    expect(t.luz).toBeNull()
    usarTipo(t, tipo('lanterna'))
    expect(t).toMatchObject({ luz: 18, fonte: { tipo: 'lanterna', abertura: 60 } })
    t.fonte!.rumo = 90
    acender(t, false)
    expect(t).toMatchObject({ luz: null, fonte: { nome: 'Lanterna', metros: 18 } })
    ajustarLuz(t, { metros: 10 })
    expect(t.luz).toBeNull()
    acender(t, true)
    expect(t.luz).toBe(10)
    usarTipo(t, tipo('celular'))
    expect(t.fonte!.rumo).toBe(90)
  })
  it('o token de antes dos tipos continua com a distância dele', () => {
    const t = token('ana', casa(3, 3), { luz: 4 })
    acender(t, false)
    acender(t, true)
    expect(t).toMatchObject({ luz: 4, fonte: { abertura: 360 } })
  })
  it('mudar o tipo muda quem o usa, menos quem tem ajuste próprio; o apagado continua apagado', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => token(id, casa(3, 3)))
    for (const t of [a, b, c]) usarTipo(t, tipo('vela'))
    ajustarLuz(b, { metros: 5 })
    acender(c, false)
    const parada = { ...luz(casa(1, 1), 2), tipo: 'vela', cor: tipo('vela').cor }
    const cena = cenaDeTeste({ tokens: [a, b, c], luzes: [parada] })
    acompanharTipo(cena, tipo('vela'), { ...tipo('vela'), metros: 3 })
    expect(cena.tokens.map((t) => [t.luz, t.fonte!.metros])).toEqual([[3, 3], [5, 5], [null, 3]])
    expect(cena.luzes[0].metros).toBe(3)
  })
  it('direção: na tela e no chão visto de lado', () => {
    expect([rumoPara(quadrada, 1, 0), rumoPara(quadrada, 0, 1), rumoPara(quadrada, -1, 0), rumoPara(quadrada, 0, -1)]).toEqual([0, 90, 180, 270])
    expect(rumoPara({ tipo: 'dimetrica' }, 2, 1)).toBe(45)
    const p = noRumo({ tipo: 'dimetrica' }, { x: 0, y: 0 }, 45, 100)
    expect(p.x / p.y).toBeCloseTo(2)
  })
  it('girar o mapa gira as luzes de um lado só', () => {
    const a = token('a', casa(3, 3))
    usarTipo(a, tipo('lanterna'))
    const cena = cenaDeTeste({ tokens: [a, token('b', casa(1, 1))], luzes: [luz(casa(1, 1), 2, { abertura: 60, rumo: 300 }), luz(casa(1, 1), 2)] })
    transformar(cena, { ponto: (x, y) => ({ x: 640 - y, y: x }), fx: 1, fy: 1, giro: 1 })
    expect([cena.tokens[0].fonte!.rumo, cena.luzes[0].rumo, cena.luzes[1].rumo]).toEqual([90, 30, undefined])
  })
})

describe('o que os jogadores recebem', () => {
  it('a luz acesa vai sem o nome, e a apagada nem vai', () => {
    const [a, b] = ['a', 'b'].map((id) => token(id, casa(3, 3)))
    for (const t of [a, b]) usarTipo(t, tipo('lanterna'))
    acender(b, false)
    const [x, y] = cenaParaJogador(cenaDeTeste({ tokens: [a, b] }), false).tokens
    expect(x.fonte).toMatchObject({ nome: '', tipo: null, abertura: 60 })
    expect(y).toMatchObject({ luz: null, fonte: null })
  })
  it('o pedido do jogador só acende e aponta: a distância não passa', () => {
    expect(lerDoJogador(JSON.stringify({ t: 'luz', id: 'a', acesa: true, metros: 999 }))).toEqual({ t: 'luz', id: 'a', acesa: true })
    expect(lerDoJogador(JSON.stringify({ t: 'luz', id: 'a', rumo: 900 }))).toBeNull()
  })
})

describe('tipos', () => {
  it('sem lista, os prontos; o que está estragado fica de fora', () => {
    expect(lerTipos(undefined)).toBe(TIPOS_PRONTOS)
    expect(lerTipos([tipo('vela'), { id: 'x' }])).toEqual([tipo('vela')])
    expect(lerTipos([])).toEqual([])
  })
  it('a cópia traz os que faltam, sem trocar os daqui', async () => {
    const meu = { ...tipo('vela'), metros: 9 }
    expect(juntarTipos([meu], [tipo('vela'), tipo('tocha')])).toEqual([meu, tipo('tocha')])
    expect((await lerCopia(montarCopia({ cenas: [], imagens: [], tiposDeLuz: [meu] }))).tiposDeLuz).toEqual([meu])
    expect((await lerCopia(montarCopia({ cenas: [], imagens: [] }))).tiposDeLuz).toBeUndefined()
  })
})
