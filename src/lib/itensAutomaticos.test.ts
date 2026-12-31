import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { MODIFICACOES } from './catalogo'
import { ITENS } from './catalogo/itens'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { condicoesDaFicha } from './condicoes'
import { rolarExpressao } from './dados'
import { doItemNoAtaque, efeitosDosItens, podeUsarSempre, vestimentasEmUso } from './itensAutomaticos'
import { alternarOpcaoDoRitual, contaDoRitual, NA_ANTENA, opcoesDoRitual, SOFISTICADO } from './conjurar'
import { opcoesDeRolagem } from './opcoesDeRolagem'
import { curaDoRitual, dtDoItemNaMesa, segundosDoItem, usosDoItem } from './usosDeItem'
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

describe('itens dos Arquivos Secretos', () => {
  const usos = (id: string, outros: object = {}, extra: object = {}, mais: object[] = []) => {
    const a = com([{ catalogId: id, name: id, ...outros }, ...mais], extra)
    return usosDoItem(a, a.inventory.items[0])
  }
  const mod = (id: string) => ({ mods: [{ catalogId: id, name: id }] })

  it('Armadura de Guevara: resistências, e +1 na Defesa por semana até 10', () => {
    const base = calcular(com([])).defesa
    const d = (charge: number) => calcular(com([item('as03-armadura-de-guevara', { kind: 'protecao', charge })]))
    expect([d(0).defesa, d(3).defesa, d(40).defesa].map((x) => x - base)).toEqual([0, 3, 10])
    expect(d(0).resistencias).toEqual(expect.arrayContaining(['Balístico 5', 'Sangue 10']))
    expect(usos('as03-armadura-de-guevara', { charge: 10 }).map((u) => u.id)).toEqual(['zerar', 'tocar', 'vestir'])
  })
  it('Camiseta Psikolera soma nos ataques só enquanto machucado', () => {
    const a = com([item('as03-camiseta-psikolera')])
    const { max } = calcular(a).pv
    a.resources.pv.current = max
    expect(doItemNoAtaque(a)).toEqual([])
    a.resources.pv.current = Math.floor(max / 2)
    expect(doItemNoAtaque(a)[0].efeito.danoExtra).toEqual({ dados: '2d8', tipo: 'Sangue' })
  })
  it('Cajado: só ocultista, só rituais de Sangue, e com ele em uso', () => {
    const r = { name: 'Descarnar', element: 'Sangue', circle: 2, forms: { normal: '6d8' } }
    const a = com([item('as07-cajado-da-cruz-de-sangue', { weapon: {} })], { info: { class: 'Ocultista' }, rituals: { list: [r, { ...r, name: 'Outro', element: 'Morte' }] } })
    const conta = (i: number) => contaDoRitual(a, a.rituals.list[i], 'normal')
    expect([conta(0).custo, conta(0).dt, conta(0).maisDados]).toEqual([2, 1, 1])
    expect([conta(1).custo, conta(1).dt, conta(1).maisDados]).toEqual([3, 0, 0])
    a.info.class = 'Combatente'
    expect(conta(0).custo).toBe(3)
  })
  it('A Antena: +3 na DT em uso, e guarda um ritual por vez', () => {
    const a = com([item('as02-a-antena', { weapon: {} })])
    expect(calcular(a).dtRituais).toBe(calcular(com([])).dtRituais + 3)
    expect(opcoesDoRitual(a).map((o) => o.id)).toEqual(['antena'])
    a.rituals.prepared.push({ id: 'x', name: 'Outro', element: '', dice: '', dt: 0, cost: 0, note: NA_ANTENA, inWeapon: true })
    expect(opcoesDoRitual(a)).toEqual([])
  })
  it('Catalisador Sofisticado: três dados por cena, um por ritual', () => {
    const a = com([item('as02-catalisador-sofisticado-e-horrorizado')])
    expect(alternarOpcaoDoRitual(['sofisticado-dados'], 'sofisticado-dt', a)).toEqual(['sofisticado-dt'])
    a.scene.effects = [SOFISTICADO, SOFISTICADO]
    expect(opcoesDoRitual(a)).toHaveLength(2)
    a.scene.effects.push(SOFISTICADO)
    expect(opcoesDoRitual(a)).toEqual([])
  })
  it('lançador: um botão por granada, que gasta só ela', () => {
    const granada = { id: 'g', catalogId: 'granada-incendiaria', name: 'Granada incendiária' }
    const [u, ...resto] = usos('as04-lancador-de-granadas', {}, {}, [granada, { id: 'm', catalogId: 'mina-antipessoal', name: 'Mina' }])
    expect(resto).toEqual([])
    expect(u).toMatchObject({ rotulo: 'Disparar granada incendiária', dados: '6d6', gasta: false, junto: 'g', naMesa: { nome: 'Granada incendiária' } })
  })
  it('granada dupla e remédio com emulsificante: o segundo efeito vem depois, sem gastar de novo', () => {
    const dupla = usos('granada-de-fragmentacao', { ...mod('as04-dupla'), second: 'granada-de-fumaca' })[0]
    expect([dupla.gasta, dupla.segue?.naMesa?.nome, dupla.segue?.gasta, dupla.segue?.solto]).toEqual([true, 'Granada de fumaça', false, true])
    expect(usos('granada-de-fragmentacao', mod('as04-dupla'))[0].segue).toBeUndefined()
    // O igual, o amaldiçoado e o que não é do tipo não servem.
    const ids = (id: string, m: string, category = 0) => segundosDoItem(com([{ catalogId: id, name: id, category, ...mod(m) }]).inventory.items[0]).map((s) => s.id)
    expect(ids('granada-de-fumaca', 'as04-dupla')).not.toContain('granada-de-fumaca')
    expect(ids('granada-de-fumaca', 'as04-dupla')).not.toContain('as04-granada-ctrl-c-ctrl-v')
    expect(ids('antidoto', 'as06-emulsificante-quimico', 1)).toContain('cicatrizante')
    expect(usos('antidoto', { ...mod('as06-emulsificante-quimico'), category: 1, second: 'cicatrizante' })[0].segue?.dados).toBe('2d8+2')
  })
  it('Bloody Mary tira uma condição da mente, à escolha', () => {
    const a = usos('as03-bloody-mary-batizada', {}, { conditions: { active: ['abalado', 'caido', 'frustrado'] } })
    expect(a.map((u) => u.tira)).toEqual([['abalado'], ['frustrado']])
    expect(a[0]).toMatchObject({ dados: '2d4', da: 'mental', gasta: true })
  })
  it('uma vez por dia: Paçoca e Crânio Dominador', () => {
    expect(usos('as03-pacoca')[0]).toMatchObject({ dados: '1d8+1', da: 'pv', tambem: ['pe', 'san'] })
    expect([usos('as03-pacoca', { usesToday: 1 }), usos('as03-cranio-dominador', { usesToday: 1 })]).toEqual([[], []])
  })
  it('Aceleração Espiral junta PE e teste, no remédio', () => {
    expect(usos('cicatrizante', mod('as06-aceleracao-espiral')).at(-1)).toMatchObject({ custo: 3, teste: { pericia: 'fortitude', dt: 20 } })
  })
  it('na rolagem: mirar, meio dano e contra-ataque só com a própria arma', () => {
    const a = com([{ id: 'r', catalogId: 'as09-rifle-de-atirador-designado', name: 'DMR', weapon: {} }, { id: 's', catalogId: 'as09-espingarda-serrada', name: 'Serrada', weapon: {} }], {
      skills: { pontaria: { training: 10 } },
      attacks: [{ name: 'DMR', itemId: 'r', skill: 'pontaria', damage: '2d10' }, { name: 'Serrada', itemId: 's', skill: 'pontaria', damage: '3d6' }],
    })
    const ids = (i: number) => opcoesDeRolagem(a, 'pontaria', a.attacks[i]).map((o) => o.id)
    expect(ids(0)).toEqual(['mira-r', 'dmr-longe'])
    expect(ids(1)).toEqual(['serrada-longe'])
  })
})
