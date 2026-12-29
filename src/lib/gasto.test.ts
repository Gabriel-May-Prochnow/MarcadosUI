import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { PODERES, RITUAIS, habilidadeDoCatalogo, ritualDoCatalogo } from './catalogo'
import { habilidadeSchema, novaModificacao, novoItem, ritualSchema, type Item, type Modificacao } from './esquema'
import { acoesDoItem, contaDoGasto, custoDaHabilidade, custoDoParanormal, custoDoRitual, custoNoTexto, dtParaConjurar, formasDoRitual, recursoDoGasto } from './gasto'

const habilidade = (h: object) => habilidadeSchema.parse(h)
const ritual = (r: object) => ritualSchema.parse(r)

describe('custo do ritual', () => {
  it('sai do círculo e soma o da forma', () => {
    const r = ritual({ circle: 2, extraCost: { discente: 2, verdadeiro: 5 } })
    expect([custoDoRitual(r), custoDoRitual(r, 'discente'), custoDoRitual(r, 'verdadeiro')]).toEqual([3, 5, 8])
    expect([1, 2, 3, 4].map((circle) => custoDoRitual(ritual({ circle })))).toEqual([1, 3, 6, 10])
  })
  it('o custo escrito na ficha vale no lugar do círculo, até zero', () => {
    expect(custoDoRitual(ritual({ circle: 2, cost: 2, extraCost: { discente: 2 } }), 'discente')).toBe(4)
    expect(custoDoRitual(ritual({ circle: 4, cost: 0 }))).toBe(0)
  })
  it('só mostra as formas que existem', () => {
    expect(formasDoRitual(ritual({}))).toEqual(['normal'])
    expect(formasDoRitual(ritual({ extraCost: { discente: 2 } }))).toEqual(['normal', 'discente'])
    expect(formasDoRitual(ritual({ forms: { verdadeiro: '5d6' } }))).toEqual(['normal', 'verdadeiro'])
    for (const r of RITUAIS) expect(custoDoRitual(ritualDoCatalogo(r))).toBeGreaterThan(0)
  })
})

describe('rituais do catálogo', () => {
  const doCatalogo = (id: string) => ritualDoCatalogo(RITUAIS.find((r) => r.id === id)!)
  const dts = (id: string) => formasDoRitual(doCatalogo(id)).map((f) => dtParaConjurar(doCatalogo(id), custoDoRitual(doCatalogo(id), f)))
  it('a DT de cada círculo é a do livro (p. 119 e 121)', () => {
    expect(dts('amaldicoar-arma')).toEqual([21, 23, 26])
    expect(dts('eco-espiral')).toEqual([23, 26, 30])
    expect(dts('contato-paranormal')).toEqual([26, 30, 35])
    expect(dts('controle-mental')).toEqual([30, 35, 40])
    expect(dts('canalizar-o-medo')).toEqual([null])
  })
  it('Desacelerar Impacto tem forma discente, também nas fichas que já o tinham', () => {
    expect(formasDoRitual(doCatalogo('desacelerar-impacto'))).toEqual(['normal', 'discente'])
    const antiga = (r: object) => criarAgente({ rituals: { list: [{ name: 'x', ...r }] } }).rituals.list[0].extraCost
    const extraCost = { discente: 0, verdadeiro: 3 }
    expect(antiga({ catalogId: 'desacelerar-impacto', extraCost })).toEqual({ discente: 3, verdadeiro: 0 })
    expect(antiga({ catalogId: 'desacelerar-impacto', extraCost: { discente: 1, verdadeiro: 3 } })).toEqual({ discente: 1, verdadeiro: 3 })
    expect(antiga({ extraCost })).toEqual(extraCost)
  })
})

describe('custo da habilidade', () => {
  it('vem do catálogo, pelo registro ou pelo nome (fichas do C.R.I.S.)', () => {
    for (const p of PODERES.filter((p) => p.custo)) expect(custoDaHabilidade(habilidadeDoCatalogo(p)), p.id).toBe(parseInt(p.custo!))
    expect(custoDaHabilidade(habilidade({ title: 'NEX 5% - ATAQUE ESPECIAL' }))).toBe(2)
    expect(custoDaHabilidade(habilidade({ title: 'Reanimacao' }))).toBe(10)
    expect(custoDaHabilidade(habilidade({ title: 'Habilidade inventada' }))).toBe(0)
  })
  it('o que está escrito na ficha vale mais, e 0 tira o gasto', () => {
    expect(custoDaHabilidade(habilidade({ title: 'Ataque Especial', cost: 4 }))).toBe(4)
    expect(custoDaHabilidade(habilidade({ title: 'Ataque Especial', cost: 0 }))).toBe(0)
  })
  it('sem catálogo, lê a descrição', () => {
    expect(custoNoTexto('Você pode gastar 3 PE para brilhar. Depois, gaste +1 PE.')).toBe(3)
    expect(custoNoTexto('Pode gastar uma reação e 2 PE para isso.')).toBe(2)
    expect(custoNoTexto('Você pode usar uma ação padrão e 4 PE para isso.')).toBe(4)
    expect(custoNoTexto('Ao conjurar, gaste +2 PE.')).toBe(2)
    for (const t of ['Você recebe 2 PE.', 'Seu custo diminui em –1 PE.', 'Gasta uma ação. Recupera 5 PE.', '+2 PE por NEX', 'Gaste 2 PERÍCIAS', '']) expect(custoNoTexto(t), t).toBe(0)
  })
})

