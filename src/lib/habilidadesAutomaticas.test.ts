import { describe, expect, it } from 'vitest'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import type { Agente } from './esquema'
import { anotarTreinos, automaticaDe, jaTreinada, ligarAutomatica, opcoesDaEscolha } from './habilidadesAutomaticas'
import { contaDoUso, semUso } from './habilidadesClasse'

const h = (title: string, outros: object = {}) => ({ title, automatic: true, ...outros })
const com = (abilities: object[], outros: object = {}) => criarAgente({ nex: 50, abilities, ...outros })
const bonus = (a: Agente, p: string) => calcular(a).pericias[p].bonus

describe('treinamento ou +2', () => {
  it('dá +5 a quem não era treinado, e nada a mais depois de treinar', () => {
    const a = com([h('Acrobático')])
    expect(bonus(a, 'acrobacia')).toBe(5)
    anotarTreinos(a)
    expect(a.abilities[0].trained).toBe(true)
    a.skills.acrobacia.training = 5
    expect(bonus(a, 'acrobacia')).toBe(5)
    a.skills.acrobacia.training = 10
    expect(bonus(a, 'acrobacia')).toBe(10)
  })
  it('dá +2 a quem já era', () => {
    const a = com([h('Acrobático')], { skills: { acrobacia: { training: 5 } } })
    anotarTreinos(a)
    expect(a.abilities[0].trained).toBe(false)
    expect(bonus(a, 'acrobacia')).toBe(7)
  })
  it('em ficha antiga nada soma até conferir, e a já treinada vem desmarcada', () => {
    const a = com([{ title: 'Acrobático', automatic: null }], { skills: { acrobacia: { training: 5 } } })
    expect(bonus(a, 'acrobacia')).toBe(5)
    expect(jaTreinada(a, a.abilities[0])).toBe(true)
    ligarAutomatica(a, a.abilities[0], true)
    expect(bonus(a, 'acrobacia')).toBe(7)
  })
})

describe('números que somam', () => {
  it('Foco em Perícia dá um dado só na escolhida, sem Luta nem Pontaria', () => {
    const a = com([h('Foco em Perícia', { choice: 'Crime' })])
    expect(calcular(a).pericias.crime.dados).toBe(1)
    expect(calcular(a).pericias.artes.dados).toBe(0)
    expect(opcoesDaEscolha(a, a.abilities[0])).not.toContain('Luta')
  })
  it('Vitalidade Reforçada sobe a Vida e não conta duas vezes', () => {
    const base = calcular(com([])).pv.max
    expect(calcular(com([h('Vitalidade Reforçada')])).pv.max).toBe(base + 10)
    expect(calcular(com([h('Vitalidade Reforçada', { automation: [{ target: 'pv.max', perNex: 1 }] })])).pv.max).toBe(base + 10)
  })
  it('Valentão usa Força se for maior', () => {
    const c = calcular(com([h('Valentão')], { attributes: { FOR: 3, PRE: 1 } }))
    expect(c.pericias.intimidacao.valorAtributo).toBe(3)
  })
  it('Sangue Fervente só machucado', () => {
    const a = com([h('Sangue Fervente', { choice: 'Força' })], { attributes: { FOR: 2 } })
    a.resources.pv.current = calcular(a).pv.max
    expect(calcular(a).atributos.FOR).toBe(2)
    a.resources.pv.current = 1
    expect(calcular(a).atributos.FOR).toBe(3)
  })
  it('Resistir a Elemento aparece nas resistências', () => {
    expect(calcular(com([h('Resistir a (Elemento)', { choice: 'Sangue' })])).resistencias).toEqual(['Sangue 10'])
  })
})

describe('Vida como custo e efeitos na hora', () => {
  it('Ferro Maculado custa Vida, sem PE', () => {
    const a = com([h('Ferro Maculado')], { attacks: [{ name: 'Pistola', skill: 'pontaria', damage: '1d12' }] })
    expect(contaDoUso(a, 'pontaria', { ...semUso(), opcoes: ['ferro'] }, a.attacks[0])).toMatchObject({ custo: 0, pv: 2 })
  })
  it('Saúde Sobrenatural dá Presença vezes 10', () => {
    const a = com([h('Saúde Sobrenatural')], { attributes: { PRE: 3 } })
    expect(acaoDaHabilidade(a, a.abilities[0])!.botoes[0]).toMatchObject({ faz: 'vida', dados: '30', custo: 3 })
  })
  it('Acostumado ao Extremo fica mais caro a cada uso na cena', () => {
    const a = com([h('Acostumado ao Extremo')])
    const custo = () => acaoDaHabilidade(a, a.abilities[0])!.botoes[0].custo
    expect(custo()).toBe(1)
    a.scene.effects.push('acostumado ao extremo')
    expect(custo()).toBe(2)
    expect(automaticaDe(a.abilities[0])?.cena).toBe(true)
  })
})
