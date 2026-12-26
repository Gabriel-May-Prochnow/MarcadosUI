import { describe, expect, it } from 'vitest'
import type { Iniciativa } from './cena'
import { gruposDaIniciativa, iniciativaVista, passarVez, tirarDaIniciativa } from './iniciativa'

const ordem = (surpresos: string[], vez: string | null = null): Iniciativa => ({ rodada: 1, vez, ordem: ['a', 'b', 'c'].map((id, i) => ({ id, valor: 20 - i })), surpresos })

describe('surpreendidos', () => {
  it('não agem na primeira rodada, só na segunda', () => {
    const ini = ordem(['a', 'b'])
    const vezes = Array.from({ length: 4 }, () => (passarVez(ini, 1), `${ini.rodada}${ini.vez}`))
    expect(vezes).toEqual(['1c', '2a', '2b', '2c'])
    passarVez(ini, -1)
    passarVez(ini, -1)
    passarVez(ini, -1)
    expect([ini.rodada, ini.vez]).toEqual([1, 'c'])
    passarVez(ini, -1)
    expect([ini.rodada, ini.vez]).toEqual([1, null])
  })

  it('todos surpreendidos: começa pela segunda rodada', () => {
    const ini = ordem(['a', 'b', 'c'])
    passarVez(ini, 1)
    expect([ini.rodada, ini.vez]).toEqual([2, 'a'])
  })

  it('quem sai da ordem sai da lista, e os jogadores não sabem dos escondidos', () => {
    const ini = ordem(['a', 'b'])
    expect(iniciativaVista(ini, (id) => id !== 'b').surpresos).toEqual(['a'])
    tirarDaIniciativa(ini, ['a'])
    expect(ini.surpresos).toEqual(['b'])
  })
})

describe('quem rola junto', () => {
  const quem = (id: string, nome: string, bonus: number, mais = {}) => ({ token: { id, nome, fichaId: null, dono: null, ameaca: null, ...mais }, teste: { dados: 2, bonus } })
  const todos = [quem('z1', 'Zumbi', 5), quem('z2', 'Zumbi 2', 5), quem('d', 'Delegado', 1), quem('r', 'Roberto', 9, { fichaId: 'f' }), quem('o', 'Zumbi', 3, { dono: 'Bia' })]
  const ids = (modo: 'iguais' | 'todos' | 'cada') => gruposDaIniciativa(todos, modo).map((g) => g.ids.join('+'))

  it('iguais, todos ou cada um; personagem de jogador sempre sozinho', () => {
    expect(ids('iguais')).toEqual(['z1+z2', 'd', 'r', 'o'])
    expect(ids('todos')).toEqual(['z1+z2+d', 'r', 'o'])
    expect(ids('cada')).toHaveLength(5)
  })

  it('num grupo de bônus diferentes vale o menor', () => {
    expect(gruposDaIniciativa(todos, 'todos')[0].teste.bonus).toBe(1)
  })
})
