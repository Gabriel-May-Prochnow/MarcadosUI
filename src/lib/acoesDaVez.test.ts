import { describe, expect, it } from 'vitest'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { acaoDoRitual, acoesDosEfeitos, acoesQueRestam, nenhuma } from './acoesDaVez'
import { agenteSchema, type Agente } from './esquema'
import { PODERES } from './catalogo'
import { nomeDaHabilidade } from './efeitoRolagem'
import { espacosDoItem } from './habilidadesAutomaticas'

const ficha = (...titulos: string[]): Agente => agenteSchema.parse({ nex: 50, abilities: titulos.map((title, i) => ({ id: `h${i}`, title })) })
const botoes = (a: Agente) => acaoDaHabilidade(a, a.abilities[0])!.botoes

describe('ações da vez', () => {
  it('uma padrão e uma de movimento, mais as que vieram', () => {
    expect(acoesQueRestam(nenhuma(), nenhuma())).toEqual({ padrao: 1, movimento: 1, motivo: '' })
    expect(acoesQueRestam({ padrao: 1, movimento: 0 }, { padrao: 1, movimento: 0 })).toMatchObject({ padrao: 1, movimento: 1 })
    expect(acoesQueRestam({ padrao: 3, movimento: 2 }, nenhuma())).toMatchObject({ padrao: 0, movimento: 0 })
  })
  it('condições tiram', () => {
    expect(acoesQueRestam(nenhuma(), nenhuma(), ['pasmo'])).toEqual({ padrao: 0, movimento: 0, motivo: 'Pasmo: nenhuma ação' })
    expect(acoesQueRestam(nenhuma(), nenhuma(), ['enjoado'])).toMatchObject({ padrao: 1, movimento: 1 })
    expect(acoesQueRestam({ padrao: 0, movimento: 1 }, nenhuma(), ['enjoado'])).toMatchObject({ padrao: 0, movimento: 0 })
    expect(acoesQueRestam({ padrao: 0, movimento: 1 }, { padrao: 1, movimento: 0 }, ['enjoado'])).toMatchObject({ padrao: 1, movimento: 0 })
  })
  it('Velocidade Mortal e a execução dos rituais', () => {
    expect(acoesDosEfeitos(['ritual:velocidade-mortal:0::'])).toEqual({ padrao: 0, movimento: 1 })
    expect(acoesDosEfeitos(['ritual:velocidade-mortal:1::'])).toEqual({ padrao: 1, movimento: 0 })
    expect(['Padrão', 'Completa', 'Reação', 'Livre', '1 dia'].map(acaoDoRitual)).toEqual(['padrao', 'completa', null, null, null])
  })
  it('cada poder dá a ação, com o custo e o limite do livro', () => {
    const de = (...t: string[]) => botoes(ficha(...t)).map((b) => [b.ganha, b.custo, b.limite])
    expect(de('Posição de Combate')).toEqual([['movimento', 2, 'cena']])
    expect(de('Surto de Adrenalina')).toEqual([['padrao', 5, 'rodada'], ['movimento', 5, 'rodada']])
    expect(de('Sempre Alerta')).toEqual([['padrao', 0, 'cena']])
    expect(de('Surto Temporal')).toEqual([['padrao', 3, 'cena']])
    expect(de('Surto Temporal', 'Surto Temporal')).toEqual([['padrao', 3, 'rodada']])
    expect(de('Surto Mortal')).toEqual([['completa', 6, 'rodada']])
    expect(de('Presença Brutal')).toEqual([['padrao', 0, 'cena']])
  })
  it('a dica "uma vez por cena" já marca o limite', () => {
    expect(botoes(ficha('Saúde Sobrenatural'))[0].limite).toBe('cena')
    expect(botoes(ficha('En Passant'))[0]).toMatchObject({ custo: 4, limite: 'rodada' })
  })
  it('os nomes são os do catálogo', () => {
    const nomes = new Set(PODERES.map((p) => nomeDaHabilidade({ title: p.nome })))
    for (const n of ['posicao de combate', 'surto de adrenalina', 'sempre alerta', 'surto temporal', 'movimento tatico', 'saque rapido']) expect(nomes.has(n), n).toBe(true)
  })
  it('Traço de Inconsistência: o item escolhido não ocupa espaço', () => {
    const a = agenteSchema.parse({ abilities: [{ id: 'h', title: 'Traço de Inconsistência', choice: 'Fuzil', automatic: true }], inventory: { items: [{ id: 'i', name: 'Fuzil', spaces: 2 }, { id: 'j', name: 'Faca', spaces: 1 }] } })
    expect(a.inventory.items.map((i) => espacosDoItem(a, i))).toEqual([0, 1])
  })
})
