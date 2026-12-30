import { describe, expect, it } from 'vitest'
import { RITUAIS } from './catalogo/rituais'
import { contaDoRitual } from './conjurar'
import { agenteSchema, ritualSchema } from './esquema'
import { comTotal, ganharTemporaria, gastarVida, totalTemporaria, vidaDoRitual, vidaPeloNome } from './vidaTemporaria'

const v = (source: string, amount: number, physical = false) => ({ source, amount, physical })
const tela = { catalogId: '', name: 'Tela de Ruído' }

describe('vida temporária', () => {
  it('a mesma fonte fica com a maior; fontes diferentes somam', () => {
    const uma = ganharTemporaria([], v('Tela de Ruído', 30, true))
    expect(ganharTemporaria(uma, v('Tela de Ruído', 60, true))).toEqual([v('Tela de Ruído', 60, true)])
    expect(ganharTemporaria([v('Tela de Ruído', 60, true)], v('Tela de Ruído', 30, true))).toEqual([v('Tela de Ruído', 60, true)])
    expect(totalTemporaria(ganharTemporaria(uma, v('Forma Monstruosa', 30)))).toBe(60)
    expect(ganharTemporaria(uma, v('Tela de Ruído', 5, true), true)[0].amount).toBe(35)
  })

  it('o dano gasta a temporária antes da Vida', () => {
    expect(gastarVida([v('a', 10)], 20, 14)).toEqual({ lista: [], atual: 16, segurou: 10 })
    expect(gastarVida([v('a', 10)], 20, 4)).toEqual({ lista: [v('a', 6)], atual: 20, segurou: 4 })
    expect(gastarVida([], 5, 50)).toEqual({ lista: [], atual: 0, segurou: 0 })
  })

  it('a que só segura dano físico não gasta com o resto', () => {
    const lista = [v('Forma Monstruosa', 10), v('Tela de Ruído', 30, true)]
    expect(gastarVida(lista, 20, 12)).toEqual({ lista: [v('Forma Monstruosa', 10), v('Tela de Ruído', 18, true)], atual: 20, segurou: 12 })
    expect(gastarVida(lista, 20, 12, 0)).toEqual({ lista: [v('Tela de Ruído', 30, true)], atual: 18, segurou: 10 })
    expect(gastarVida([v('Tela de Ruído', 30, true)], 20, 15, 5)).toEqual({ lista: [v('Tela de Ruído', 25, true)], atual: 10, segurou: 5 })
  })

  it('o total escrito na mesa acerta a lista', () => {
    expect(comTotal([v('Tela de Ruído', 30, true)], 12)).toEqual([v('Tela de Ruído', 12, true)])
    expect(comTotal([v('Tela de Ruído', 30, true)], 40)).toEqual([v('Tela de Ruído', 30, true), v('Mesa', 10)])
    expect(comTotal([v('Mesa', 3)], 0)).toEqual([])
  })
})

describe('rituais que dão vida temporária', () => {
  it('Tela de Ruído tem dois modos na normal e na Discente', () => {
    expect(vidaDoRitual(tela, 'normal')).toEqual({ valor: 30, soFisica: true, reacao: 15, porSer: false })
    expect(vidaDoRitual(tela, 'discente')).toEqual({ valor: 60, soFisica: true, reacao: 30, porSer: false })
    expect(vidaDoRitual(tela, 'verdadeiro')).toBeNull()
  })

  it('os ids estão no catálogo e o Consumir Manancial usa os dados', () => {
    for (const id of ['tela-de-ruido', 'consumir-manancial', 'forma-monstruosa']) expect(RITUAIS.some((r) => r.id === id)).toBe(true)
    expect(vidaDoRitual({ catalogId: 'consumir-manancial', name: 'x' }, 'normal')).toMatchObject({ valor: null, porSer: false })
    expect(vidaDoRitual({ catalogId: 'consumir-manancial', name: 'x' }, 'verdadeiro')).toMatchObject({ valor: null, porSer: true })
    expect(vidaDoRitual({ catalogId: '', name: 'Luz' }, 'normal')).toBeNull()
  })

  it('bônus de dano não entra na vida temporária, só no dano da forma em área', () => {
    const ritual = ritualSchema.parse({ name: 'Consumir Manancial', element: 'Morte', circle: 1, forms: { normal: '3d6', verdadeiro: '3d6' } })
    const a = agenteSchema.parse({ attributes: { INT: 3 }, abilities: [{ title: 'Ritual Potente', automatic: true }], rituals: { list: [ritual] } })
    expect(contaDoRitual(a, ritual, 'normal').dano).toBe(0)
    expect(contaDoRitual(a, ritual, 'verdadeiro').dano).toBe(3)
    expect(vidaPeloNome([ritual], 'Consumir Manancial (Verdadeiro)')?.vida.porSer).toBe(true)
  })

  it('fichas antigas começam sem nenhuma', () => {
    expect(agenteSchema.parse({ scene: { effects: ['x'] } }).scene.tempPv).toEqual([])
  })
})
