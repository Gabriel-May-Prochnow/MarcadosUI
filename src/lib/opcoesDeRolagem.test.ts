import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { PODERES, habilidadeDoCatalogo } from './catalogo'
import { rolarAtaque } from './dados'
import { armaDoAtaque, comEfeitos, nomeDaHabilidade, somarDano } from './efeitoRolagem'
import { ataqueSchema, type Agente } from './esquema'
import { AUTOMATICAS, automaticasPorDecidir, efeitosNoAtaque, ligarAutomatica } from './habilidadesAutomaticas'
import { contaDoUso, nomesDoUso, ondeSeUsa, semUso } from './habilidadesClasse'
import { ACOES } from './acoesDeHabilidade'
import { TABELA } from './rolarDeNovo'
import { OPCOES, alternarOpcao, dadosDoFurtivo, opcoesDeRolagem } from './opcoesDeRolagem'

const poder = (id: string) => habilidadeDoCatalogo(PODERES.find((p) => p.id === id)!)
const agente = (nex: number, ids: string[], outros: Record<string, unknown> = {}) => criarAgente({ nex, abilities: ids.map(poder), ...outros })
const ataque = (a: object = {}) => ataqueSchema.parse({ name: 'Faca', damage: '1d4', critMargin: 19, damageType: 'Corte', damageAttr: 'FOR', ...a })
const fuzil = ataque({ name: 'Fuzil de caça', skill: 'pontaria', damage: '2d8', critMargin: 19, critMult: 3, damageType: 'Balístico', damageAttr: null })
const usar = (a: Agente, opcoes: string[], at = ataque()) => contaDoUso(a, at.skill, { ...semUso(), opcoes }, at)
const pronto = (a: Agente, at = ataque()) => {
  const e = efeitosNoAtaque(a, at).map((x) => x.efeito)
  return { ...comEfeitos(at, e), fixo: somarDano(e) }
}
const ids = (a: Agente, pericia: string, at: ReturnType<typeof ataque> | null = null) => opcoesDeRolagem(a, pericia, at).map((o) => o.id)

describe('nomes', () => {
  it('toda habilidade das tabelas existe no catálogo', () => {
    const nomes = new Set(PODERES.map((p) => nomeDaHabilidade({ title: p.nome })))
    expect([AUTOMATICAS, OPCOES, ACOES, TABELA].flatMap((t) => Object.keys(t)).filter((n) => !nomes.has(n))).toEqual([])
  })
  it('as de C.R.I.S. valem pelo nome, com o NEX na frente', () => {
    expect(ids(criarAgente({ nex: 10, abilities: [{ title: 'NEX 10% - ATAQUE FURTIVO' }] }), 'luta', ataque())).toEqual(['furtivo'])
  })
})

describe('Ataque Furtivo', () => {
  it('cresce com o NEX e custa 1 PE, só pago se acertar', () => {
    expect([10, 35, 40, 65, 95, 99].map(dadosDoFurtivo)).toEqual([1, 1, 2, 3, 3, 4])
    const c = usar(agente(40, ['infiltrador-ataque-furtivo']), ['furtivo'])
    expect(c).toMatchObject({ custo: 1, noMinimo: true, aoAcertar: { custo: 1, nome: 'Ataque Furtivo' }, textos: ['Ataque Furtivo: +2d6 de dano'] })
    expect(c.efeitos).toEqual([{ danoExtra: { dados: '2d6', multiplica: false } }])
  })
  it('é do mesmo tipo da arma e não multiplica no crítico', () => {
    const a = comEfeitos(ataque(), usar(agente(40, ['infiltrador-ataque-furtivo']), ['furtivo']).efeitos)
    expect(a.additionalDamage).toMatchObject([{ value: '2d6', damageType: 'Corte', multipliesOnCrit: false }])
  })
  it('Assassinar dobra os dados, sem cobrar de novo, e só vale junto do furtivo', () => {
    const a = agente(65, ['infiltrador-ataque-furtivo', 'infiltrador-assassinar'], { attributes: { AGI: 3 } })
    expect(usar(a, ['furtivo', 'assassinar'])).toMatchObject({ custo: 1, textos: ['Ataque Furtivo: +6d6 de dano', 'Assassinar: se causar dano, Fortitude DT 26 evita cair'] })
    expect(usar(a, ['assassinar']).textos).toEqual([])
    const o = opcoesDeRolagem(a, 'luta', ataque())
    expect(alternarOpcao(o, [], 'assassinar')).toEqual(['furtivo', 'assassinar'])
    expect(alternarOpcao(o, ['furtivo', 'assassinar'], 'furtivo')).toEqual([])
  })
  it('do Elusivo vira d8 e multiplica com Furtivo e Letal', () => {
    expect(usar(agente(65, ['hb-elusivo-ataque-furtivo', 'hb-elusivo-furtivo-e-letal']), ['furtivo']).efeitos).toEqual([{ danoExtra: { dados: '3d8', multiplica: true } }])
  })
})

