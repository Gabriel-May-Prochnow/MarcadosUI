import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { PODERES, RITUAIS, habilidadeDoCatalogo, ritualDoCatalogo } from './catalogo'
import { habilidadeSchema, ritualSchema } from './esquema'
import { contaDoGasto, custoDaHabilidade, custoDoParanormal, custoDoRitual, custoNoTexto, formasDoRitual, recursoDoGasto } from './gasto'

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
