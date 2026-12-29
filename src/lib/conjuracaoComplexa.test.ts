import { describe, expect, it } from 'vitest'
import { calcular } from './calculos'
import { alternarEfeito, contaComplexa, desastre, dtParaAprender, efeitosDoSimbolo, limiteDeElementos, novaConjuracao, podeGuardar, pontosPresos } from './conjuracaoComplexa'
import { alternarOpcaoDoRitual, comMaisDados, contaDoRitual, opcoesDoRitual } from './conjurar'
import { agenteSchema, ritualSchema, type Agente } from './esquema'
import { circuloDoNex, contarAcoes, novoInterludio, selosDaFicha } from './interludio'
import { opcoesDeRolagem } from './opcoesDeRolagem'
import { escreverDt, lerDt } from './mesa/rituais'

const agente = (mais: object = {}): Agente => agenteSchema.parse({ nex: 50, attributes: { INT: 2, PRE: 3 }, ...mais })
const ritual = (mais: object = {}) => ritualSchema.parse({ name: 'Decadência', element: 'Morte', circle: 1, resistance: 'Fortitude reduz à metade', duration: 'Instantânea', forms: { normal: '2d8+2' }, ...mais })

describe('conjuração complexa', () => {
  it('sem nada a mais, só soma Presença ao limite de PE', () => {
    expect(contaComplexa(agente(), novaConjuracao(ritual()))).toMatchObject({ dados: 0, bonus: 0, dtOcultismo: 0, dt: 0, maisDados: 0, limite: 3, cura: '', motivos: [] })
  })

  it('o símbolo com material tira um dado, os componentes consumidos dão um, e cada ação extra dá +2', () => {
    const c = { ...novaConjuracao(ritual()), simbolo: ['morte-dt'], acoes: 2 }
    expect(contaComplexa(agente(), c)).toMatchObject({ dados: -1, bonus: 4, dt: 2 })
    expect(contaComplexa(agente(), { ...c, consumir: true }).dados).toBe(0)
    expect(contaComplexa(agente(), { ...c, simbolo: [], consumir: true }).dados).toBe(1)
    // Dois elementos (Mesclar Elemento): a penalidade é uma só.
    expect(contaComplexa(agente(), { ...c, simbolo: ['morte-dano', 'conhecimento-limite'] })).toMatchObject({ dados: -1, maisDados: 1, limite: 5 })
  })

  it('o catalisador entra no lugar do componente, e no Medo consumir não ajuda', () => {
    const c = { ...novaConjuracao(ritual()), consumir: true }
    expect(contaComplexa(agente(), { ...c, opcoes: ['catalisador-perturbador'] }).dados).toBe(0)
    expect(contaComplexa(agente(), { ...c, ritual: ritual({ element: 'Medo' }) }).dados).toBe(0)
  })

  it('ritual desconhecido tem +5 na DT', () => {
    expect(contaComplexa(agente(), novaConjuracao(ritual(), true)).dtOcultismo).toBe(5)
  })

  it('mais dano só com o material do elemento do ritual; resistência, só se houver teste', () => {
    const ids = (r: ReturnType<typeof ritual>, el: 'Morte' | 'Sangue') => efeitosDoSimbolo(r, el).map((e) => e.id)
    expect(ids(ritual(), 'Morte')).toEqual(['morte-dt', 'morte-dano', 'morte-testes'])
    expect(ids(ritual(), 'Sangue')).toEqual(['sangue-cura', 'sangue-sangrar'])
    expect(ids(ritual({ resistance: '', forms: {} }), 'Morte')).toEqual(['morte-dt'])
  })

  it('um efeito por elemento, e um elemento só, ou dois com Mesclar Elemento', () => {
    expect(alternarEfeito(['morte-dt'], 'morte-dano', 2)).toEqual(['morte-dano'])
    expect(alternarEfeito(['morte-dt'], 'sangue-cura', 1)).toEqual(['sangue-cura'])
    expect(alternarEfeito(['morte-dt'], 'sangue-cura', 2)).toEqual(['morte-dt', 'sangue-cura'])
    expect(alternarEfeito(['morte-dt', 'sangue-cura'], 'energia-movimento', 2)).toEqual(['sangue-cura', 'energia-movimento'])
    expect(alternarEfeito(['morte-dt'], 'morte-dt', 1)).toEqual([])
    expect([limiteDeElementos(agente()), limiteDeElementos(agente({ abilities: [{ title: 'NEX 65% - Anular Ritual' }] }))]).toEqual([1, 2])
  })

  it('guarda rituais de reação; com Conjuração Marcial, os de ação padrão na arma', () => {
    const marcial = agente({ abilities: [{ title: 'Conjuração Marcial' }] })
    expect(podeGuardar(agente(), ritual({ execution: 'Reação' }))).toBe('corpo')
    expect(podeGuardar(agente(), ritual())).toBeNull()
    expect(podeGuardar(marcial, ritual())).toBe('arma')
    expect(podeGuardar(marcial, ritual({ execution: 'Completa' }))).toBeNull()
    expect(pontosPresos(agente({ rituals: { prepared: [{ cost: 3 }, { cost: 1 }] } }))).toBe(4)
  })

  it('os desastres seguem o círculo, o NEX e a DT da ficha', () => {
    const r = ritual({ circle: 3 })
    expect(desastre(1, r, 20, 18).texto).toContain('VD 80')
    expect(desastre(2, r, 20, 18)).toMatchObject({ dano: { dados: '9d12', em: 'pv' } })
    expect(desastre(2, r, 20, 18).texto).toContain('DT 23')
    expect(desastre(3, r, 20, 18)).toMatchObject({ dano: { dados: '6d10', em: 'mental' } })
    expect([4, 5, 6, 7, 8].map((n) => desastre(n, r, 20, 18)).map((d) => [d.atributo, d.condicao])).toEqual([['AGI', 'desprevenido'], ['FOR', 'debilitado'], ['INT', 'esmorecido'], ['PRE', 'alquebrado'], ['VIG', 'enjoado']])
  })

  it('aprender: DT por círculo, uma ação por tentativa, selo da ficha', () => {
    expect([1, 2, 3, 4].map(dtParaAprender)).toEqual([20, 25, 30, 35])
    expect([5, 24, 25, 55, 85, 99].map(circuloDoNex)).toEqual([1, 1, 2, 3, 4, 4])
    expect(contarAcoes({ ...novoInterludio(), aprender: [{ ritual: ritual(), selo: '' }] })).toBe(1)
    expect(selosDaFicha(agente({ inventory: { items: [{ name: 'Selo paranormal (Decadência)' }, { name: 'Lanterna' }] } }))).toHaveLength(1)
  })
})

