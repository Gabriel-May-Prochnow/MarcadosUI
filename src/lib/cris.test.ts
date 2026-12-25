import { describe, expect, it } from 'vitest'
import { converterFichaCris, htmlParaTexto, pareceFichaCris } from './cris'
import { calcular } from './calculos'
import { lerJson } from './importacao'

// Ficha sintética no formato do C.R.I.S. (mesmos nomes de campos das fichas reais).
const fichaCris = {
  id: 'AbCdEfGhIjKlMnOpQrSt',
  uid: 'dono123',
  campaignDocId: 'campanha1',
  name: 'Agente Teste',
  player: 'Fulano',
  backgroundName: 'Militar',
  className: 'Combatente Aniquilador',
  statsClass: 'Combatente',
  nex: '65%',
  peTurn: '13',
  attributes: { dex: 0, pre: 4, con: 3, int: 2, str: 4 },
  currentPv: 59, maxPv: 140,
  currentSan: 23, maxSan: 44,
  currentPe: 60, maxPe: 79,
  currentPd: 94, maxPd: 94,
  movement: 9,
  block: 30, evade: 10, bonusDefense: 0, protectionDefense: 2,
  currentProtection: 'Braçadeiras', resistances: 'Mental=10;', proficiencies: 'Armas simples',
  ritualsDc: 27, maxLoad: 20, currentLoad: 17,
  deathMode: true, deathMarks: [true, false, false], madnessMode: false, madnessMarks: [false, false, false],
  isPdOn: false, isNexLevelOn: false, nexString: '0%', isSobrevivendoAoHorror: false,
  private: true, canDMEdit: true, canAnyoneEdit: false,
  patent: 'Oficial de operações', creditsLimit: 'Médio', prestigePoints: 0,
  itemsLimit: { I: 3, II: 3, III: 2, IV: 1 },
  timestamp: { __timestamp: '2025-05-15T18:59:33.095Z' },
  skills: [
    { name: 'Fortitude', attribute: 'VIG', trainingDegree: '10', otherBonus: 10, bonus: 20 },
    { name: 'Pontaria', attribute: 'FOR', trainingDegree: '10', otherBonus: 0, bonus: 10 },
    { name: 'Vontade', attribute: 'PRE', trainingDegree: '5', otherBonus: 10, bonus: 15 },
  ],
  attacks: [
    {
      id: 'a1', name: 'Pistola', skillUsed: 'Pontaria', damage: '3d8', extraDamage: '0', attackBonus: 0,
      damageAttribute: 'Força', damageType: 'Balístico', criticalRange: 15, criticalMult: 3, range: 'Médio',
      aditionalDamage: [{ id: 'x', value: '4d6', damageType: 'Conhecimento' }],
    },
    { id: 'a2', name: 'Soco', skillUsed: 'Luta', damage: '1d4', extraDamage: '0', damageAttribute: 'Nenhum', criticalRange: 20, criticalMult: 1, range: '-' },
  ],
  powers: [
    { id: 'p1', name: 'Sangue de Ferro', element: 'Sangue', hasAutomation: true, automationId: 'sangue-de-ferro', isAutomationOn: true, description: '<p>Recebe <strong>+2 PV</strong> por NEX.</p><p><br></p><ul><li>Item um</li></ul>', pictureURL: 'data:image/webp;base64,AAAA' },
    { id: 'p2', name: 'Estranho', hasAutomation: true, automationId: 'desconhecida', description: 'texto simples' },
  ],
  rituals: [
    { id: 'r1', name: 'Hemofagia', element: 'Sangue', circle: '2', execution: 'padrão', range: 'toque', target: '1 ser', duration: 'instantânea', save: 'Fortitude reduz à metade', normalDice: '6d6', verdadeiroDice: '4d6', description: '<p><strong>Discente (+3 PE):</strong> algo.</p><p><strong>Verdadeiro (+7 PE):</strong> outro.</p>' },
  ],
  inventory: [
    { id: 'i1', name: 'Algemas', itemType: 'misc', category: '0', slots: 1, tag: 'Itens Operacionais', description: '<p>Algemas.</p>', equipped: false },
    {
      id: 'i2', name: 'Florete', itemType: 'weapon', type: 'Corpo a Corpo', handling: 'Uma Mão', proficiencie: 'Armas Táticas',
      damage: '1d6', secondaryDamage: '10', criticalRange: 16, criticalMult: 2, damageType: 'Corte', range: '-', category: 'II', slots: '1',
      mods: [{ id: 'm1', name: 'Certeira', modType: 'mod', description: '<p>+2 no ataque.</p>' }, { id: 'm2', name: 'Ritualística', modType: 'curse', element: 'Conhecimento', description: '' }],
    },
    { id: 'i3', name: 'Balas', itemType: 'ammunition', category: 'I', slots: '1' },
  ],
  description: { goal: '', physical: 'Alto', personal: '', history: '', anotation: 'Linha 1\nLinha 2' },
  resistencias: {}, imunidades: [], vulnerabilidades: [],
}

describe('detecção', () => {
  it('reconhece ficha do C.R.I.S. e não confunde com o formato próprio', () => {
    expect(pareceFichaCris(fichaCris)).toBe(true)
    expect(pareceFichaCris({ attributes: { AGI: 1 }, skills: {} })).toBe(false)
  })
})

describe('HTML para texto', () => {
  it('converte parágrafos, negrito e listas', () => {
    expect(htmlParaTexto('<p>Recebe <strong>+2 PV</strong> por NEX.</p><p><br></p><ul><li>Item</li></ul>')).toBe(
      'Recebe **+2 PV** por NEX.\n\n• Item',
    )
    expect(htmlParaTexto('<p>a&nbsp;&amp;&nbsp;b</p>')).toBe('a & b')
  })
})

