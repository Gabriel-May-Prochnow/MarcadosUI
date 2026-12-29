import { describe, expect, it } from 'vitest'
import { comRelogioDaqui, contadorSchema, encher, faltam, novoContador, novoCronometro, paraJogadores, relogio, tocarOuParar } from './contadores'

describe('contadores', () => {
  it('enche e esvazia sem passar dos limites', () => {
    const c = novoContador('a', 'Ritual', 4) as Extract<ReturnType<typeof novoContador>, { tipo: 'partes' }>
    expect([3, 9, -2, 0].map((n) => encher(c, n).cheias)).toEqual([3, 4, 0, 0])
    expect(contadorSchema.safeParse(novoContador('a', 'x', 999)).success).toBe(true)
  })
  it('o cronômetro corre, para e continua de onde parou', () => {
    const c = novoCronometro('a', 'Polícia', 1) as Extract<ReturnType<typeof novoCronometro>, { tipo: 'tempo' }>
    const correndo = tocarOuParar(c, 1000)
    expect([faltam(c, 99), faltam(correndo, 11_000), faltam(correndo, 999_999)]).toEqual([60_000, 50_000, 0])
    const parado = tocarOuParar(correndo, 11_000)
    expect([parado.acabaEm, parado.resta]).toEqual([null, 50_000])
    expect(tocarOuParar({ ...parado, resta: 0 }, 0).acabaEm).toBeNull()
  })
  it('mostra o tempo', () => expect([0, 4_100, 65_000, 3_845_000].map(relogio)).toEqual(['0:00', '0:05', '1:05', '1:04:05']))
  it('o jogador recebe só os visíveis, com o tempo certo mesmo com o relógio dele errado', () => {
    const lista = [{ ...novoContador('s', 'Segredo', 3), visivel: false }, tocarOuParar(novoCronometro('t', 'x', 1) as never, 1000), novoCronometro('p', 'parado', 2)]
    const dele = comRelogioDaqui(paraJogadores(lista, 21_000), 5_000_000)
    expect(dele.map((c) => c.id)).toEqual(['t', 'p'])
    expect(dele.map((c) => c.tipo === 'tempo' && faltam(c, 5_000_000))).toEqual([40_000, 120_000])
  })
})
