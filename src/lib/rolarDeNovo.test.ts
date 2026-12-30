import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import type { ResultadoTeste } from './dados'
import { opcoesDeNovo, trocarPior, umParaRolar } from './rolarDeNovo'

const teste = (...valores: number[]): ResultadoTeste => {
  const natural = Math.max(...valores)
  return { dados: valores.map((valor) => ({ valor, lados: 20, mantido: valor === natural })), natural, bonus: 5, total: natural + 5, detalhe: '' }
}
const com = (...nomes: string[]) => criarAgente({ abilities: nomes.map((title) => ({ title })) })
const nomes = (a: ReturnType<typeof com>, p: string, r = teste(15)) => opcoesDeNovo(a, p, r).map((x) => x.nome)

describe('rolar de novo', () => {
  it('só com a habilidade e na perícia certa', () => {
    expect(nomes(com('O Sorriso'), 'diplomacia')).toEqual(['O Sorriso'])
    expect(nomes(com('O Sorriso'), 'crime')).toEqual([])
    expect(nomes(com(), 'diplomacia')).toEqual([])
    expect(opcoesDeNovo(com('Poder da Fé'), 'vontade', teste(3))[0]).toMatchObject({ custo: 2, pericia: 'religiao' })
  })
  it('Percepção Paranormal só com dado menor que 10', () => {
    expect(nomes(com('Percepção Paranormal'), 'percepcao', teste(12, 15))).toEqual([])
    expect(nomes(com('Percepção Paranormal'), 'percepcao', teste(4, 15))).toHaveLength(1)
  })
  it('troca só o pior dado e refaz a conta', () => {
    const r = trocarPior(teste(4, 12), false, false, () => 0.999)
    expect(r).toMatchObject({ natural: 20, total: 25, saiu: 20 })
    expect(r.dados.filter((d) => d.mantido)).toHaveLength(1)
    expect(trocarPior(teste(8), false, true, () => 0).total).toBe(13)
    expect(trocarPior(teste(8), false, false, () => 0).total).toBe(6)
  })
  it('Afortunado: o maior dado que deu 1, menos d20', () => {
    const dados = [{ valor: 1, lados: 6 }, { valor: 1, lados: 8 }, { valor: 1, lados: 20 }]
    expect(umParaRolar(com('Afortunado'), dados)).toBe(8)
    expect(umParaRolar(com(), dados)).toBeNull()
    expect(umParaRolar(com('Afortunado'), [{ valor: 1, lados: 20 }])).toBeNull()
  })
})
