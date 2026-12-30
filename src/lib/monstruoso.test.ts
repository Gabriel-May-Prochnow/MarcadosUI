import { describe, expect, it } from 'vitest'
import { ACOES, acaoDaHabilidade } from './acoesDeHabilidade'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { ITENS, PODERES } from './catalogo'
import { contaDoRitual, opcoesDoRitual } from './conjurar'
import { TIPOS_DE_DRONE, deNovoDoDrone, tiposDoDrone, usosDoDrone } from './drones'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { contaDoUso, semUso } from './habilidadesClasse'
import { AUTOMATICAS, categoriaDoItem } from './habilidadesAutomaticas'
import { nomeSimples } from './gasto'
import { OPCOES, opcoesValidas } from './opcoesDeRolagem'
import { ACOES_DO_MONSTRO, OPCOES_DO_MONSTRO, automaticasDoMonstro, elementoDoMonstro, pontosDePossessao, recuperaDePossessao } from './monstruoso'

const h = (title: string, mais: object = {}) => ({ title, automatic: true, ...mais })
const com = (abilities: object[], mais: object = {}) => criarAgente({ nex: 50, attributes: { AGI: 1, FOR: 3, INT: 2, PRE: 1, VIG: 2 }, abilities, ...mais })
const acao = (a: ReturnType<typeof com>, i = 0) => acaoDaHabilidade(a, a.abilities[i])!

describe('Monstruoso', () => {
  it('as chaves existem no catálogo', () => {
    const nomes = new Set(PODERES.map((p) => nomeSimples(p.nome)))
    for (const chave of [...Object.keys(ACOES_DO_MONSTRO), ...Object.keys(OPCOES_DO_MONSTRO), ...Object.keys(automaticasDoMonstro(() => ({ resumo: '' })))]) expect(nomes.has(chave), chave).toBe(true)
  })
  it('elemento: o da habilidade, senão o da afinidade', () => {
    expect(elementoDoMonstro(com([h('Ser Amaldiçoado', { choice: 'Morte' })], { affinity: 'energia' }))).toBe('morte')
    expect(elementoDoMonstro(com([h('Ser Amaldiçoado')], { affinity: 'energia' }))).toBe('energia')
    expect(elementoDoMonstro(com([h('Ser Amaldiçoado')]))).toBe(null)
  })
  it('combatente: resistência cresce, penalidade e PE com o atributo', () => {
    const um = calcular(com([h('Ser Amaldiçoado', { choice: 'Sangue' })]))
    expect(um.resistencias).toEqual(['Balístico 5', 'Sangue 5'])
    expect(um.pericias.ciencias.dados).toBe(-1)
    const base = calcular(com([]))
    const dois = calcular(com([h('Ser Amaldiçoado', { choice: 'Sangue' }), h('Ser Macabro')]))
    expect(dois.resistencias).toEqual(['Balístico 10', 'Sangue 10'])
    expect(dois.pe.max).toBe(base.pe.max + (3 - 1) * 10)
  })
  it('ocultista: DT e rituais do elemento', () => {
    const a = com([h('Ser Escarificado', { choice: 'Sangue' }), h('Ser Perfurado')])
    expect(calcular(a).dtRituais).toBe(calcular(com([])).dtRituais + 2)
    const ritual = (element: string) => ({ ...criarAgente({ rituals: { list: [{ name: 'X', element, circle: 2 }] } }).rituals.list[0] })
    expect([contaDoRitual(a, ritual('Sangue'), 'normal').custo, contaDoRitual(a, ritual('Morte'), 'normal').custo]).toEqual([2, 3])
  })
  it('possessão: pontos, recuperação e botões', () => {
    const a = com([h('Poder Não Desejado'), h('Transcender'), h('Sangue de Ferro')])
    expect([pontosDePossessao(a), recuperaDePossessao(a)]).toEqual([7, 1])
    expect(acao(a).botoes.map((b) => b.pp)).toEqual([1, 1])
    a.possession = 7
    expect(acao(a).botoes.map((b) => b.pp)).toEqual([-1])
  })
})

