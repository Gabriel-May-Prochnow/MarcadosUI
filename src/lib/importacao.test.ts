import { describe, expect, it } from 'vitest'
import { agenteSchema } from './esquema'
import { copiarAgente, gerarJsonExportacao, lerJson, nomeArquivoExportacao } from './importacao'
import { CHAVES_PERICIAS } from './regras'
import exemplo from '../../exemplos/agente-exemplo.json?raw'

describe('importação de JSON', () => {
  it('importa um agente avulso e preenche padrões', () => {
    const r = lerJson(JSON.stringify({ info: { name: 'Dante' }, attributes: { AGI: 3 } }))
    expect(r.erros).toEqual([])
    expect(r.agentes).toHaveLength(1)
    const a = r.agentes[0]
    expect(a.info.name).toBe('Dante')
    expect(a.attributes).toEqual({ AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 })
    expect(Object.keys(a.skills).sort()).toEqual([...CHAVES_PERICIAS].sort())
    expect(a.skills.luta.attr).toBe('FOR')
    expect(a.id).toBeTruthy()
  })

  it('importa uma lista de agentes', () => {
    const r = lerJson(JSON.stringify([{ info: { name: 'A' } }, { info: { name: 'B' } }]))
    expect(r.agentes.map((a) => a.info.name)).toEqual(['A', 'B'])
  })

  it('reimporta o próprio arquivo exportado sem perdas', () => {
    const original = agenteSchema.parse({
      info: { name: 'Kian', classCalc: 'Especialista' },
      nex: 35,
      attacks: [{ name: 'Faca', damage: '1d4' }],
      inventory: { items: [{ name: 'Faca', category: 1 }] },
    })
    const r = lerJson(gerarJsonExportacao([original]))
    expect(r.erros).toEqual([])
    expect(r.agentes[0]).toEqual(original)
  })

  it('remove campos desconhecidos (ex.: máximos derivados)', () => {
    const r = lerJson(JSON.stringify({ resources: { pv: { current: 10, max: 99 } }, extra: true }))
    expect(r.agentes[0].resources.pv).toEqual({ current: 10, maxOverride: null })
    expect('extra' in r.agentes[0]).toBe(false)
  })

  it('aponta erros de tipo em linguagem legível', () => {
    const r = lerJson(JSON.stringify({ info: { name: 'Erro' }, attributes: { AGI: 'três' }, nex: 33 }))
    expect(r.agentes).toHaveLength(0)
    expect(r.erros).toHaveLength(1)
    expect(r.erros[0].mensagem).toContain('"Erro"')
    expect(r.erros[0].detalhes.some((d) => d.startsWith('Atributos › AGI'))).toBe(true)
    expect(r.erros[0].detalhes.some((d) => d.startsWith('NEX'))).toBe(true)
  })

  it('separa agentes válidos de inválidos na mesma lista', () => {
    const r = lerJson(JSON.stringify([{ info: { name: 'Ok' } }, { nex: 'x' }, 42]))
    expect(r.agentes).toHaveLength(1)
    expect(r.erros).toHaveLength(2)
  })

  it('recusa JSON malformado', () => {
    const r = lerJson('{ isso não é json')
    expect(r.agentes).toHaveLength(0)
    expect(r.erros[0].mensagem).toBe('O arquivo não é um JSON válido.')
  })
})

describe('arquivo de exemplo', () => {
  it('exemplos/agente-exemplo.json importa sem erros', () => {
    const r = lerJson(exemplo, 'agente-exemplo.json')
    expect(r.erros).toEqual([])
    expect(r.agentes[0].info.name).toBe('Iara Vasconcelos')
    expect(r.agentes[0].inventory.items[0].weapon?.critMargin).toBe(17)
    expect(r.agentes[0].inventory.items[0].mods[0]).toMatchObject({ catalogId: 'arma-mira-laser', description: '' })
  })
})

describe('cópia e exportação', () => {
  it('copia com novo id e sufixo no nome', () => {
    const a = agenteSchema.parse({ info: { name: 'Liz' } })
    const c = copiarAgente(a)
    expect(c.id).not.toBe(a.id)
    expect(c.info.name).toBe('Liz (cópia)')
    expect(a.info.name).toBe('Liz')
  })

  it('gera nome de arquivo sem acentos', () => {
    const a = agenteSchema.parse({ info: { name: 'João Ávila' } })
    expect(nomeArquivoExportacao([a])).toMatch(/^joao-avila-\d{4}-\d{2}-\d{2}\.json$/)
  })
})
