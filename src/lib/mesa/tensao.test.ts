import { describe, expect, it } from 'vitest'
import { CONDICOES } from '../condicoes'
import { EFEITOS_DE_CENA } from '../efeitosDeCena'
import { EFEITOS_DE_MEDO, qualMedo, somaDoMedo } from '../medo'
import { PERICIAS } from '../regras'
import { agirFurtivo, dtDaFurtiva, eventoFurtivo, fecharFurtiva, novaFurtividade, podeAgirFurtivo, somarVisibilidade, visibilidadeInicial } from './furtividade'
import { acabouACorrida, acoesDaCorrida, dadosDaCorrida, dadosDoEsforco, dtDaRodada, escolherCorrida, eventoDoD20, fecharCorrida, novaPerseguicao, type AntesDaCorrida } from './perseguicao'
import { perdaDoPedido } from './presenca'

const quem = [{ ficha: 'a', nome: 'Ana' }, { ficha: 'b', nome: 'Beto' }, { ficha: 'c', nome: 'Caio' }]
const nova = (mais = {}) => novaPerseguicao({ id: 'p', nome: '', presa: true, dt: 20, meta: 3, limite: 3, pericia: 'atletismo', quem, ...mais })
const nada: AntesDaCorrida = { evento: {}, obstaculo: false, atrapalhadas: [] }
const ir = (acao: Parameters<typeof escolherCorrida>[2]['acao'], pericia = 'atletismo', alvo: string | null = null) => ({ acao, pericia, alvo, atalho: false })
const r = (passou: boolean) => ({ id: 'x', total: passou ? 25 : 5, passou, nota: '' })

describe('perseguição', () => {
  it('quem persegue não cria obstáculo, não despista nem atrapalha', () => {
    expect(acoesDaCorrida(nova({ presa: false }), 'a')).toEqual(['correr', 'cortar', 'esforco', 'sacrificio'])
  })
  it('despistar pede um sucesso, e só um cria obstáculo por rodada', () => {
    const p = nova()
    expect(acoesDaCorrida(p, 'a')).not.toContain('despistar')
    p.quem[0].sucessos = 1
    expect(acoesDaCorrida(p, 'a')).toContain('despistar')
    expect(escolherCorrida(p, 'b', ir('obstaculo'))).toBe(true)
    expect(acoesDaCorrida(p, 'a')).not.toContain('obstaculo')
  })
  it('Fuga Obstinada aguenta uma falha a mais, e Espreitar da Besta usa Furtividade à vontade', () => {
    const quem = [{ ficha: 'a', nome: 'A', jeitos: ['fuga obstinada', 'espreitar da besta'] }, { ficha: 'b', nome: 'B' }]
    const p = nova({ quem, limite: 1 })
    expect(escolherCorrida(p, 'a', ir('correr', 'furtividade'))).toBe(true)
    fecharCorrida(p, { a: r(false), b: r(false) })
    expect(p.quem.map((q) => q.fim)).toEqual([null, 'perdeu'])
    const c = nova({ quem, presa: false, limite: 1, meta: 5 })
    for (let i = 0; i < 2; i++) {
      expect(escolherCorrida(c, 'a', ir('correr', 'furtividade'))).toBe(true)
      fecharCorrida(c, { a: r(true) })
    }
    expect([c.quem[0].folego, c.usadas]).toEqual([0, []])
  })
  it('outra perícia vale uma vez só na perseguição', () => {
    const p = nova()
    expect(escolherCorrida(p, 'a', ir('correr', 'acrobacia'))).toBe(true)
    expect(escolherCorrida(p, 'b', ir('correr', 'acrobacia'))).toBe(false)
    fecharCorrida(p, { a: r(true), b: r(true), c: r(true) })
    expect(escolherCorrida(p, 'a', ir('correr', 'acrobacia'))).toBe(false)
    expect(escolherCorrida(p, 'a', ir('correr'))).toBe(true)
  })
  it('os dados somam ação, evento, sacrifício dos outros e empurrão', () => {
    const p = nova()
    p.evento = eventoDoD20(18)
    escolherCorrida(p, 'a', ir('cortar'))
    escolherCorrida(p, 'b', ir('sacrificio'))
    escolherCorrida(p, 'c', ir('atrapalhar', 'atletismo', 'a'))
    expect(dadosDaCorrida(p, 'a', { ...nada, evento: { a: true }, atrapalhadas: ['a'] })).toBe(-2 + 2 + 1 - 2)
    expect(dadosDaCorrida(p, 'c', { ...nada, evento: { c: false } })).toBe(-1 - 2 + 1)
    expect(dadosDaCorrida(p, 'b', nada)).toBe(0)
    // Passar por um obstáculo só evita o pior.
    p.evento = eventoDoD20(9)
    expect(dadosDaCorrida(p, 'c', { ...nada, evento: { c: true } })).toBe(0)
    expect(dtDaRodada(p, true)).toBe(15)
  })
  it('cortar caminho vale 2, despistar vale 2 para os dois lados, e a rodada acaba', () => {
    const p = nova()
    p.quem[2].sucessos = 1
    escolherCorrida(p, 'a', ir('cortar'))
    escolherCorrida(p, 'b', ir('esforco'))
    escolherCorrida(p, 'c', ir('despistar'))
    fecharCorrida(p, { a: r(true), b: r(false), c: r(false) })
    expect(p.quem.map((q) => [q.sucessos, q.falhas])).toEqual([[2, 0], [0, 1], [1, 2]])
    expect(dadosDoEsforco(p.quem[1])).toBe(2)
    expect([p.rodada, p.quem.every((q) => !q.escolha)]).toEqual([2, true])
    fecharCorrida(p, { a: r(true), b: r(false), c: r(false) })
    fecharCorrida(p, { b: r(false) })
    expect(p.quem.map((q) => q.fim)).toEqual(['venceu', 'perdeu', 'perdeu'])
    expect(acabouACorrida(p)).toBe(true)
  })
  it('o d20 cobre todos os eventos, com perícias que existem', () => {
    for (let d = 1; d <= 20; d++) {
      const e = eventoDoD20(d)
      expect(!!e).toBe(d > 8)
      if (e) expect(e.teste === 'FOR' || PERICIAS.some((p) => p.chave === e.teste)).toBe(true)
    }
  })
})

