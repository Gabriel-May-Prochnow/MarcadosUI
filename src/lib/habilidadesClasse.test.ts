import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { PODERES, habilidadeDoCatalogo } from './catalogo'
import { ataqueEspecial, contaDoUso, limiteDoEstudo, moverBonus, nomesDoUso, ondeSeUsa, opcoesDeTeste, periciasDoPerito, semUso, temPerito, usoInicial } from './habilidadesClasse'

const agente = (classe: string, nex: number, outros: Record<string, unknown> = {}) => criarAgente({ info: { class: classe }, nex, ...outros })
const uso = (u: object) => ({ ...semUso(), ...u })
const poder = (id: string) => habilidadeDoCatalogo(PODERES.find((p) => p.id === id)!)
const niveis = (l: { rotulo: string; custo: number }[]) => l.map((n) => `${n.rotulo} ${n.custo}`)

describe('Ataque Especial', () => {
  it('melhora nos NEX da tabela', () => {
    expect([5, 20, 25, 50, 55, 80, 85, 99].map((nex) => ataqueEspecial(agente('Combatente', nex), 'luta')!.maximo)).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })
  it('divide os bônus entre ataque e dano, com um PE a mais por bônus', () => {
    const a = agente('Combatente', 55)
    expect(contaDoUso(a, 'luta', uso({ ataque: 1, dano: 2 }), true)).toMatchObject({ custo: 4, bonusTeste: 5, bonusDano: 10, noMinimo: false, textos: ['Ataque Especial: +5 no ataque e +10 no dano'] })
    expect(contaDoUso(a, 'pontaria', uso({ dano: 1 }), true)).toMatchObject({ custo: 2, bonusTeste: 0, bonusDano: 5, noMinimo: true })
  })
  it('nunca passa do que o NEX dá, e não entra em teste de perícia', () => {
    expect(contaDoUso(agente('Combatente', 25), 'luta', uso({ ataque: 4, dano: 4 }), true)).toMatchObject({ custo: 3, bonusTeste: 10, bonusDano: 0 })
    expect(contaDoUso(agente('Combatente', 99), 'luta', uso({ ataque: 4 })).textos).toEqual([])
  })
  it('do Arcano vai inteiro para um lado só', () => {
    const a = agente('Arcano', 55)
    const e = ataqueEspecial(a, 'luta')!
    expect(contaDoUso(a, 'luta', uso({ ataque: 1, dano: 2 }), true)).toMatchObject({ custo: 2, bonusTeste: 5, bonusDano: 0 })
    expect(contaDoUso(a, 'luta', uso({ dano: 3 }), true)).toMatchObject({ custo: 4, bonusDano: 15 })
    expect(moverBonus(e, { ataque: 0, dano: 2 }, 'ataque', 1)).toEqual({ ataque: 1, dano: 0 })
    expect(moverBonus(e, { ataque: 0, dano: 2 }, 'dano', -1)).toEqual({ ataque: 0, dano: 1 })
  })
  it('sem espaço, o bônus vem do outro lado', () => {
    const e = ataqueEspecial(agente('Combatente', 25), 'luta')!
    expect(moverBonus(e, { ataque: 0, dano: 1 }, 'ataque', 1)).toEqual({ ataque: 1, dano: 1 })
    expect(moverBonus(e, { ataque: 0, dano: 2 }, 'ataque', 1)).toEqual({ ataque: 1, dano: 1 })
    expect(moverBonus(e, { ataque: 1, dano: 0 }, 'ataque', -1)).toEqual({ ataque: 0, dano: 0 })
  })
  it('dobra com Potência Máxima, só corpo a corpo', () => {
    const a = agente('Combatente', 99, { abilities: [poder('guerreiro-potencia-maxima')] })
    expect(contaDoUso(a, 'luta', uso({ ataque: 1, dano: 3 }), true)).toMatchObject({ custo: 5, bonusTeste: 10, bonusDano: 30 })
    expect(contaDoUso(a, 'pontaria', uso({ ataque: 1, dano: 3 }), true)).toMatchObject({ custo: 5, bonusTeste: 5, bonusDano: 15 })
  })
})

describe('de quem é a habilidade', () => {
  it('vale pela lista, também com o nome do C.R.I.S., ou pela classe', () => {
    for (const title of ['NEX 5% - ATAQUE ESPECIAL', 'Ataque Especial (2 PE, +5)']) expect(ataqueEspecial(agente('Mundano', 5, { abilities: [{ title }] }), 'luta')).not.toBeNull()
    expect(ataqueEspecial(agente('', 5), 'luta')).toBeNull()
    expect(ataqueEspecial(agente('Ocultista', 5), 'luta')).toBeNull()
    expect(temPerito(criarAgente({ info: { classCalc: 'Especialista' } }))).toBe(true)
    expect(temPerito(agente('Mundano', 5, { abilities: [{ title: 'Perito em Explosivos' }] }))).toBe(false)
  })
  it('o custo escrito na ficha vale', () => {
    const a = agente('Combatente', 25, { abilities: [{ title: 'Ataque Especial', cost: 1 }] })
    expect(contaDoUso(a, 'luta', uso({ ataque: 2 }), true)).toMatchObject({ custo: 2, noMinimo: false })
  })
  it('as do catálogo dizem onde se usam', () => {
    expect(['combatente-ataque-especial', 'hb-arcano-ataque-especial'].map((id) => ondeSeUsa(poder(id)))).toEqual(['Combate', 'Combate'])
    for (const id of ['especialista-perito', 'especialista-ecletico', 'especialista-engenhosidade', 'especialista-conhecimento-aplicado', 'hb-holista-estudo-individual', 'hb-holista-estudo-ampliado', 'hb-holista-conhecimento-aplicado']) expect(ondeSeUsa(poder(id)), id).toBe('Perícias')
    expect(ondeSeUsa(poder('especialista-perito-em-explosivos'))).toBeNull()
  })
})

