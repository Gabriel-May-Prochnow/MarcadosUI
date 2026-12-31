import { describe, expect, it } from 'vitest'
import { chaveSustentada, comSustento, semRitual, sustentadosEm } from './efeitosDeRitual'
import { rituaisDaFicha, dadosContraRitual } from './mesa/rituais'
import { casoDaLinha, linhaDoPerigo, perdaDoPerigo, sanidadeDoPerigo, voltaNaVez, voltaNoFim } from './mesa/perigo'
import { ajustesDoAtaque } from './mesa/posicao'
import { descreverPerigo, dtDoPerigo, enfrentar, periciaDoPerigo, perigoDe, resumoDoPerigo, trocarPerigo, type PerigoNaFicha } from './perigos'
import { autorDaChave, chaveNoAlvo, RITUAIS_NO_ALVO, ritualDaChave, ritualNoAlvo } from './rituaisNoAlvo'
import { ritualNoCatalogo } from './ritualNoCatalogo'
import { nomeCondicao } from './condicoes'
import { agenteSchema } from './esquema'
import { ritualDoCatalogo } from './catalogo'

const chave = (id: string, forma = 0, extra = {}) => chaveNoAlvo(ritualNoAlvo(id, forma)!, 20, extra)
const linha = (id: string, total: number, { forma = 0, antes, dano, opcao, autor }: { forma?: number; antes?: PerigoNaFicha; dano?: number; opcao?: string; autor?: string } = {}) => {
  const c = chave(id, forma, { opcao, autor })
  const l = linhaDoPerigo('t', c, antes, dtDoPerigo(c, antes) === null ? null : total, (d) => (/^\d+$/.test(d) ? Number(d) : 7), String(dano ?? 0))
  return { c, l, caso: casoDaLinha(l) }
}