describe('furtividade', () => {
  const cena = (grupo = false) => novaFurtividade({ id: 'f', nome: '', dt: 15, grupo, quem })
  const ok = (passou: boolean | null) => ({ id: 'x', total: null, passou })
  it('cada ação muda a visibilidade, que não fica negativa', () => {
    const f = cena()
    agirFurtivo(f, 'a', 'chamar', 'b', ok(null))
    agirFurtivo(f, 'b', 'comum', null, ok(null))
    agirFurtivo(f, 'c', 'esconder', null, ok(true))
    expect(f.quem.map((q) => q.visibilidade)).toEqual([2, 1, 0])
    expect(podeAgirFurtivo(f, 'a')).toBe(false)
  })
  it('distrair: uma por rodada, e a DT sobe 5 por uso', () => {
    const f = cena()
    f.quem[1].visibilidade = 2
    agirFurtivo(f, 'a', 'distrair', 'b', ok(true))
    expect(f.quem.map((q) => q.visibilidade)).toEqual([0, 1, 0])
    expect(podeAgirFurtivo(f, 'c', 'distrair', 'c')).toBe(false)
    fecharFurtiva(f)
    expect([podeAgirFurtivo(f, 'c', 'distrair', 'c'), dtDaFurtiva(f, 'distrair'), dtDaFurtiva(f, 'esconder')]).toEqual([true, 20, 15])
    agirFurtivo(f, 'c', 'distrair', 'b', ok(false))
    expect(f.quem.map((q) => q.visibilidade)).toEqual([0, 1, 1])
  })
  it('3 é visto; com o grupo, 5 somados entregam quem tem alguma', () => {
    const f = cena()
    f.quem[0].visibilidade = 3
    f.quem[1].visibilidade = 2
    expect(fecharFurtiva(structuredClone(f)).map((q) => q.ficha)).toEqual(['a'])
    f.grupo = true
    expect(fecharFurtiva(f).map((q) => q.ficha)).toEqual(['a', 'b'])
  })
  it('os eventos mexem em um ou em todos', () => {
    const de = (d: number) => {
      const f = cena()
      f.quem.forEach((q) => (q.visibilidade = 1))
      eventoFurtivo(f, d, 0.5)
      return [...f.quem.map((q) => q.visibilidade), f.perto]
    }
    expect([1, 4, 7, 12, 17, 19, 20].map(de)).toEqual([[1, 1, 1, 'b'], [3, 3, 3, null], [1, 3, 1, null], [2, 2, 2, null], [1, 2, 1, null], [1, 1, 1, null], [1, 0, 1, null]])
  })
})

describe('medo', () => {
  it('do 2 ao 20, com condições e efeitos que existem', () => {
    for (let n = 2; n <= 20; n++) {
      const e = EFEITOS_DE_MEDO[n]
      expect(!!(e.condicao || e.cena)).toBe(true)
      if (e.condicao) expect(CONDICOES.some((c) => c.chave === e.condicao)).toBe(true)
      if (e.cena) expect(EFEITOS_DE_CENA[e.cena]).toBeTruthy()
    }
  })
  it('efeito repetido vira o seguinte, e o que já passou não conta', () => {
    const s = [{ effect: 11, active: true }, { effect: 12, active: true }, { effect: 5, active: false }]
    expect([qualMedo(11, s), qualMedo(5, s), qualMedo(27, s), qualMedo(20, [{ effect: 20, active: true }])]).toEqual([13, 5, 20, 20])
    expect([somaDoMedo([], false), somaDoMedo(s, false), somaDoMedo(s.slice(0, 1), true)]).toEqual([0, 3, 5])
  })
  it('a visão mais leve anula, as outras custam metade e nunca menos de 1', () => {
    const visao = (anula: boolean) => ({ visao: { nome: 'x', anula } })
    expect([perdaDoPedido(visao(true), 4, true), perdaDoPedido(visao(false), 1, true), perdaDoPedido(visao(false), 9, true), perdaDoPedido(visao(false), 9, false, 20)]).toEqual([0, 1, 4, 1])
    expect(perdaDoPedido({}, 9, false, 20)).toBe(0)
  })
})

describe('visibilidade inicial', () => {
  it('Muito Sorrateiro e Atacar das Sombras começam abaixo de zero, e só eles ficam lá', () => {
    expect([visibilidadeInicial([], () => 3), visibilidadeInicial(['muito sorrateiro', 'atacar das sombras'], () => 3)]).toEqual([0, -4])
    const f = novaFurtividade({ id: 'f', nome: '', dt: 15, grupo: false, quem: [{ ficha: 'a', nome: 'A', visibilidade: -2 }, { ficha: 'b', nome: 'B' }] })
    for (const q of ['a', 'b']) somarVisibilidade(f, q, -1)
    expect(f.quem.map((q) => q.visibilidade)).toEqual([-2, 0])
    somarVisibilidade(f, 'a', 2)
    expect(f.quem[0].visibilidade).toBe(0)
  })
})
