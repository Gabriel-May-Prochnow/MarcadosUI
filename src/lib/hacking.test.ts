import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { agenteSchema } from './esquema'
import { dtDaAcao, fecharRodada, impedimento, invadido, novoHacking, programar, quebrar, testar } from './hacking'
import { dadoDaBateria, usosDoItem } from './usosDeItem'

describe('hacking', () => {
  it('quebrar códigos gasta dados e tira da segurança', () => {
    const h = novoHacking('', 15, 3)
    quebrar(h, [4, 5], () => 6)
    expect(h).toMatchObject({ ps: 6, dados: 1, acoes: 1, uns: 0 })
    quebrar(h, [6], () => 6)
    expect(invadido(h)).toBe(true)
    expect(impedimento(h, 'codigos', 15)).toBe('O sistema já caiu')
  })
  it('procurar brechas fica mais difícil e pode dar um dado', () => {
    const h = novoHacking('x', 20, 0)
    expect(impedimento(h, 'codigos', 5)).toBe('Sem dados virtuais')
    expect(dtDaAcao(h, 'brechas')).toBe(15)
    testar(h, 'brechas', true)
    testar(h, 'brechas', false)
    expect(h).toMatchObject({ dados: 1, acoes: 0 })
    expect(dtDaAcao(h, 'brechas')).toBe(25)
    expect(impedimento(h, 'brechas', 5)).toBe('Sem ações nesta rodada')
  })
  it('treino libera as ações', () => {
    const h = novoHacking('x', 20, 2)
    expect([impedimento(h, 'rastros', 5), impedimento(h, 'virus', 10), impedimento(h, 'virus', 15), impedimento(h, 'codigos', 0)]).toEqual(['Só veterano', 'Só expert', '', 'Só treinado'])
  })
  it('rastros cobertos rolam os uns de novo, uma vez', () => {
    const h = novoHacking('x', 30, 5)
    testar(h, 'rastros', true)
    expect(quebrar(h, [1, 3], () => 1)).toEqual([1, 3])
    expect(h).toMatchObject({ rastros: false, uns: 1, ps: 26 })
  })
  it('imprevistos pelo número de uns', () => {
    const com = (uns: number) => {
      const h = { ...novoHacking('x', 20, 4), ps: 10, uns }
      fecharRodada(h, () => 12)
      return h
    }
    expect(com(0)).toMatchObject({ ps: 10, dados: 4, dor: false, rodada: 2, acoes: 2 })
    expect(com(1).dor).toBe(true)
    expect(com(2).dados).toBe(3)
    expect(com(3).ps).toBe(20)
    expect(com(7)).toMatchObject({ ps: 20, uns: 0 })
  })
  it('backdoor não gasta mais dados do que há', () => {
    const h = novoHacking('x', 20, 2)
    programar(h, 'backdoor', 9)
    expect(h).toMatchObject({ backdoor: 2, dados: 0, acoes: 1 })
  })
})

describe('bateria', () => {
  const lanterna = (mais = {}) => agenteSchema.parse({ ...criarAgente(), inventory: { items: [{ name: 'Lanterna tática', catalogId: 'lanterna-tatica', ...mais }] } })
  it('o dado diminui a cada cena, e devagar com Bateria Potente', () => {
    const dado = (charge: number, mods: object[] = []) => dadoDaBateria(lanterna({ charge, mods }).inventory.items[0])
    expect([0, 1, 4, 9].map((c) => dado(c))).toEqual(['1d12', '1d10', '1d4', '1d4'])
    expect([1, 2].map((c) => dado(c, [{ name: 'Bateria Potente', catalogId: 'acessorio-bateria-potente' }]))).toEqual(['1d12', '1d10'])
  })
  it('sem bateria, só recarregar', () => {
    const a = lanterna({ charge: 99 })
    expect(usosDoItem(a, a.inventory.items[0]).map((u) => u.id)).toEqual(['recarrega'])
  })
})