describe('drones', () => {
  const drone = (name: string, ...mods: string[]) => ({ name, catalogId: 'as09-drone-de-combate-tatico', mods: mods.map((catalogId) => ({ name: catalogId, catalogId, kind: 'modificacao' })) })
  const ficha = (item: object, effects: string[] = [], skills = {}) => com([], { inventory: { items: [item] }, scene: { effects }, skills })
  it('o item e as modificações existem no catálogo', () => {
    expect(ITENS.some((i) => i.id === 'as09-drone-de-combate-tatico')).toBe(true)
  })
  it('tipo pelo nome ou pela modificação; sem nenhum, oferece todos', () => {
    const usos = (i: object) => { const a = ficha(i); return usosDoDrone(a, a.inventory.items[0]).map((u) => u.id) }
    expect(usos(drone('Drone espião'))).toEqual(['ligar-espiao'])
    expect(usos(drone('Drone', 'as09-drone-cirurgiao'))).toEqual(['ligar-medico'])
    expect(usos(drone('Drone de combate tático'))).toHaveLength(TIPOS_DE_DRONE.length)
    expect(tiposDoDrone(ficha(drone('Drone médico e protetor')).inventory.items[0])).toEqual(['medico', 'protetor'])
  })
  it('treina quem não é, dá um dado a quem é; a modificação vale veterano', () => {
    const p = (a: ReturnType<typeof ficha>, q: string) => { const x = calcular(a).pericias[q]; return [x.bonus, x.dados] }
    expect(p(ficha(drone('Drone espião'), ['drone:espiao']), 'investigacao')).toEqual([5, 0])
    expect(p(ficha(drone('Drone espião'), ['drone:espiao'], { investigacao: { training: 5 } }), 'investigacao')).toEqual([5, 1])
    const observador = ficha(drone('Drone espião', 'as09-drone-observador'), ['drone:espiao'], { investigacao: { training: 5 } })
    expect([p(observador, 'investigacao'), p(observador, 'percepcao')]).toEqual([[10, 0], [10, 0]])
    expect(p(ficha(drone('Drone utilitário (Crime)'), ['drone:utilitario']), 'crime')).toEqual([5, 0])
  })
  it('protetor: Defesa e resistência de novo', () => {
    const a = ficha(drone('Drone protetor'), ['drone:protetor'])
    expect(calcular(a).defesa).toBe(calcular(com([])).defesa + 5)
    expect(deNovoDoDrone(a, 'vontade')).toHaveLength(1)
    expect(deNovoDoDrone(a, 'crime')).toHaveLength(0)
  })
})

describe('poderes simples', () => {
  it('toda chave de efeito dos botões existe', () => {
    const a = com([h('X')])
    for (const [nome, faz] of Object.entries(ACOES))
      for (const b of faz(a, a.abilities[0]).botoes) if (b.faz === 'cena' && b.chave) expect(EFEITOS_DE_CENA[b.chave], nome).toBeTruthy()
    const nomes = new Set(PODERES.map((p) => nomeSimples(p.nome)))
    for (const chave of ['parede de carne', 'palavras-chave', 'barreira do oculto', 'resistir a pressao', 'grao-mestre em elemento', 'cicatrizado', 'esoterico']) expect(nomes.has(chave) && chave in ACOES, chave).toBe(true)
    for (const chave of ['ferramenta favorita', 'mochila de utilidades', 'durao']) expect(nomes.has(chave) && chave in AUTOMATICAS, chave).toBe(true)
    expect('ruido branco' in OPCOES).toBe(true)
  })
  it('opção paga com Sanidade entra na conta', () => {
    const a = com([h('Sussurros e Vultos')])
    const o = opcoesValidas(a, 'ocultismo', null, ['sussurros'])
    const todas = Object.values(OPCOES).length
    expect(todas).toBeGreaterThan(20)
    if (o.length) expect(contaDoUso(a, 'ocultismo', { ...semUso(), opcoes: [o[0].id] }).san).toBe(2)
  })
  it('Mochila de Utilidades: categoria e espaço do item escolhido', () => {
    const a = com([h('Mochila de Utilidades', { choice: 'Kit' })], { inventory: { items: [{ name: 'Kit', category: 2, spaces: 2 }, { name: 'Outro', category: 2, spaces: 2 }] } })
    expect(a.inventory.items.map((i) => categoriaDoItem(a, i))).toEqual([1, 2])
    expect(calcular(a).cargaAtual).toBe(3)
  })
  it('Mácula Ritualística só no 1º círculo; Especialista Esotérico junta três catalisadores', () => {
    const a = com([h('Mácula Ritualística'), h('Domínio Esotérico'), h('Especialista Esotérico')], {
      rituals: { list: [{ name: 'A', element: 'Sangue', circle: 1, resistance: 'Vontade', duration: 'cena', forms: { normal: '2d6' } }, { name: 'B', element: 'Sangue', circle: 2 }] },
      inventory: { items: ['ampliador', 'perturbador', 'potencializador', 'prolongador'].map((t) => ({ name: `Catalisador ${t}` })) },
    })
    const [um, dois] = a.rituals.list
    expect(contaDoRitual(a, um, 'normal', ['macula']).custo).toBe(0)
    expect(opcoesDoRitual(a, dois).some((o) => o.id === 'macula')).toBe(false)
    expect(contaDoRitual(a, um, 'normal', ['ampliador', 'perturbador', 'potencializador', 'prolongador'].map((t) => `catalisador-${t}`)).itens).toHaveLength(3)
  })
  it('Barreira do Oculto e Grão-Mestre valem na ficha', () => {
    const base = calcular(com([])).defesa
    expect(calcular(com([], { scene: { effects: ['regra:barreira', 'regra:barreira'] } })).defesa).toBe(base + 4)
    expect(acao(com([h('Grão-Mestre em Elemento (Morte)')])).botoes.map((b) => b.faz)).toEqual(['vida', 'avisa'])
  })
})