describe('rituais no alvo', () => {
  it('todos existem no catálogo, com condições de verdade e chave que se lê de volta', () => {
    for (const id of RITUAIS_NO_ALVO) {
      expect(ritualNoCatalogo({ catalogId: id, name: '' }), id).toBeTruthy()
      for (const f of [0, 1, 2]) {
        const r = ritualNoAlvo(id, f)
        if (!r) continue
        for (const o of r.opcoes?.lista ?? [{ chave: '' }]) {
          const p = perigoDe(chaveNoAlvo(r, 20, { opcao: o.chave, autor: 'x' }))
          expect(p, `${id} ${f} ${o.chave}`).toBeTruthy()
          for (const g of [p!.falha[0], p!.passa, p!.depois?.falha, p!.depois?.passa]) if (g && g !== 'metade') for (const c of g.condicoes ?? []) expect(nomeCondicao(c)).not.toBe(c)
          for (const [, texto] of descreverPerigo(p!)) expect(texto).toMatch(/^.+\.$/)
        }
      }
    }
  })

  it('chaves estranhas não viram nada', () => {
    for (const c of ['ritual:nada:0::20:', 'ritual:definhar:3::20:', 'ritual:definhar:0:x:20:', 'ritual:definhar:0::999:', 'ritual:definhar:0::20:a:b', 'ritual:constructor:0::20:', 'constructor']) expect(perigoDe(c), c).toBeUndefined()
    const c = chave('definhar', 0, { autor: 'tok' })
    expect([ritualDaChave(c), autorDaChave(c)]).toEqual(['definhar', 'tok'])
  })

  it('Definhar: fatigado ou vulnerável, e nada fica para rolar', () => {
    expect(linha('definhar', 10).caso.d).toMatchObject({ fica: null, golpe: { condicoes: ['fatigado'] } })
    expect(linha('definhar', 20).caso.d).toMatchObject({ fica: null, golpe: { condicoes: ['vulneravel'] } })
  })

  it('Descarnar: metade corte e metade Sangue; quem falha fica com a hemorragia até passar duas vezes seguidas', () => {
    const falhou = linha('descarnar', 5, { dano: 30 })
    expect(perdaDoPerigo(falhou.caso, 50, { resistencias: ['Corte 5'], vulnerabilidades: [], imunidades: [] }).valor).toBe(25)
    const passou = linha('descarnar', 25, { dano: 30 })
    expect(passou.caso.d.fica).toBeNull()
    expect(perdaDoPerigo(passou.caso, 50, undefined).valor).toBe(15)
    let e = falhou.caso.d.fica!
    expect(voltaNaVez(e)).toBe(true)
    e = linha('descarnar', 25, { antes: e }).caso.d.fica!
    expect(e.passes).toBe(1)
    const denovo = linha('descarnar', 5, { antes: e, dano: 99 }).caso
    expect(denovo.dano).toBe(7)
    expect(denovo.d.fica!.passes).toBe(0)
    e = linha('descarnar', 25, { antes: denovo.d.fica! }).caso.d.fica!
    expect(linha('descarnar', 25, { antes: e }).caso.d.fica).toBeNull()
  })

  it('Âncora Temporal: sem teste ao conjurar; quem passa volta a andar', () => {
    const { l, caso } = linha('ancora-temporal', 0)
    expect(l.dt).toBeNull()
    expect(caso.d).toMatchObject({ golpe: null, fica: { tests: 1 } })
    const preso = linha('ancora-temporal', 5, { antes: caso.d.fica! }).caso.d
    expect(preso.golpe!.condicoes).toEqual(['imovel'])
    expect(linha('ancora-temporal', 25, { antes: { ...preso.fica!, conditions: ['imovel'] } }).caso.d.saem).toEqual(['imovel'])
  })

  it('Ferver Sangue: o dano volta no turno, metade para quem passa', () => {
    const e = linha('ferver-sangue', 25, { dano: 20 }).caso
    expect(perdaDoPerigo(e, 99, undefined).valor).toBe(10)
    const volta = linha('ferver-sangue', 25, { antes: e.d.fica! }).caso
    expect(perdaDoPerigo(volta, 99, undefined).valor).toBe(3)
  })

  it('Contenção: Atletismo destrói um laço e mais um a cada 5; a forma verdadeira machuca', () => {
    const { caso, c } = linha('contencao-fantasmagorica', 5, { forma: 2 })
    const e = caso.d.fica!
    expect(e.left).toBe(6)
    expect(periciaDoPerigo(perigoDe(c)!, e)).toBe('atletismo')
    const depois = linha('contencao-fantasmagorica', 31, { forma: 2, antes: e }).caso
    expect(depois.d.fica!.left).toBe(3)
    expect(depois.d.golpe).toMatchObject({ dano: '6d6+6', tipo: 'Energia' })
    expect(resumoDoPerigo(depois.d.fica!)).toContain('3 laços')
    expect(linha('contencao-fantasmagorica', 40, { forma: 2, antes: { ...e, conditions: ['agarrado'] } }).caso.d.saem).toEqual([])
    expect(linha('contencao-fantasmagorica', 45, { forma: 2, antes: { ...e, conditions: ['agarrado'] } }).caso.d).toMatchObject({ fica: null, saem: ['agarrado'] })
    expect(linha('contencao-fantasmagorica', 5, { forma: 1, opcao: '2' }).caso.d.fica!.left).toBe(2)
  })

  it('Medo: Lâmina ignora resistência, Conhecendo tira a Sanidade', () => {
    expect(linha('lamina-do-medo', 5).caso.d.golpe!.derruba).toBe(true)
    expect(perdaDoPerigo(linha('lamina-do-medo', 25).caso, 50, { resistencias: ['Medo 5'], vulnerabilidades: [], imunidades: [] }).valor).toBe(7)
    expect(sanidadeDoPerigo(linha('conhecendo-o-medo', 5).caso, 30, 5)).toBe(30)
    const passou = linha('conhecendo-o-medo', 25).caso
    expect(sanidadeDoPerigo(passou, 30, 5)).toBe(2)
    expect(perdaDoPerigo(passou, 30, undefined).valor).toBe(0)
  })

  it('Algoz: o dano de quem passa não derruba', () => {
    expect(perdaDoPerigo(linha('convocar-o-algoz', 25, { opcao: 'junto' }).caso, 4, undefined).valor).toBe(3)
    expect(linha('convocar-o-algoz', 5, { opcao: 'perto' }).caso.d.golpe!.condicoes).toEqual(['abalado'])
  })

  it('Eco Espiral explode o dano guardado e acaba', () => {
    const e = { ...linha('eco-espiral', 0).caso.d.fica!, passes: 1, stage: 24 }
    const explode = linha('eco-espiral', 25, { antes: e, dano: 24 }).caso
    expect(explode.d.fica).toBeNull()
    expect(perdaDoPerigo(explode, 50, undefined).valor).toBe(12)
  })

  it('Controle Mental testa no fim do turno, e passar uma vez basta', () => {
    const e = linha('controle-mental', 5).caso.d.fica!
    expect([voltaNoFim(e), voltaNaVez(e)]).toEqual([true, false])
    expect(linha('controle-mental', 25, { antes: e }).caso.d).toMatchObject({ fica: null, golpe: { condicoes: ['pasmo'] } })
  })

  it('Espirais da Perdição tiram dados do ataque', () => {
    const token = { id: 't', condicoes: [] } as never
    const e = linha('espirais-da-perdicao', 0, { forma: 1 }).caso.d.fica!
    expect(ajustesDoAtaque({ tokens: [] } as never, token, undefined, true, [e])).toEqual([{ motivo: 'Espirais da Perdição', dados: -2 }])
  })

  it('o mesmo ritual de novo toma o lugar do anterior', () => {
    const [a, b] = [enfrentar(chave('ancora-temporal', 0, { autor: 'a' }), undefined, false, () => 1).fica!, enfrentar(chave('ancora-temporal', 2, { autor: 'b' }), undefined, false, () => 1).fica!]
    expect(trocarPerigo([a], b.key, b)).toEqual([b])
  })

  it('criatura do elemento oprimido resiste pior; do mesmo, melhor', () => {
    expect([dadosContraRitual('Morte', ['Sangue']), dadosContraRitual('Sangue', ['Sangue']), dadosContraRitual('Energia', ['Sangue']), dadosContraRitual('Medo', [])]).toEqual([-2, 2, 0, 0])
  })

  it('a ficha leva à mesa também os que não dão dano nem pedem teste', () => {
    const agente = agenteSchema.parse({ rituals: { list: ['definhar', 'espirais-da-perdicao'].map((id) => ritualDoCatalogo(ritualNoCatalogo({ catalogId: id, name: '' })!)) } })
    const lista = rituaisDaFicha(agente, 18)
    expect(lista.get('Definhar (Normal)')).toMatchObject({ dt: 18, noAlvo: { id: 'definhar', usaDano: false } })
    expect(lista.get('Espirais da Perdição (Normal)')).toMatchObject({ noAlvo: { semTeste: true } })
  })
})

describe('sustentados', () => {
  const r = (id: string) => ({ catalogId: id, name: '' })
  it('diz quais formas são sustentadas', () => {
    expect(chaveSustentada(r('ferver-sangue'), 'normal')).toBe('sustenta:ferver-sangue:0')
    expect([chaveSustentada(r('descarnar'), 'normal'), chaveSustentada(r('descarnar'), 'verdadeiro')]).toEqual(['', 'sustenta:descarnar:2'])
    expect(chaveSustentada(r('definhar'), 'normal')).toBe('')
  })
  it('um por vez: o mais antigo acaba, com o efeito dele', () => {
    const antes = ['item:rubra', 'ritual:arma-atroz:0::', 'sustenta:arma-atroz:0']
    expect(comSustento(antes, 'sustenta:ferver-sangue:0', 1)).toEqual({ efeitos: ['item:rubra', 'sustenta:ferver-sangue:0'], acabaram: ['sustenta:arma-atroz:0'] })
    expect(sustentadosEm(comSustento(antes, 'sustenta:ferver-sangue:0', 2).efeitos)).toHaveLength(2)
    expect(semRitual(antes, 'ritual:arma-atroz:0::')).toEqual(['item:rubra'])
  })
})
