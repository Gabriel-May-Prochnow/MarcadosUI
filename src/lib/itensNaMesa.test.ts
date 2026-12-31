import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { ITENS } from './catalogo'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { comEfeitos } from './efeitoRolagem'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { perigoDoEspecial } from './especiais'
import { contarAcoes, novoInterludio } from './interludio'
import { AS_PRESSAS, custoNaHora, serveNaHora } from './itemNaHora'
import { ITENS_DE_AREA, ITENS_NO_ALVO, USO_COMPLETO } from './itensNaMesa'
import { ITENS_NA_ROLAGEM } from './itensNaRolagem'
import { rituaisDaFicha } from './mesa/rituais'
import { opcoesDeRolagem, opcoesValidas } from './opcoesDeRolagem'
import { chaveDasPartes } from './rituaisDeArea'
import { acoesDeSelar, maximoDeSelos, seloDe, selosFeitos, selosPorAcao, usosDoSelo } from './selos'
import { dtDoItemNaMesa, usosDoItem } from './usosDeItem'

const nas = (...nomes: string[]) => nomes.map((title) => ({ title }))
const com = (items: object[], outros: object = {}) => criarAgente({ nex: 50, attributes: { FOR: 1, AGI: 2, INT: 3, PRE: 2, VIG: 2 }, inventory: { items }, ...outros })
const um = (catalogId: string, item: object = {}, outros: object = {}) => {
  const a = com([{ catalogId, name: catalogId, ...item }], outros)
  return { a, item: a.inventory.items[0], usos: usosDoItem(a, a.inventory.items[0]) }
}
const doCatalogo = (id: string) => ITENS.find((i) => i.id === id)!

describe('itens que atingem alguém', () => {
  it('existem no catálogo, e a mesa entende o que fazem', () => {
    const ids = new Set(ITENS.map((i) => i.id))
    expect([...Object.keys(ITENS_DE_AREA), ...Object.keys(ITENS_NO_ALVO), ...USO_COMPLETO, ...ITENS_NA_ROLAGEM].filter((i) => !ids.has(i))).toEqual([])
    const lida = (id: string, partes?: string) => partes === undefined || perigoDoEspecial(chaveDasPartes(id, partes, 20)) !== null
    for (const [id, { area }] of Object.entries(ITENS_DE_AREA)) expect([id, lida(id, area.partes), lida(id, area.botao?.partes)]).toEqual([id, true, true])
    for (const [id, x] of Object.entries(rituaisDaFicha(com([]), 20))) if (x.especial) expect([id, perigoDoEspecial(x.especial)]).not.toContain(null)
  })
  it('nenhum nome se repete, porque a mesa acha o item por ele', () => {
    const nomes = [...Object.values(ITENS_DE_AREA), ...Object.values(ITENS_NO_ALVO)].map((x) => x.nome)
    expect(new Set(nomes).size).toBe(nomes.length)
  })
  it('todo item tem o seu botão, com o nome que a mesa procura', () => {
    const lente = { mods: [{ name: 'Lente de Revelação', kind: 'modificacao' }] }
    for (const [id, x] of [...Object.entries(ITENS_DE_AREA), ...Object.entries(ITENS_NO_ALVO)]) {
      const { usos } = um(id, lente)
      expect([id, usos.some((u) => u.naMesa?.nome === x.nome || u.teste?.explode === x.nome)]).toEqual([id, true])
    }
  })
  it('a granada diz como resistir e se gasta', () => {
    const { usos } = um('granada-de-fragmentacao')
    expect(usos).toHaveLength(1)
    expect(usos[0]).toMatchObject({ dados: '8d6', gasta: true, naMesa: { nome: 'Granada de fragmentação', resiste: 'Reflexos DT 22 reduz à metade' } })
  })
  it('taser: a bateria potente aumenta o dado e a DT, e acaba em dois usos', () => {
    const { a, usos } = um('taser', { mods: [{ catalogId: 'acessorio-bateria-potente', name: 'Bateria potente' }] })
    expect([usos[0].dados, usos[0].naMesa!.dt, dtDoItemNaMesa(a, 'taser', ITENS_NO_ALVO.taser)]).toEqual(['1d8', 27, 27])
    expect(um('taser', { charge: 2 }).usos.map((u) => u.id)).toEqual(['recarregar'])
  })
  it('Ferramentas Paranormais: amarras sem gastar PE', () => {
    expect(um('amarras-de-elemento').usos.map((u) => u.custo)).toEqual([2, 1])
    expect(um('amarras-de-elemento', {}, { abilities: nas('Ferramentas Paranormais') }).usos.map((u) => u.custo)).toEqual([0, 0])
  })
  it('Memória Muscular dobra os dados; às pressas, pode explodir na mão', () => {
    const { usos } = um('dinamite', { name: `Dinamite${AS_PRESSAS}` }, { abilities: nas('Memória Muscular', 'Agite Antes de Usar') })
    expect(usos.map((u) => [u.dados, u.custo ?? 0])).toEqual([['8d6', 0], ['16d6', 0], ['16d6', 4]])
    expect(usos[0]).toMatchObject({ risco: { dados: '1d100', ate: 25 }, porPe: 3 })
  })
})