describe('conversão', () => {
  const { agente: a, avisos } = converterFichaCris(fichaCris)
  const c = calcular(a)

  it('identificação e atributos', () => {
    expect(a.id).toBe('AbCdEfGhIjKlMnOpQrSt')
    expect(a.info).toMatchObject({ name: 'Agente Teste', player: 'Fulano', origin: 'Militar', class: 'Combatente Aniquilador', classCalc: 'Combatente' })
    expect(a.attributes).toEqual({ AGI: 0, FOR: 4, INT: 2, PRE: 4, VIG: 3 })
    expect(a.nex).toBe(65)
    expect(a.createdAt).toBe('2025-05-15T18:59:33.095Z')
    expect(a.source).toMatchObject({ system: 'cris', id: 'AbCdEfGhIjKlMnOpQrSt', campaignId: 'campanha1' })
  })

  it('mantém exatamente os números salvos no C.R.I.S.', () => {
    expect(c.pv.max).toBe(140)
    expect(c.san.max).toBe(44)
    expect(c.pe.max).toBe(79)
    expect(c.limitePe).toBe(13)
    expect(c.dtRituais).toBe(27)
    expect(c.bloqueio).toBe(30)
    expect(c.esquiva).toBe(10)
    expect(c.cargaMax).toBe(20)
    expect(c.defesa).toBe(10 + 0 + 2)
    expect(a.resources.pv.current).toBe(59)
  })

  it('perícias com atributo trocado e treino', () => {
    expect(a.skills.pontaria).toEqual({ attr: 'FOR', training: 10, other: 0 })
    expect(c.pericias.vontade.bonus).toBe(15)
    expect(a.skills.acrobacia.training).toBe(0)
  })

  it('ataques com dano adicional e atributo "Nenhum"', () => {
    expect(a.attacks[0]).toMatchObject({ skill: 'pontaria', damageAttr: 'FOR', critMargin: 15, critMult: 3, extraDamage: '' })
    expect(a.attacks[0].additionalDamage[0]).toMatchObject({ value: '4d6', damageType: 'Conhecimento' })
    expect(a.attacks[1].damageAttr).toBeNull()
  })

  it('habilidades com texto, imagem e automação conhecida', () => {
    expect(a.abilities[0].description).toContain('**+2 PV**')
    expect(a.abilities[0].image).toBe('data:image/webp;base64,AAAA')
    expect(a.abilities[0].automation).toEqual([{ target: 'pv.max', perNex: 2, flat: 0 }])
    expect(avisos.some((m) => m.includes('desconhecida'))).toBe(true)
  })

  it('rituais com custo das formas lido do texto', () => {
    expect(a.rituals.list[0]).toMatchObject({ circle: 2, execution: 'Padrão', range: 'Toque', resistance: 'Fortitude reduz à metade' })
    expect(a.rituals.list[0].forms).toEqual({ normal: '6d6', discente: '', verdadeiro: '4d6' })
    expect(a.rituals.list[0].extraCost).toEqual({ discente: 3, verdadeiro: 7 })
  })

  it('inventário com armas, modificações e categorias', () => {
    const [algemas, florete, balas] = a.inventory.items
    expect(algemas).toMatchObject({ kind: 'geral', category: 0, group: 'Itens Operacionais', description: 'Algemas.' })
    expect(florete).toMatchObject({ kind: 'arma', category: 2, spaces: 1 })
    expect(florete.weapon).toMatchObject({ proficiency: 'Táticas', skill: 'luta', damageAttr: 'FOR', critMargin: 16 })
    expect(florete.mods.map((m) => m.kind)).toEqual(['modificacao', 'maldicao'])
    expect(balas.kind).toBe('municao')
    expect(a.inventory).toMatchObject({ rank: 'Oficial de operações', creditLimit: 'Médio' })
  })

  it('condições, compartilhamento e descrição', () => {
    expect(a.conditions).toEqual({ dying: true, deathMarks: [true, false, false], maddening: false, madnessMarks: [false, false, false], active: [] })
    expect(a.sharing).toEqual({ private: true, gmCanEdit: true, anyoneCanEdit: false })
    expect(a.description).toMatchObject({ appearance: 'Alto', notes: 'Linha 1\nLinha 2' })
  })

  it('entra pelo importador de JSON comum', () => {
    const r = lerJson(JSON.stringify(fichaCris), 'cris.json')
    expect(r.erros).toEqual([])
    expect(r.agentes[0].info.name).toBe('Agente Teste')
    expect(r.avisos[0].mensagens[0]).toContain('C.R.I.S.')
  })
})

// Fichas reais baixadas (backup-cris/raw/*.json), se existirem nesta máquina.
const reais = import.meta.glob('../../backup-cris/raw/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

describe.runIf(Object.keys(reais).length > 0)('fichas reais do backup', () => {
  for (const [caminho, conteudo] of Object.entries(reais)) {
    it(`converte ${caminho.split('/').pop()} sem erros e com os mesmos números`, () => {
      const bruto = JSON.parse(conteudo)
      const r = lerJson(conteudo, caminho)
      expect(r.erros).toEqual([])
      const c = calcular(r.agentes[0])
      expect(c.pv.max).toBe(bruto.maxPv)
      expect(c.san.max).toBe(bruto.maxSan)
      expect(c.pe.max).toBe(bruto.maxPe)
      expect(r.agentes[0].attacks).toHaveLength(bruto.attacks.length)
      expect(r.agentes[0].abilities).toHaveLength(bruto.powers.length)
      expect(r.agentes[0].rituals.list).toHaveLength(bruto.rituals.length)
      expect(r.agentes[0].inventory.items).toHaveLength(bruto.inventory.length)
    })
  }
})
