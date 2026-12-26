import { describe, expect, it } from 'vitest'
import type { Iniciativa } from './cena'
import { agirAgora, defesaEscolhida, definirIniciativa, escolherDefesa, esperarParaAgir, gastarDefesa, gruposDaIniciativa, iniciativaVista, passarVez, tirarDaIniciativa } from './iniciativa'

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

describe('atrasar e preparar', () => {
  const nomes = (ini: Iniciativa) => ini.ordem.map((o) => o.id).join('')
  const esperando = (como: 'atrasar' | 'preparar') => {
    const ini = ordem([], 'a')
    esperarParaAgir(ini, 'a', como)
    passarVez(ini, 1)
    return ini
  }

  it('a ação atrasada vem logo depois de quem joga, e o lugar novo fica', () => {
    const ini = esperando('atrasar')
    agirAgora(ini, 'a')
    expect([nomes(ini), ini.vez, ini.esperando]).toEqual(['bac', 'b', []])
    const vezes = Array.from({ length: 5 }, () => (passarVez(ini, 1), `${ini.rodada}${ini.vez}`))
    expect(vezes).toEqual(['1a', '1c', '2b', '2a', '2c'])
  })

  it('a ação preparada é uma reação: fica logo acima e a vez não muda', () => {
    const ini = esperando('preparar')
    passarVez(ini, 1)
    agirAgora(ini, 'a')
    expect([nomes(ini), ini.vez]).toEqual(['bac', 'c'])
    passarVez(ini, 1)
    expect([ini.rodada, ini.vez]).toEqual([2, 'b'])
  })

  it('quem entra na ordem depois não desfaz o lugar novo', () => {
    const ini = esperando('atrasar')
    agirAgora(ini, 'a')
    ini.ordem.push({ id: 'd', valor: null })
    definirIniciativa(ini, 'd', 19, 5)
    definirIniciativa(ini, 'c', 25)
    expect(nomes(ini).replace('d', '')).toBe('cba')
  })

  it('sem agir até a própria vez, a ação se perde', () => {
    const ini = esperando('preparar')
    passarVez(ini, 1)
    passarVez(ini, 1)
    expect([ini.vez, ini.esperando]).toEqual(['a', []])
    agirAgora(ini, 'a')
    expect(nomes(ini)).toBe('abc')
  })

  it('empate: vale a nova rolagem, que os jogadores não veem', () => {
    const ini: Iniciativa = { rodada: 1, vez: null, ordem: ['a', 'b'].map((id) => ({ id, valor: null })) }
    definirIniciativa(ini, 'a', 15, 8)
    definirIniciativa(ini, 'b', 15, 12)
    expect(nomes(ini)).toBe('ba')
    expect(iniciativaVista(ini, () => true).ordem).toEqual([{ id: 'b', valor: null }, { id: 'a', valor: null }])
  })
})

it('bloqueio e esquiva: uma defesa por rodada, a escolha continua', () => {
  const ini = ordem([], 'c')
  escolherDefesa(ini, 'a', 'esquiva')
  expect(defesaEscolhida(ini, 'a')).toEqual({ como: 'esquiva', usada: false })
  gastarDefesa(ini, 'a')
  expect(defesaEscolhida(ini, 'a')).toEqual({ como: 'esquiva', usada: true })
  expect(iniciativaVista(ini, () => true).defesas).toBeUndefined()
  passarVez(ini, 1)
  expect(defesaEscolhida(ini, 'a').usada).toBe(false)
})
