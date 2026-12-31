import { describe, expect, it } from 'vitest'
import { calcular } from './calculos'
import { PODERES, RITUAIS } from './catalogo'
import { COLINHA } from './colinha'
import { CONDICOES } from './condicoes'
import { contaDoRitual } from './conjurar'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { chaveDaCanalizacao, chaveDoCorpo, chaveDoVaso, chaveDosValores, chaveDoTreino, DA_MENTE, DO_MILAGRE, efeitoEmprestado, maximoDaTransfusao, passoDoRitual, poderesDaTrilha, rituaisParaDar, serveEmprestar, tirarEmprestados, trilhasParaImitar } from './emprestados'
import { agenteSchema, type Agente } from './esquema'

const agente = (mais = {}): Agente => agenteSchema.parse({ nex: 50, attributes: { AGI: 1, FOR: 1, INT: 2, PRE: 3, VIG: 2 }, ...mais })
const comEfeito = (chave: string, mais = {}) => calcular(agente({ ...mais, scene: { effects: [chave] } }))

describe('emprestados por um tempo', () => {
  it('a cena, o interlúdio e o uso tiram só os seus', () => {
    const a = agente({ abilities: [{ title: 'Minha' }, { title: 'Da cena', temporary: 'scene' }, { title: 'Do interlúdio', temporary: 'rest' }], rituals: { list: [{ name: 'Meu' }, { name: 'Emprestado', temporary: 'scene' }, { name: 'Dado', temporary: 'once' }] } })
    expect(tirarEmprestados(a, 'scene')).toEqual(['Da cena', 'Emprestado'])
    expect(tirarEmprestados(a, 'rest')).toEqual(['Do interlúdio'])
    expect([a.abilities.map((h) => h.title), a.rituals.list.map((r) => r.name)]).toEqual([['Minha'], ['Meu', 'Dado']])
  })
  it('Multifacetado imita trilhas de Combatente e Especialista, até NEX 65%', () => {
    const trilhas = trilhasParaImitar(PODERES)
    expect(trilhas).toContain('Médico de Campo')
    expect(trilhas).not.toContain('Agente Secreto')
    expect(trilhas).not.toContain('Parapsicólogo')
    for (const t of trilhas) expect(poderesDaTrilha(PODERES, t).map((p) => p.nex).every((n) => n! <= 65), t).toBe(true)
    expect(poderesDaTrilha(PODERES, 'Médico de Campo')).toHaveLength(3)
  })
  it('Reprogramação Mental só dá gerais, de classe ou o primeiro de uma trilha', () => {
    const p = (id: string) => PODERES.find((x) => x.id === id)!
    expect(serveEmprestar('ensinado', p('medico-de-campo-reanimacao'))).toBe(false)
    expect(serveEmprestar('ensinado', p('ocultista-sincronia-paranormal'))).toBe(true)
    expect(serveEmprestar('poder', p('medico-de-campo-reanimacao'))).toBe(true)
  })
  it('o ritual dado não cobra a forma básica', () => {
    const r = (mais = {}) => agente({ rituals: { list: [{ name: 'X', circle: 2, extraCost: { discente: 2 }, forms: { normal: '1d6', discente: '2d6' }, ...mais }] } })
    const pe = (a: Agente, f: 'normal' | 'discente') => contaDoRitual(a, a.rituals.list[0], f).pe
    expect([pe(r(), 'normal'), pe(r(), 'discente')]).toEqual([3, 5])
    expect([pe(r({ temporary: 'once' }), 'normal'), pe(r({ temporary: 'once' }), 'discente')]).toEqual([0, 2])
  })
})

describe('perícias de outra pessoa', () => {
  it('o treino dado só sobe até o de quem deu', () => {
    const bonus = (training: number) => comEfeito(chaveDoTreino('medicina', 10), { skills: { medicina: { training } } }).pericias.medicina.bonus
    expect([bonus(0), bonus(5), bonus(15)]).toEqual([10, 10, 15])
  })
  it('os valores entram como diferença', () => {
    const p = comEfeito(chaveDosValores('medicina', 2, 7)).pericias.medicina
    const minha = calcular(agente()).pericias.medicina
    expect([p.dados - minha.dados, p.bonus - minha.bonus]).toEqual([2, 7])
  })
  it('Canalizar o Medo baixa o máximo de PE', () => {
    expect(comEfeito(chaveDaCanalizacao(6)).pe.max).toBe(calcular(agente()).pe.max - 6)
  })
  it('chave estranha não vira efeito', () => {
    for (const c of ['treino:medicina:7', 'treino:nada:5', 'valores:medicina:x:1', 'canaliza:-3', 'canaliza:', 'treino']) expect(efeitoEmprestado(c), c).toBeNull()
  })
})