describe('outros golpes', () => {
  it('Técnica Secreta: só com a arma favorita, 2 PE por efeito', () => {
    const a = agente(65, ['aniquilador-tecnica-secreta', 'aniquilador-tecnica-sublime'], { classChoices: { favoriteWeapon: 'faca' } })
    expect(ids(a, 'pontaria', fuzil)).toEqual([])
    const c = usar(a, ['destruidor', 'letal-2'])
    expect(c).toMatchObject({ custo: 6, noMinimo: false })
    expect(comEfeitos(ataque(), c.efeitos)).toMatchObject({ critMargin: 14, critMult: 3 })
    expect(usar(a, ['letal', 'letal-2']).custo).toBe(2)
  })
  it('Segurar o Gatilho encarece a cada tiro, e é um motivo por ataque', () => {
    const a = agente(60, ['combatente-segurar-o-gatilho', 'operacoes-especiais-ataque-extra'])
    expect(opcoesDeRolagem(a, 'pontaria', fuzil).map((o) => [o.id, o.custo])).toEqual([['ataque-extra', 2], ['gatilho-1', 2], ['gatilho-2', 4], ['gatilho-3', 6], ['gatilho-4', 8]])
    expect(usar(a, ['ataque-extra', 'gatilho-2'], fuzil).custo).toBe(2)
    expect(ids(a, 'luta', ataque())).toEqual(['ataque-extra'])
  })
  it('Combate Defensivo tira um dado e não custa', () => {
    expect(usar(agente(15, ['combatente-combate-defensivo']), ['defensivo'])).toMatchObject({ custo: 0, efeitos: [{ dados: -1 }] })
  })
  it('Sentido de Caça divide os bônus conforme o NEX', () => {
    const a = agente(65, ['hb-cacador-sentido-de-caca'])
    expect(opcoesDeRolagem(a, 'pontaria', fuzil).map((o) => `${o.rotulo}: ${o.custo}`)).toEqual(['+5 ataque: 2', '+5 dano: 2', '+10 ataque: 3', '+5 ataque e +5 dano: 3', '+10 dano: 3'])
  })
  it('sem o ataque em mãos, os que dependem da arma não aparecem', () => {
    expect(nomesDoUso(agente(10, ['infiltrador-ataque-furtivo']), 'luta', true)).toEqual([])
    expect(nomesDoUso(agente(10, ['infiltrador-ataque-furtivo']), 'luta', ataque())).toEqual(['Ataque Furtivo'])
  })
})

describe('perícias', () => {
  it('110% vale em Força e Agilidade, menos Luta e Pontaria', () => {
    const a = agente(5, ['110'])
    expect(contaDoUso(a, 'atletismo', { ...semUso(), opcoes: ['cento-e-dez'] })).toMatchObject({ custo: 2, efeitos: [{ teste: 5 }] })
    for (const p of ['luta', 'pontaria', 'medicina']) expect(ids(a, p), p).toEqual([])
  })
  it('trocam a perícia ou o atributo do teste', () => {
    expect(contaDoUso(agente(5, ['impostor']), 'diplomacia', { ...semUso(), opcoes: ['impostor'] })).toMatchObject({ custo: 2, pericia: 'enganacao' })
    expect(contaDoUso(agente(15, ['combatente-presteza-atletica']), 'investigacao', { ...semUso(), opcoes: ['presteza-AGI'] })).toMatchObject({ custo: 1, atributo: 'AGI' })
  })
  it('Afinidade só nos testes de resistência', () => {
    const a = criarAgente({ nex: 50, affinity: 'sangue' })
    expect(ids(a, 'vontade')).toEqual(['afinidade', 'afinidade-opressor'])
    expect(ids(a, 'crime')).toEqual([])
  })
  it('a aba Habilidades diz onde se usa, menos nas que têm um preparo pago antes', () => {
    expect(['infiltrador-ataque-furtivo', 'guerreiro-revidar', '110', 'impostor', 'infiltrador-assassinar', 'arma-de-sangue'].map((id) => ondeSeUsa(poder(id)))).toEqual(['Combate', 'Combate', 'Perícias', 'Perícias', null, null])
  })
})

