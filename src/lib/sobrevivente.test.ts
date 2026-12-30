import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { arrumar, montarAgente, novasEscolhas, pendencias, pontosRestantes } from './criacao'
import type { Agente } from './esquema'
import { opcoesValidas } from './opcoesDeRolagem'
import { rotuloDoNex } from './sobrevivente'
import { TRILHAS_SOBREVIVENTE, faltaNoEstagio, periciasDaNovaClasse, poderDoEstagio, subirEstagio, virarClasse } from './sobreviventeSubir'

const numeros = (a: Agente) => {
  const c = calcular(a)
  return [c.pv.max, c.pe.max, c.san.max, c.pd.max, c.limitePe]
}
const nada = { trilha: '', atributo: '' as const, pericias: [] }
const novo = () => montarAgente({ ...novasEscolhas(), classe: 'Sobrevivente', base: { AGI: 2, FOR: 1, INT: 1, PRE: 2, VIG: 2 }, nex: 40 })

describe('sobrevivente', () => {
  it('criação: NEX 0%, um ponto a menos, sem patente, com Empenho', () => {
    const e = arrumar({ ...novasEscolhas(), classe: 'Sobrevivente', nex: 40 })
    expect([e.nex, e.patente, pontosRestantes(e)]).toEqual([5, 'Mundano', 3])
    expect(arrumar({ ...e, classe: 'Combatente' }).patente).toBe('Recruta')
    expect(pendencias({ ...e, nome: 'Ana', base: { AGI: 2, FOR: 1, INT: 1, PRE: 2, VIG: 2 } }).map((p) => p.passo)).toEqual(['origem', 'pericias'])
    const a = novo()
    expect(numeros(a)).toEqual([10, 4, 8, 6, 1])
    expect(a.abilities.map((h) => h.title)).toEqual(['Empenho'])
    expect(rotuloDoNex(a)).toBe('Estágio 1')
    expect(opcoesValidas(a, 'crime', null, ['empenho'])[0]).toMatchObject({ custo: 1, efeito: { teste: 2 } })
  })

  it('cinco estágios como Durão', () => {
    let a = novo()
    expect(faltaNoEstagio(a, nada)).toEqual(['Escolher a trilha'])
    a = subirEstagio(a, { ...nada, trilha: 'Durão' })
    expect(numeros(a)).toEqual([10 + 2 + 4, 5, 10, 8, 1])
    expect(a.resources.pv.current).toBe(16)
    a = subirEstagio(a, { ...nada, trilha: 'Durão', atributo: 'VIG' })
    expect(numeros(a)[0]).toBe(8 + 3 + 4 + 6)
    a = subirEstagio(a, { ...nada, trilha: 'Durão' })
    a = subirEstagio(a, { ...nada, trilha: 'Durão' })
    expect(a.abilities.map((h) => h.title)).toEqual(['Empenho', 'Durão', 'Pancada Forte', 'Cicatrizado'])
    expect(rotuloDoNex(a)).toBe('Estágio 5')
    expect(subirEstagio(a, nada)).toBe(a)
  })

  it('Esperto e Intelecto dão perícia; atributo não passa de 3', () => {
    let a = subirEstagio(novo(), { trilha: 'Esperto', atributo: '', pericias: ['crime', 'artes'] })
    expect([a.skills.crime.training, a.skills.artes.training]).toEqual([5, 0])
    a = subirEstagio(a, { trilha: 'Esperto', atributo: 'INT', pericias: ['artes'] })
    expect([a.attributes.INT, a.skills.artes.training]).toEqual([2, 5])
    const forte = { ...novo(), attributes: { AGI: 3, FOR: 1, INT: 1, PRE: 1, VIG: 1 } }
    forte.info.stage = 2
    expect(subirEstagio(forte, { ...nada, atributo: 'AGI' }).attributes.AGI).toBe(3)
  })

  it('toda trilha tem as duas habilidades no catálogo', () => {
    for (const t of TRILHAS_SOBREVIVENTE)
      for (const stage of [1, 3]) expect(poderDoEstagio(criarAgente({ info: { classCalc: 'Sobrevivente', stage } }), t), `${t} ${stage}`).toBeTruthy()
  })

  it('virar outra classe soma o que o livro diz', () => {
    const [pv, pe, san] = numeros(novo())
    const vira = (c: 'Combatente' | 'Especialista' | 'Ocultista') => numeros(virarClasse(novo(), c, [])).slice(0, 3)
    expect(vira('Combatente')).toEqual([pv + 8, pe, san])
    expect(vira('Especialista')).toEqual([pv + 4, pe + 1, san + 4])
    expect(vira('Ocultista')).toEqual([pv, pe + 2, san + 8])
    expect([periciasDaNovaClasse('Combatente').livres, periciasDaNovaClasse('Especialista').livres, periciasDaNovaClasse('Ocultista').livres]).toEqual([0, 6, 2])
    const c = virarClasse(novo(), 'Combatente', ['luta', 'reflexos'])
    expect([c.info.class, c.info.stage, c.skills.luta.training, c.inventory.rank, rotuloDoNex(c)]).toEqual(['Combatente', 1, 5, 'Recruta', 'NEX 5%'])
    expect(c.abilities.map((h) => h.title)).toEqual(['Empenho', 'Ataque Especial'])
    // Daí em diante, sobe como a classe.
    expect(numeros({ ...c, nex: 10 })[0]).toBe(pv + 8 + 4 + 2)
  })

  it('fichas de antes não mudam', () => {
    expect(numeros(criarAgente({ info: { classCalc: 'Combatente' }, nex: 10 }))).toEqual([20 + 1 + 5, 2 + 1 + 3, 15, 6 + 1 + 4, 2])
  })
})