describe('Perito e Eclético', () => {
  const skills = { investigacao: { training: 5 }, crime: { training: 10 }, luta: { training: 5 } }
  const de = (nex: number, outros = {}) => agente('Especialista', nex, { skills, classChoices: { expertSkills: ['investigacao', 'crime'] }, ...outros })
  it('o dado cresce com o NEX', () => {
    expect(niveis(opcoesDeTeste(de(5), 'crime').perito)).toEqual(['+1d6 2'])
    expect(niveis(opcoesDeTeste(de(85), 'crime').perito)).toEqual(['+1d6 2', '+1d8 3', '+1d10 4', '+1d12 5'])
    expect(opcoesDeTeste(de(85), 'artes').perito).toEqual([])
    expect(contaDoUso(de(55), 'crime', uso({ perito: 3 }))).toMatchObject({ custo: 4, dado: '1d10', bonusTeste: 0 })
  })
  it('Eclético empresta só um grau maior que o da ficha; Engenhosidade abre os outros', () => {
    expect(niveis(opcoesDeTeste(de(35), 'artes').treino)).toEqual(['Treinado 2'])
    expect(niveis(opcoesDeTeste(de(75), 'artes').treino)).toEqual(['Treinado 2', 'Veterano 4', 'Expert 6'])
    expect(opcoesDeTeste(de(35), 'investigacao').treino).toEqual([])
    expect(niveis(opcoesDeTeste(de(40), 'investigacao').treino)).toEqual(['Veterano 4'])
    expect(contaDoUso(de(75), 'crime', uso({ treino: 15 }))).toMatchObject({ custo: 6, bonusTeste: 5 })
  })
  it('somam no mesmo teste e valem no ataque', () => {
    expect(contaDoUso(de(40), 'investigacao', uso({ perito: 1, treino: 10 }))).toMatchObject({ custo: 6, dado: '1d6', bonusTeste: 5, noMinimo: false })
    expect(nomesDoUso(de(5), 'pontaria', true)).toEqual(['Eclético'])
    expect(nomesDoUso(de(5), 'luta', true)).toEqual([])
  })
  it('lê as perícias anotadas pela criação antiga', () => {
    const abilities = [{ title: 'Perito', description: 'Perícias escolhidas: Ciências e Investigação.\n\nTexto.' }]
    expect(periciasDoPerito(de(5, { abilities, classChoices: {} }))).toEqual(['ciencias', 'investigacao'])
    expect(periciasDoPerito(de(5, { abilities }))).toEqual(['investigacao', 'crime'])
  })
  it('Conhecimento Aplicado troca o atributo, menos em Luta e Pontaria', () => {
    const a = de(5, { abilities: [poder('especialista-conhecimento-aplicado')] })
    expect(contaDoUso(a, 'crime', uso({ intelecto: true }))).toMatchObject({ custo: 2, atributo: 'INT' })
    expect(['luta', 'pontaria', 'investigacao'].map((p) => opcoesDeTeste(a, p).intelecto)).toEqual([null, null, null])
  })
})

describe('Estudo Individual', () => {
  it('vale nas perícias dos atributos escolhidos', () => {
    const a = agente('Holista', 40, { classChoices: { studyAttributes: ['AGI'] } })
    expect(niveis(opcoesDeTeste(a, 'furtividade').treino)).toEqual(['Treinado 2', 'Veterano 4'])
    expect(nomesDoUso(a, 'furtividade')).toEqual(['Estudo Individual'])
    expect(nomesDoUso(a, 'artes')).toEqual([])
    expect([5, 25, 55, 85].map((nex) => limiteDoEstudo(agente('Holista', nex)))).toEqual([1, 2, 3, 4])
  })
})

describe('o que vem marcado', () => {
  it('a habilidade principal no menor custo, ou como da última vez', () => {
    const c = agente('Combatente', 55)
    expect(usoInicial(c, 'luta', true, semUso())).toEqual(uso({ ataque: 1 }))
    expect(usoInicial(c, 'luta', true, uso({ dano: 3 }))).toEqual(uso({ dano: 3 }))
    const e = agente('Especialista', 25, { skills: { crime: { training: 5 } }, classChoices: { expertSkills: ['crime'] } })
    expect(usoInicial(e, 'crime', false, uso({ perito: 4 }))).toEqual(uso({ perito: 2 }))
    expect(usoInicial(e, 'artes', false, semUso())).toEqual(uso({ treino: 5 }))
  })
})