describe('condições e passos dos rituais', () => {
  it('as da mente são as de medo e mentais da colinha', () => {
    expect([...DA_MENTE].sort()).toEqual(CONDICOES.map((c) => c.chave).filter((c) => ['medo', 'mental'].includes(COLINHA[c].tipo ?? '')).sort())
    expect(DO_MILAGRE.every((c) => CONDICOES.some((x) => x.chave === c))).toBe(true)
  })
  it('cada ritual com passo existe no catálogo', () => {
    expect(RITUAIS.filter((r) => passoDoRitual({ name: r.nome, catalogId: r.id })).map((r) => r.id).sort()).toEqual(['as01-passagem-de-conhecimento', 'as04-backup', 'as07-vampirismo', 'canalizar-o-medo', 'dissipar-ritual', 'milagre-ionizante', 'teletransporte', 'transfusao-vital'])
  })
  it('a Transfusão nunca deixa com menos de 1, nem passa de 100', () => {
    expect([1, 12, 300].map((current) => maximoDaTransfusao(agente({ resources: { pv: { current } } })))).toEqual([0, 11, 100])
  })
  it('só dá rituais próprios, até o 3º círculo', () => {
    expect(rituaisParaDar(agente({ rituals: { list: [{ name: 'A', circle: 3 }, { name: 'B', circle: 4 }, { name: 'C', temporary: 'scene' }] } })).map((r) => r.name)).toEqual(['A'])
  })
  it('toda habilidade desta leva tem o que mostrar no cartão', () => {
    for (const title of ['Truque de Mestre', 'Multifacetado', 'Transmissão de Poder', 'Transmissão de Ritual', 'Transmissão de Perícia', 'Reprogramação Mental', 'Dead Man Switch', 'Sincronia Paranormal', 'Sincronia Conectiva', 'Conexão Comunicativa', 'A Sanidade Está Lá Fora', 'Resgatar da Morte', 'Reanimação', 'Manipular Entropia', 'Ruído de Comunicação', 'Vontade Sobre-humana', 'Xeque-Mate']) {
      const a = agente({ abilities: [{ title }] })
      expect(acaoDaHabilidade(a, a.abilities[0])?.dica.length, title).toBeGreaterThan(20)
      expect(PODERES.some((p) => p.nome === title), title).toBe(true)
    }
  })
})

describe('rituais dos Arquivos Secretos com um passo', () => {
  it('outro corpo troca os atributos físicos, sem mexer nos máximos', () => {
    const antes = calcular(agente())
    const depois = comEfeito(chaveDoCorpo(4, 3, 0))
    expect([depois.atributos.FOR, depois.atributos.AGI, depois.atributos.VIG, depois.atributos.INT]).toEqual([4, 3, 0, 2])
    expect(depois.pv.max).toBe(antes.pv.max)
    expect(efeitoEmprestado('corpo:4:x:1')).toBeNull()
  })
  it('Vampirismo: o tato treina ou soma, conforme a forma', () => {
    const luta = (f: number, training: number) => comEfeito(chaveDoVaso('tato', f, 'luta'), { skills: { luta: { training } } }).pericias.luta.bonus
    expect([luta(0, 0), luta(0, 5), luta(1, 5), luta(1, 10), luta(2, 10)]).toEqual([5, 7, 10, 14, 16])
    expect(comEfeito(chaveDoVaso('olfato', 1)).pericias.sobrevivencia.bonus).toBe(10)
    expect([efeitoEmprestado('vamp:tato:nada:0'), efeitoEmprestado('vamp:visao::7')]).toEqual([null, null])
  })
  it('o passo vem do catálogo', () => {
    expect(['Vampirismo', 'Passagem de Conhecimento', 'Backup'].map((name) => passoDoRitual({ name, catalogId: '' }))).toEqual(['vampirismo', 'corpo', 'backup'])
  })
})