describe('itens com regra própria', () => {
  it('punhos e relógio ficam mais caros a cada uso', () => {
    expect([0, 1, 2].map((charge) => um('punhos-enraivecidos', { charge }).usos[0].custo)).toEqual([2, 4, 6])
    expect([0, 1].map((usesToday) => um('relogio-de-arnaldo', { usesToday }).usos[0].custo)).toEqual([1, 2])
  })
  it('talismã: só o 2 e o 3 deixam o item inteiro', () => {
    const { diz } = um('talisma-da-sorte').usos[0]
    expect([1, 2, 3, 4].map((n) => !!diz!(n).acaba)).toEqual([true, false, false, true])
  })
  it('arreio para no máximo do dia', () => {
    expect(um('arreio-neural', { usesToday: 4 }).usos).toEqual([])
  })
})

describe('itens na rolagem', () => {
  const pistola = { id: 'p', name: 'Pistola', skill: 'pontaria', damage: '1d12', damageType: 'Balístico', critMargin: 18 }
  const soco = { id: 's', name: 'Soco', skill: 'luta', damage: '1d3', damageType: 'Impacto', critMargin: 20 }
  it('munição jurada: +10, dobro da margem e 6d12', () => {
    const { a } = um('municao-jurada', {}, { attacks: [pistola] })
    const [o] = opcoesValidas(a, 'pontaria', a.attacks[0], ['jurada'])
    expect(comEfeitos(a.attacks[0], [o.efeito])).toMatchObject({ attackBonus: 10, critMargin: 15, additionalDamage: [{ value: '6d12', damageType: 'Conhecimento' }] })
  })
  it('punhos trocam o dado e o tipo só dos golpes sem arma', () => {
    const { a } = um('punhos-enraivecidos', {}, { attacks: [pistola, soco] })
    const ids = (n: number) => opcoesDeRolagem(a, a.attacks[n].skill, a.attacks[n]).map((o) => o.id)
    expect([ids(0).includes('punhos'), ids(1).includes('punhos')]).toEqual([false, true])
    expect(comEfeitos(a.attacks[1], opcoesValidas(a, 'luta', a.attacks[1], ['punhos']).map((o) => o.efeito))).toMatchObject({ damage: '1d8', damageType: 'Sangue' })
  })
  it('tablet: só onde falta treino, e custa Sanidade igual ao atributo', () => {
    const { a } = um('tablet-do-saber-custoso', {}, { skills: { ocultismo: { training: 5 } } })
    expect(opcoesDeRolagem(a, 'ocultismo', null).some((o) => o.id === 'tablet')).toBe(false)
    expect(opcoesDeRolagem(a, 'ciencias', null).find((o) => o.id === 'tablet')).toMatchObject({ san: 3, efeito: { teste: 5 } })
  })
  it('fraquezas estudadas somam só depois do estudo', () => {
    const a = com([], { abilities: nas('Estudar Fraquezas') })
    expect(opcoesDeRolagem(a, 'luta', null).some((o) => o.id === 'fraquezas')).toBe(false)
    a.scene.effects = ['estudo:fraqueza', 'estudo:fraqueza']
    expect(opcoesDeRolagem(a, 'investigacao', null).find((o) => o.id === 'fraquezas')!.efeito.teste).toBe(2)
  })
})

