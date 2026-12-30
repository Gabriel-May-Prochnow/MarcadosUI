import { describe, expect, it } from 'vitest'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { criarAgente } from './agentes'
import { resumoEscudo } from './escudo'
import { gastarPontos, totalDePontos } from './pontosTemporarios'

describe('PE e PD temporários', () => {
  it('saem primeiro os da cena, depois os que ficam e por fim os da ficha', () => {
    expect(gastarPontos({ tempPe: 2, lastingPe: 3 }, 10, 1)).toMatchObject({ daCena: 1, dosQueFicam: 0, daFicha: 0, resta: 10 })
    expect(gastarPontos({ tempPe: 2, lastingPe: 3 }, 10, 7)).toMatchObject({ daCena: 2, dosQueFicam: 3, temporarios: 5, daFicha: 2, resta: 8 })
    expect(gastarPontos({ tempPe: 2 }, 1, 9)).toMatchObject({ temporarios: 2, daFicha: 1, resta: 0 })
    expect(gastarPontos(undefined, 5, 2)).toMatchObject({ temporarios: 0, resta: 3 })
    expect(totalDePontos({})).toBe(0)
  })
  it('o Escudo mostra a soma, no PE ou nos PD', () => {
    const de = (determination: boolean) => resumoEscudo(criarAgente({ optionalRules: { determination }, scene: { tempPe: 2, lastingPe: 3 } })).recursos.map((r) => [r.chave, r.temporarios])
    expect(de(false)).toEqual([['pv', undefined], ['san', undefined], ['pe', 5]])
    expect(de(true)).toEqual([['pv', undefined], ['pd', 5]])
  })
  it('Leitura Fria fica até gastar, e com Determinação dá PD', () => {
    const a = criarAgente({ abilities: [{ title: 'Leitura Fria' }], optionalRules: { determination: true } })
    expect(acaoDaHabilidade(a, a.abilities[0])!.botoes[2]).toMatchObject({ rotulo: '+6 PD', dados: '6', ficam: true })
  })
})
