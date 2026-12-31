import { describe, expect, it } from 'vitest'
import { agenteSchema } from '../esquema'
import { achar, nomeDaHabilidade } from '../efeitoRolagem'
import { PODERES_OFICIAIS } from '../catalogo/poderes'
import { condicoesAoMudarPv } from './iniciativa'
import { agirFurtivo, novaFurtividade } from './furtividade'
import { aAnular, acoesDaInvestigacao, ajusteDaAcao, aResolver, descontoDaDt, novaInvestigacao, pedirAcao, poderesDaInvestigacao, proximaRodada, qualImprevisto, resolverAcao, rodadasDisponiveis, surgir, type AcaoInvestigacao } from './investigacao'
import { dadosDaCorrida, escolherCorrida, novaPerseguicao } from './perseguicao'
import { anotarUso, CAUSALIDADE_SEMPRE, poderJunto, PODERES_DE_CENA } from './poderesDeCena'
import { manterSentidos, pressentir, sorteioDaVez } from './sentido'

const quem = ['a', 'b', 'c'].map((ficha) => ({ ficha, nome: ficha.toUpperCase() }))
const nova = (mais = {}) => novaInvestigacao({ id: 'i', nome: '', evento: '', rodadas: 3, tresFalhas: false, horror: true, quem, ...mais })
const acao = (ficha: string, mais: Partial<AcaoInvestigacao> = {}): AcaoInvestigacao => ({ id: `${ficha}1`, ficha, nome: ficha, tipo: 'procurar', pericia: 'percepcao', como: '', alvo: null, ...mais })
const cai = (d: number) => ({ d, quem: 0.5, onde: 0.99 })
const chaves = (i: ReturnType<typeof nova>, jeitos: string[]) => poderesDaInvestigacao(i, 'a', jeitos).map((p) => p.chave)

it('todas existem no catálogo, com o mesmo nome', () => {
  const nomes = new Set(PODERES_OFICIAIS.map((p) => nomeDaHabilidade({ title: p.nome })))
  expect(PODERES_DE_CENA.filter((n) => !nomes.has(n))).toEqual([])
  expect(achar(agenteSchema.parse({ abilities: [{ id: 'x', title: 'Sem Tempo, Irmão' }] }), 'sem tempo, irmao')).toBeTruthy()
})

describe('eventos da investigação', () => {
  it('sem o suplemento, só as ações do livro básico', () => {
    expect(acoesDaInvestigacao(nova({ horror: false }))).toEqual(['procurar', 'facilitar', 'ajudar', 'outra'])
    expect(acoesDaInvestigacao(nova())).toEqual(['procurar', 'facilitar', 'ajudar', 'obstinada', 'recapitular', 'compartilhar', 'outra'])
  })
  it('recapitular dá certo uma vez só na cena', () => {
    const i = nova()
    expect(pedirAcao(i, acao('a', { tipo: 'recapitular', pericia: '' }))).toBe(true)
    resolverAcao(i, 'a1', { total: 18, passou: true })
    expect(acoesDaInvestigacao(i)).not.toContain('recapitular')
    expect(pedirAcao(i, acao('b', { tipo: 'recapitular', pericia: '' }))).toBe(false)
    expect(pedirAcao(i, acao('b', { tipo: 'compartilhar', pericia: '', alvo: 'b' }))).toBe(false)
  })
  it('cada evento acontece uma vez; de 6 a 8, nada', () => {
    const i = nova()
    expect(surgir(i, cai(9)).ficha).toBe('b')
    expect(qualImprevisto(i, cai(9)).nome).toBe('Sem evento')
    expect([6, 7, 8].map((d) => qualImprevisto(i, cai(d)).nome)).toEqual(Array(3).fill('Sem evento'))
  })
  it('a interrupção sem ninguém cuidar tira uma rodada', () => {
    const i = nova()
    surgir(i, cai(3))
    proximaRodada(i)
    expect(rodadasDisponiveis(i)).toBe(2)
    const j = nova()
    surgir(j, cai(3))
    expect(pedirAcao(j, acao('a', { tipo: 'resolver', pericia: '' }))).toBe(true)
    resolverAcao(j, 'a1', { total: null, passou: null })
    proximaRodada(j)
    expect(rodadasDisponiveis(j)).toBe(3)
  })
  it('a complicação pesa em todos até alguém passar; ferimento fica, distração e auxílio passam', () => {
    const i = nova()
    for (const d of [9, 10, 11, 12]) surgir(i, cai(d), true)
    expect(ajusteDaAcao(i, 'b', 'procurar', 'VIG')).toMatchObject({ dados: -2, soma: 0 })
    expect(ajusteDaAcao(i, 'a', 'obstinada', 'VIG')).toMatchObject({ dados: 0, soma: 2 })
    pedirAcao(i, acao('a', { tipo: 'resolver' }))
    resolverAcao(i, 'a1', { total: 5, passou: false })
    expect(aResolver(i)?.d).toBe(11)
    proximaRodada(i)
    expect(i.imprevistos?.map((x) => x.d)).toEqual([10, 11])
    pedirAcao(i, acao('a', { tipo: 'resolver' }))
    resolverAcao(i, 'a1', { total: 25, passou: true })
    expect(ajusteDaAcao(i, 'a', 'procurar', 'PRE').dados).toBe(0)
  })
})