describe('gasto', () => {
  it('nunca passa de zero e diz quanto faltou', () => {
    expect(contaDoGasto(10, 3)).toEqual({ gasto: 3, resta: 7, falta: 0 })
    expect(contaDoGasto(2, 3)).toEqual({ gasto: 2, resta: 0, falta: 1 })
    expect(contaDoGasto(-1, 3)).toEqual({ gasto: 0, resta: 0, falta: 3 })
  })
  it('sai do PD quando a ficha usa Determinação', () => {
    expect(recursoDoGasto(criarAgente({})).sigla).toBe('PE')
    expect(recursoDoGasto(criarAgente({ optionalRules: { determination: true } })).chave).toBe('pd')
  })
  it('fichas antigas continuam valendo, sem custo escrito', () => {
    const a = criarAgente({ abilities: [{ title: 'x' }], rituals: { list: [{ name: 'y' }] } })
    expect([a.abilities[0].cost, a.rituals.list[0].cost]).toEqual([null, null])
  })
})

describe('teste de Ocultismo ao conjurar', () => {
  const morte = ritual({ element: 'Morte', circle: 1 })
  it('a DT é 20 mais o custo; falhar custa Sanidade e, por 5 ou mais, 1 para sempre', () => {
    expect(custoDoParanormal(morte, 'discente', 3, 23)).toEqual({ dt: 23, passou: true, sanidade: 0, permanente: 0 })
    expect(custoDoParanormal(morte, 'discente', 3, 22)).toEqual({ dt: 23, passou: false, sanidade: 3, permanente: 0 })
    expect(custoDoParanormal(morte, 'discente', 3, 19).permanente).toBe(0)
    expect(custoDoParanormal(morte, 'discente', 3, 18)).toEqual({ dt: 23, passou: false, sanidade: 3, permanente: 1 })
  })
  it('Medo não tem teste: a perda é certa e cresce com a forma', () => {
    const medo = ritual({ element: 'Medo', circle: 4 })
    expect(custoDoParanormal(medo, 'normal', 10, 99)).toEqual({ dt: null, passou: false, sanidade: 10, permanente: 1 })
    expect([custoDoParanormal(medo, 'discente', 12, 99).permanente, custoDoParanormal(medo, 'verdadeiro', 15, 99).permanente]).toEqual([2, 3])
  })
  it('a Sanidade perdida para sempre sai do máximo calculado', () => {
    const a = criarAgente({ info: { classCalc: 'Ocultista' } })
    const antes = calcular(a).san.max
    a.sanityLost = 2
    expect(calcular(a).san.max).toBe(antes - 2)
    a.resources.san.maxOverride = 30
    expect(calcular(a).san).toMatchObject({ max: 30, calculado: antes - 2 })
  })
})

describe('itens que gastam PE', () => {
  const com = (mods: Partial<Modificacao>[], resto: Partial<Item> = {}): Item => ({ ...novoItem(), name: 'Katana', kind: 'arma', ...resto, mods: mods.map((m) => ({ ...novaModificacao(), kind: 'maldicao', ...m })) })
  const usos = (i: Item) => acoesDoItem(i).map((a) => [a.nome, a.custo, a.dados])

  it('lê o custo e os dados da maldição do catálogo, pelo id ou pelo nome', () => {
    expect(usos(com([{ catalogId: 'arma-antielemento', name: 'Antielemento' }]))).toEqual([['Antielemento', 2, '4d8']])
    expect(usos(com([{ name: 'energética' }, { name: 'Lancinante' }]))).toEqual([['energética', 2, '']])
  })

  it('o custo escrito na ficha vence, e 0 tira o botão', () => {
    expect(usos(com([{ name: 'Energética', cost: 1 }]))).toEqual([['Energética', 1, '']])
    expect(usos(com([{ name: 'Energética', cost: 0 }]))).toEqual([])
  })

  it('lê a descrição do que foi escrito à mão', () => {
    expect(usos(com([{ name: 'Inventada', description: 'Você pode gastar 3 PE para brilhar.' }]))).toEqual([['Inventada', 3, '']])
  })

  it('Senciente tem o custo de manter; Regenerativa cura; refletir pergunta o custo', () => {
    expect(usos(com([{ catalogId: 'arma-senciente', name: 'Senciente' }]))).toEqual([['Senciente', 2, ''], ['Manter Senciente', 1, '']])
    expect(acoesDoItem(com([{ catalogId: 'protecao-regenerativa', name: 'Regenerativa' }]))[0]).toMatchObject({ custo: 1, dados: '1d12', cura: true })
    expect(acoesDoItem(com([{ catalogId: 'acessorio-reflexao', name: 'Reflexão' }]))[0].variavel).toBe(true)
  })

  it('itens amaldiçoados têm o próprio custo; item comum que cita PE não', () => {
    expect(usos(com([], { name: 'Talismã da Sorte', kind: 'amaldicoado', catalogId: 'talisma-da-sorte' }))).toEqual([['Talismã da Sorte', 3, '1d4']])
    expect(usos(com([], { kind: 'geral', description: 'Permite gastar 2 PE.' }))).toEqual([])
  })
})