describe('catalisadores e Parareligiosidade', () => {
  const itens = (...nomes: string[]) => ({ inventory: { items: nomes.map((name) => ({ id: name, name: `Catalisador ritualístico: ${name}` })) } })
  const ids = (a: Agente, r = ritual()) => opcoesDoRitual(a, r).map((o) => o.id)

  it('só aparecem os do inventário que servem ao ritual', () => {
    const a = agente(itens('ampliador', 'potencializador', 'prolongador', 'perturbador'))
    expect(ids(a)).toEqual(['catalisador-ampliador', 'catalisador-potencializador', 'catalisador-perturbador'])
    expect(ids(a, ritual({ duration: 'Cena', forms: {}, resistance: '' }))).toEqual(['catalisador-ampliador', 'catalisador-prolongador'])
    expect(ids(a, ritual({ element: 'Medo' }))).toEqual([])
    expect(ids(agente())).toEqual([])
  })

  it('dão o dado ou a DT a mais, e gastam o item', () => {
    const a = agente(itens('potencializador', 'perturbador'))
    expect(contaDoRitual(a, ritual(), 'normal', ['catalisador-potencializador'])).toMatchObject({ custo: 1, maisDados: 1, dt: 0, itens: ['potencializador'] })
    expect(contaDoRitual(a, ritual(), 'normal', ['catalisador-perturbador'])).toMatchObject({ dt: 2, dtAMais: 2, itens: ['perturbador'] })
    expect(comMaisDados('2d8+2', 1)).toBe('3d8+2')
    expect(comMaisDados('d8', 1)).toBe('2d8')
  })

  it('um por ritual; dois com Domínio Esotérico', () => {
    const a = agente(itens('potencializador', 'perturbador'))
    const dominio = agente({ ...itens('potencializador', 'perturbador'), abilities: [{ title: 'Domínio Esotérico' }] })
    const dois = ['catalisador-potencializador', 'catalisador-perturbador']
    expect(alternarOpcaoDoRitual([dois[0]], dois[1], a)).toEqual([dois[1]])
    expect(alternarOpcaoDoRitual([dois[0]], dois[1], dominio)).toEqual(dois)
    expect(contaDoRitual(a, ritual(), 'normal', dois).itens).toHaveLength(1)
    expect(contaDoRitual(dominio, ritual(), 'normal', dois).itens).toHaveLength(2)
  })

  it('Parareligiosidade custa 2 PE, que entram na DT, e não gasta item', () => {
    const a = agente({ abilities: [{ title: 'NEX 65% - Parareligiosidade' }] })
    expect(contaDoRitual(a, ritual(), 'normal', ['fe-potencializador'])).toMatchObject({ custo: 3, maisDados: 1, itens: [] })
  })

  it('a DT a mais viaja no detalhe da rolagem', () => {
    expect(lerDt(`[3, 5]+2 = 10${escreverDt(4)}`)).toBe(4)
    expect(lerDt(`[3, 5]+2 = 10${escreverDt(0)}`)).toBe(0)
  })
})

describe('bônus no teste de Ocultismo', () => {
  const com = (mais: object) => calcular(agente(mais)).pericias.ocultismo

  it('Olhar Sinistro troca Intelecto por Presença, se for maior', () => {
    const poder = { abilities: [{ title: 'Olhar Sinistro', automatic: true }] }
    expect(com(poder)).toMatchObject({ atributo: 'PRE', valorAtributo: 3 })
    expect(com({ ...poder, attributes: { INT: 4, PRE: 3 } })).toMatchObject({ atributo: 'INT', valorAtributo: 4 })
    expect(com({ abilities: [{ title: 'Olhar Sinistro' }] }).atributo).toBe('INT')
  })

  it('Traçado Conjuratório vale só depois de usado, até o fim da cena', () => {
    const abilities = [{ title: 'Traçado Conjuratório' }]
    const antes = calcular(agente({ abilities }))
    const depois = calcular(agente({ abilities, scene: { effects: ['tracado conjuratorio'] } }))
    expect([antes.pericias.ocultismo.bonus, depois.pericias.ocultismo.bonus]).toEqual([0, 2])
    expect(depois.pericias.vontade.bonus - antes.pericias.vontade.bonus).toBe(2)
    expect(depois.dtRituais - antes.dtRituais).toBe(2)
  })

  it('Valer-se do Caos aparece em qualquer perícia, sem custo', () => {
    const o = opcoesDeRolagem(agente({ abilities: [{ title: 'Valer-se do Caos' }] }), 'ocultismo', null)
    expect(o).toMatchObject([{ id: 'caos', custo: 0, efeito: { dados: 1 } }])
  })
})