describe('habilidades na investigação', () => {
  it('Causalidade Fortuita baixa a DT até a primeira pista; com afinidade, sempre', () => {
    const i = nova()
    const a = acao('a')
    expect(descontoDaDt(i, a, ['causalidade fortuita'])).toBe(5)
    pedirAcao(i, a)
    resolverAcao(i, 'a1', { total: 30, passou: true })
    expect([descontoDaDt(i, a, ['causalidade fortuita']), descontoDaDt(i, a, ['causalidade fortuita', CAUSALIDADE_SEMPRE]), descontoDaDt(i, acao('b'), ['causalidade fortuita'])]).toEqual([0, 5, 5])
  })
  it('Pensamento Ágil uma vez por rodada, Guiado uma por cena, Última Olhada só na última', () => {
    const i = nova()
    const j = ['pensamento agil', 'guiado pelo paranormal', 'uma ultima olhada']
    expect(chaves(i, j)).toEqual(['pensamento agil', 'guiado pelo paranormal'])
    anotarUso(i, 'a', 'pensamento agil', 1)
    anotarUso(i, 'a', 'guiado pelo paranormal')
    expect(chaves(i, j)).toEqual([])
    proximaRodada(i)
    proximaRodada(i)
    expect(chaves(i, j)).toEqual(['pensamento agil', 'uma ultima olhada'])
  })
  it('Método Investigativo: uma rodada a mais, e o evento desta rodada vira nada, cada vez mais caro', () => {
    const i = nova({ metodo: 'A' })
    expect(rodadasDisponiveis(i)).toBe(4)
    expect(chaves(i, ['metodo investigativo'])).toEqual([])
    surgir(i, cai(4))
    expect(aAnular(i)?.d).toBe(4)
    expect(poderesDaInvestigacao(i, 'a', ['metodo investigativo'])[0].custo).toBe(2)
    anotarUso(i, 'a', 'metodo investigativo')
    expect(poderesDaInvestigacao(i, 'a', ['metodo investigativo'])[0].custo).toBe(4)
    proximaRodada(i)
    expect(aAnular(i)).toBeNull()
  })
  it('Sem Tempo, Irmão entra só em facilitar, uma vez', () => {
    const i = nova()
    expect(poderJunto(i, 'a', ['sem tempo, irmao'], 'investigar:procurar')).toBeNull()
    expect(poderJunto(i, 'a', ['sem tempo, irmao'], 'investigar:facilitar')?.custo).toBe(0)
    anotarUso(i, 'a', 'sem tempo, irmao')
    expect(poderJunto(i, 'a', ['sem tempo, irmao'], 'investigar:facilitar')).toBeNull()
  })
  it('Sentido Premonitório paga por rodada, guarda o que vem e acaba sem PE', async () => {
    const i = nova()
    let pe = 4
    const sala = { pontos: () => pe, perder: async (_f: string, _o: string, n: number) => ((pe -= n), true) }
    expect(chaves(i, ['sentido premonitorio'])).toEqual(['sentido premonitorio'])
    pressentir(i, sala, 'a', { chave: 'sentido premonitorio', nome: '', custo: 3, dica: '' }, '2d6')
    const previsto = i.previsto!
    expect(pe).toBe(1)
    expect(sorteioDaVez(i, '2d6')).toEqual(previsto)
    expect(i.previsto).not.toBeNull()
    manterSentidos(i, sala)
    expect([pe, i.sentindo]).toEqual([0, ['a']])
    manterSentidos(i, sala)
    expect(i.sentindo).toEqual([])
  })
})

it('perseguição: Caminho para Forca dá 2 dados a cada um dos outros', () => {
  const p = novaPerseguicao({ id: 'p', nome: '', presa: true, dt: 20, meta: 3, limite: 3, pericia: 'atletismo', quem })
  escolherCorrida(p, 'a', { acao: 'sacrificio', pericia: 'atletismo', alvo: null, atalho: false, poder: true })
  expect(dadosDaCorrida(p, 'b', { evento: {}, obstaculo: false, atrapalhadas: [] })).toBe(2)
})

it('furtividade: esconder-se tira 2 e chamar atenção livra todos', () => {
  const f = novaFurtividade({ id: 'f', nome: '', dt: 15, grupo: false, quem: quem.map((q) => ({ ...q, visibilidade: 2 })) })
  agirFurtivo(f, 'a', 'esconder', null, { id: '1', total: 20, passou: true, esconde: 2 })
  expect(f.quem[0].visibilidade).toBe(0)
  agirFurtivo(f, 'b', 'chamar', 'a', { id: '2', total: null, passou: null, todos: true })
  expect(f.quem.map((q) => q.visibilidade)).toEqual([0, 4, 0])
})

it('Apego Angustiado: a 0 de Vida, morrendo, mas acordado', () => {
  expect(condicoesAoMudarPv([], 5, 0, true)).toEqual(['morrendo'])
})