describe('as que somam sozinhas', () => {
  it('as que já estavam na ficha esperam a pessoa; as do catálogo já entram', () => {
    const a = criarAgente({ nex: 10, abilities: [{ title: 'NEX 10% - Técnica Letal' }] })
    expect(automaticasPorDecidir(a)).toHaveLength(1)
    expect(pronto(a).critMargin).toBe(19)
    ligarAutomatica(a, a.abilities[0], true)
    expect(automaticasPorDecidir(a)).toHaveLength(0)
    expect(pronto(a).critMargin).toBe(17)
    expect(pronto(agente(10, ['guerreiro-tecnica-letal'])).critMargin).toBe(17)
  })
  it('cada uma só na arma certa', () => {
    const a = agente(40, ['guerreiro-tecnica-letal', 'combatente-golpe-pesado', 'mao-pesada', 'para-bellum', 'atirador-de-elite-mira-de-elite'], { attributes: { INT: 3 } })
    expect(pronto(a)).toMatchObject({ critMargin: 17, damage: '2d4', fixo: 2 })
    // Fuzil de caça usa balas longas.
    expect(pronto(a, fuzil)).toMatchObject({ critMargin: 19, damage: '2d8', fixo: 5 })
  })
  it('Máquina de Matar e Vínculo Paranormal só na favorita', () => {
    const a = agente(99, ['aniquilador-maquina-de-matar'])
    expect(pronto(a).damage).toBe('1d4')
    a.classChoices.favoriteWeapon = 'Faca'
    expect(pronto(a)).toMatchObject({ damage: '2d4', critMargin: 17 })
    const m = agente(10, ['hb-maestro-de-arma-vinculo-paranormal'], { classChoices: { favoriteWeapon: 'Faca' } })
    expect(pronto(m).damage).toBe('1d6')
    expect(pronto(m, ataque({ damage: '1d12' })).damage).toBe('1d12+2')
  })
  it('golpe sem arma usa o dado do NEX, se for maior', () => {
    const a = agente(35, ['combatente-artista-marcial'])
    expect(pronto(a, ataque({ name: 'Ataque desarmado', damage: '1d3' })).damage).toBe('1d8')
    expect(pronto(a, ataque({ name: 'Soco', damage: '2d6' })).damage).toBe('2d6')
    expect(pronto(a).damage).toBe('1d4')
  })
  it('reconhece a arma pelo inventário, pelo catálogo ou pela perícia', () => {
    const a = criarAgente({})
    expect(armaDoAtaque(a, ataque({ name: 'Arco', skill: 'pontaria' })).tipo).toBe('Disparo')
    expect(armaDoAtaque(a, ataque({ name: 'Trovão', skill: 'pontaria', damageType: 'Balístico' })).tipo).toBe('Arma de Fogo')
    expect(armaDoAtaque(a, ataque({ name: 'Raio', skill: 'pontaria', damageType: 'Energia' })).tipo).toBe('')
  })
  it('Atirar para Matar: crítico no máximo', () => {
    const base = { valorAtributoPericia: 1, bonusPericia: 0, ataqueBonus: 0, dano: '2d8', valorAtributoDano: 0, margemCritico: 19, multiplicadorCritico: 3, maximoNoCritico: true }
    expect(rolarAtaque(base, () => 0.96).dano.total).toBe(48)
    expect(rolarAtaque(base, () => 0).dano.total).toBe(2)
  })
  it('perícias, Defesa, bloqueio, carga, PE e DT', () => {
    const vazio = calcular(criarAgente({ nex: 40, attributes: { AGI: 2, FOR: 2, INT: 3, VIG: 2 } }))
    const c = calcular(agente(40, ['infiltrador-gatuno', 'combatente-reflexos-defensivos', 'precognicao', 'tropa-de-choque-casca-grossa', 'tecnico-inventario-otimizado', 'dedicacao', 'graduado-rituais-eficientes'], { attributes: { AGI: 2, FOR: 2, INT: 3, VIG: 2 } }))
    expect(c.pericias.crime).toMatchObject({ bonus: 5, origens: ['Gatuno +5'] })
    expect(c.pericias.reflexos.bonus).toBe(4)
    expect(c.defesa - vazio.defesa).toBe(4)
    expect(c.bloqueio).toBe(4 + 2)
    expect(c.cargaMax).toBe(25)
    expect(c.limitePe).toBe(9)
    expect(c.dtRituais - vazio.dtRituais).toBe(5)
    expect(c.pe.max - vazio.pe.max).toBe(4)
  })
  it('a arma favorita conta menos no limite de categorias', () => {
    const item = { name: 'Katana', category: 2, kind: 'arma', weapon: {} }
    const a = agente(40, ['aniquilador-a-favorita', 'aniquilador-tecnica-secreta'], { inventory: { items: [item] } })
    expect(calcular(a).itensPorCategoria).toEqual([0, 1, 0, 0])
    a.classChoices.favoriteWeapon = 'Katana'
    expect(calcular(a).itensPorCategoria).toEqual([0, 0, 0, 0])
  })
})