describe('item na hora', () => {
  const botao = (nome: string) => {
    const a = com([], { abilities: nas(nome) })
    const b = acaoDaHabilidade(a, a.abilities[0])!.botoes[0]
    if (b.faz !== 'item') throw new Error(nome)
    return b
  }
  it('cada habilidade aceita o que o livro deixa', () => {
    const serve = (nome: string, id: string) => serveNaHora(botao(nome).item, doCatalogo(id), { category: 1, spaces: 1 })
    expect([serve('Improvisar', 'corda'), serve('Improvisar', 'arco')]).toEqual([true, false])
    expect([serve('Preparado para Tudo', 'dinamite'), serve('Preparado para Tudo', 'arco'), serve('Preparado para Tudo', 'municao-jurada')]).toEqual([true, false, false])
    expect([serve('Achado Conveniente', 'arco'), serve('Achado Conveniente', 'amarras-de-elemento')]).toEqual([true, false])
    expect([serve('O Calor do Momento', 'dinamite'), serve('O Calor do Momento', 'corda')]).toEqual([true, false])
  })
  it('custo por categoria', () => {
    const preco = (nome: string, categoria: number) => custoNaHora(botao(nome).item, botao(nome).custo, { categoria: categoria as 0 })
    expect([preco('Improvisar', 0), preco('Improvisar', 2), preco('Preparado para Tudo', 2), preco('Achado Conveniente', 3)]).toEqual([2, 6, 6, 5])
  })
  it('na troca, nem mais caro nem maior', () => {
    const { item } = botao('Profissão Perigo')
    expect(serveNaHora(item, doCatalogo('taser'), { category: 0, spaces: 1 })).toBe(false)
    expect(serveNaHora(item, doCatalogo('taser'), { category: 1, spaces: 1 })).toBe(true)
    expect(serveNaHora(item, doCatalogo('taser'))).toBe(false)
  })
  it('fora do limite da patente não conta', () => {
    expect(calcular(com([{ name: 'A', category: 2 }, { name: 'B', category: 2, offLimit: true }])).itensPorCategoria[1]).toBe(1)
  })
  it('Maldição Suprema conta três categorias a menos', () => {
    const dts = (...n: string[]) => {
      const a = com([], { abilities: nas('Reproduzir Maldição', ...n) })
      return acaoDaHabilidade(a, a.abilities[0])!.botoes.map((b) => ('dt' in b ? b.dt : 0))
    }
    expect([dts(), dts('Maldição Suprema')]).toEqual([[10, 15, 20, 25, 30], [10, 10, 10, 10, 15]])
  })
})

describe('selos', () => {
  const ritual = { id: 'r', name: 'Decadência', catalogId: 'decadencia', circle: 1, element: 'Morte', resistance: 'Fortitude reduz à metade', forms: { normal: '2d8+2', discente: '3d8+3' }, extraCost: { discente: 2 } }
  const quem = (abilities: string[], sabe = true) => {
    const a = com([], { abilities: nas(...abilities), rituals: { list: [ritual] } })
    const selo = seloDe(a, a.rituals.list[0]).seal!
    if (!sabe) a.rituals.list = []
    return { a, selo }
  }
  it('quem conhece paga só o que a forma tem a mais; quem não conhece testa', () => {
    const sabe = quem(['Criar Selo'])
    expect(usosDoSelo(sabe.a, sabe.selo).slice(0, 2)).toMatchObject([{ forma: 'normal', custo: 0, dt: null }, { forma: 'discente', custo: 2, dt: null }])
    const nao = quem(['Criar Selo'], false)
    expect(usosDoSelo(nao.a, nao.selo)).toMatchObject([{ forma: 'normal', custo: 0, dt: 21 }])
    const facil = quem(['Caligrafia Eficiente'], false)
    expect(usosDoSelo(facil.a, facil.selo)[0].dt).toBe(11)
  })
  it('Selo Supremo: sem teste, sem custo, mais DT e dados', () => {
    const { a, selo } = quem(['Selo Supremo'])
    expect(usosDoSelo(a, selo)[1]).toMatchObject({ custo: 0, dt: null, maisDt: 5, maisDados: 3 })
  })
  it('quantos cabem e quantos por ação', () => {
    const { a } = quem(['Criar Selo'])
    expect([maximoDeSelos(a), selosPorAcao(a), acoesDeSelar(a, 2)]).toEqual([2, 1, 2])
    const { a: b } = quem(['Criar Selo', 'Método Intuitivo', 'Caligrafia Eficiente'])
    expect([maximoDeSelos(b), selosPorAcao(b), acoesDeSelar(b, 4)]).toEqual([4, 3, 2])
    expect(contarAcoes({ ...novoInterludio(), selar: ['r', 'r', 'r', 'r'], fraquezas: 3 }, b)).toBe(3)
  })
  it('a mesa entende o ritual que só está no selo', () => {
    const { a, selo } = quem([], false)
    a.inventory.items = com([{ name: 'Selo', seal: selo, qty: 2 }]).inventory.items
    expect(selosFeitos(a)).toBe(2)
    expect(rituaisDaFicha(a, 20).get('Decadência (Normal)')).toMatchObject({ chave: 'fortitude', passa: 'metade' })
  })
  it('todo efeito novo existe', () => expect([EFEITOS_DE_CENA['prato:morte'], EFEITOS_DE_CENA['estudo:fraqueza'], EFEITOS_DE_CENA['item:praga']]).not.toContain(undefined))
})
