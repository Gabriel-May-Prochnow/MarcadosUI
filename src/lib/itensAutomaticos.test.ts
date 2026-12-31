import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { MODIFICACOES } from './catalogo'
import { ITENS } from './catalogo/itens'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { condicoesDaFicha } from './condicoes'
import { rolarExpressao } from './dados'
import { efeitosDosItens, podeUsarSempre, vestimentasEmUso } from './itensAutomaticos'
import { curaDoRitual, dtDoItemNaMesa, usosDoItem } from './usosDeItem'
import { ITENS_DE_AREA, ITENS_NO_ALVO } from './itensNaMesa'
import { rituaisDaFicha } from './mesa/rituais'

const item = (catalogId: string, outros: object = {}) => ({ catalogId, name: catalogId, equipped: true, ...outros })
const com = (items: object[], outros: object = {}) => criarAgente({ nex: 50, attributes: { FOR: 1, AGI: 2, INT: 3, PRE: 1, VIG: 2 }, inventory: { items }, ...outros })
const mods = (...ids: string[]) => ({ mods: ids.map((catalogId) => ({ catalogId, name: catalogId, kind: 'maldicao' })) })

describe('itens em uso', () => {
  it('só somam em uso e vindos do catálogo', () => {
    const v = (x: object) => calcular(com([x])).pericias.vontade
    expect(v(item('amuleto-sagrado'))).toMatchObject({ bonus: 2, origens: ['amuleto-sagrado +2'] })
    expect(v(item('amuleto-sagrado', { equipped: false })).bonus).toBe(0)
    expect(v({ name: 'Amuleto sagrado', equipped: true }).bonus).toBe(0)
  })
  it('a perícia do utensílio é à escolha; aprimorado vira +5, função adicional dá outra', () => {
    const u = item('utensilio', { skillBonus: ['tecnologia', 'crime'] })
    const p = (x: object) => calcular(com([x])).pericias
    expect([p(u).tecnologia.bonus, p(u).crime.bonus]).toEqual([2, 0])
    const melhor = p({ ...u, ...mods('acessorio-aprimorado', 'acessorio-funcao-adicional') })
    expect([melhor.tecnologia.bonus, melhor.crime.bonus]).toEqual([5, 2])
    expect(podeUsarSempre(com([u]).inventory.items[0])).toBe(true)
  })
  it('dois itens na mesma perícia não acumulam', () => {
    const a = com([item('utensilio', { skillBonus: ['atletismo'] }), item('as05-tenis-lepidos')])
    expect(calcular(a).pericias.atletismo.bonus).toBe(12)
    expect(efeitosDosItens(a).filter((x) => x.numeros.pericias!.atletismo)).toHaveLength(1)
  })
  it('maldições: atributo, PV, PE, Defesa e DT', () => {
    const base = calcular(com([]))
    const c = (...ids: string[]) => calcular(com([item('vestimenta', mods(...ids))]))
    expect(c('acessorio-destreza').defesa).toBe(base.defesa + 1)
    // Vigor sobe os PV de cada nível; Presença não dá PE.
    expect(c('acessorio-disposicao').pv.max).toBe(base.pv.max + 10)
    expect(c('acessorio-carisma').pe.max).toBe(base.pe.max)
    expect(c('acessorio-pujanca').cargaMax).toBe(base.cargaMax + 5)
    expect([c('acessorio-vitalidade').pv.max, c('acessorio-esforco-adicional').pe.max]).toEqual([base.pv.max + 15, base.pe.max + 5])
    expect([c('acessorio-defesa').defesa, c('acessorio-potencia').dtRituais]).toEqual([base.defesa + 5, base.dtRituais + 1])
  })
  it('resistências: vale a maior', () => {
    const r = calcular(com([item('protecao-pesada', { kind: 'protecao', ...mods('protecao-blindada', 'protecao-repulsiva') }), item('casaco-de-lodo')])).resistencias
    expect(r).toEqual(expect.arrayContaining(['Balístico 5', 'Corte 5', 'Morte 10']))
  })
  it('conta as vestimentas', () => expect(vestimentasEmUso(com([item('vestimenta'), item('as05-joias-da-mente'), item('utensilio')]))).toBe(2))
  it('todo item citado existe no catálogo', () => {
    const ids = new Set(ITENS.map((i) => i.id))
    expect([...Object.keys(ITENS_DE_AREA), ...Object.keys(ITENS_NO_ALVO)].filter((i) => !ids.has(i))).toEqual([])
    expect(MODIFICACOES.some((m) => m.id === 'acessorio-protecao-elemental')).toBe(true)
  })
})

describe('usar itens', () => {
  const usos = (id: string, outros: object = {}, extra: object = {}) => {
    const a = com([{ catalogId: id, name: id, ...outros }], extra)
    return usosDoItem(a, a.inventory.items[0])
  }
  it('cicatrizante soma as habilidades de quem cura', () => {
    expect(usos('cicatrizante')[0].dados).toBe('2d8+2')
    expect(usos('cicatrizante', {}, { abilities: [{ title: 'Técnica Medicinal' }, { title: 'Doutor em Emergências' }] })[0].dados).toBe('2d8+2+3+1d8')
  })
  it('a DT do explosivo usa o limite de PE e o atributo; Perito soma Intelecto', () => {
    const a = com([])
    expect(dtDoItemNaMesa(a, 'granada-de-fragmentacao', { dt: 'AGI' })).toBe(22)
    expect(dtDoItemNaMesa(a, 'galao-vermelho', { dt: 25 })).toBe(25)
    a.abilities.push(...com([], { abilities: [{ title: 'Perito em Explosivos' }] }).abilities)
    expect(dtDoItemNaMesa(a, 'mina-antipessoal', { dt: 'INT' })).toBe(26)
    expect(rituaisDaFicha(a, 20).get('Dinamite')).toMatchObject({ dt: 25, area: { id: 'dinamite' } })
  })
  it('o teste fica mais difícil a cada uso no dia', () => {
    expect(usos('coracao-pulsante')[0].teste).toMatchObject({ dt: 15, acaba: true })
    expect(usos('coracao-pulsante', { usesToday: 2 })[0].teste!.dt).toBe(25)
  })
  it('o frasco enche vazio e só depois se bebe', () => {
    expect(usos('frasco-de-vitalidade').map((u) => u.id)).toEqual(['encher'])
    expect(usos('frasco-de-vitalidade', { charge: 12 })[0]).toMatchObject({ id: 'beber', dados: '12' })
  })
  it('todos os dados se leem e todo efeito de cena existe', () => {
    for (const i of ITENS)
      for (const u of usos(i.id, { charge: 3, ...mods('as06-potencializador-quimico', 'as06-esforco-espiral') })) {
        if (u.dados) expect(rolarExpressao(u.dados).total).toBeGreaterThan(0)
        if (u.cena) expect(EFEITOS_DE_CENA[u.cena]).toBeDefined()
      }
  })
  it('rituais de cura', () => expect([curaDoRitual('Cicatrização'), curaDoRitual('hemofagia'), curaDoRitual('Decadência')]).toEqual(['tudo', 'metade', null]))
})

describe('efeitos de cena', () => {
  it('rubra soma nas perícias físicas; a larva, no ataque', () => {
    const a = com([])
    a.scene.effects = ['item:rubra']
    const c = calcular(a)
    expect([c.pericias.luta.bonus, c.pericias.vontade.bonus]).toEqual([5, 0])
    expect(condicoesDaFicha(a.conditions)).toEqual([])
  })
})
