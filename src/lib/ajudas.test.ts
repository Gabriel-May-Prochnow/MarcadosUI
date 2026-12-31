import { describe, expect, it } from 'vitest'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { AJUDAS, ajudasDaFicha, alcanceDaAjuda, CHAVES_AJUDA, comAjuda, textoDaAjuda, type Ajuda } from './ajudas'
import { CONDICOES } from './condicoes'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import { agenteSchema } from './esquema'

const agente = (titulos: string[], mais = {}) => agenteSchema.parse({ abilities: titulos.map((title, i) => ({ id: `h${i}`, title })), attributes: { AGI: 1, FOR: 1, INT: 3, PRE: 2, VIG: 1 }, ...mais })

describe('ajudar os aliados', () => {
  it('toda ajuda tem botão na habilidade, efeito que existe e texto', () => {
    for (const nome of CHAVES_AJUDA) {
      // Os rituais têm o próprio teste, em efeitosDeRitual.test.ts.
      if (nome === 'ritual') continue
      const a: Ajuda = AJUDAS[nome]
      const quem = a.passo ? agente([], { rituals: { list: [{ id: 'r', name: a.nome }] } }) : a.pericia ? agente([], { skills: { [a.pericia.chaves[0]]: { training: a.pericia.treino } } }) : agente([a.nome])
      expect(ajudasDaFicha(quem)).toContain(nome)
      if (!a.pericia && !a.passo) expect(acaoDaHabilidade(quem, quem.abilities[0])?.botoes.length, nome).toBeGreaterThan(0)
      if (a.faz === 'efeito') expect(EFEITOS_DE_CENA[a.efeito!], nome).toBeDefined()
      if (a.faz === 'limpa') expect(a.tira!.every((c) => CONDICOES.some((x) => x.chave === c)), nome).toBe(true)
      if (!['limpa', 'treino', 'poder', 'empresta'].includes(a.faz)) expect(textoDaAjuda(nome, 2).length).toBeGreaterThan(5)
    }
  })
  it('a mesma ajuda não soma com ela própria: vale a mais forte', () => {
    expect(comAjuda(['x', 'ajuda:discurso'], 'ajuda:discurso', 2)).toEqual(['x', 'ajuda:discurso', 'ajuda:discurso'])
    expect(comAjuda(['ajuda:discurso', 'ajuda:discurso'], 'ajuda:discurso', 1)).toHaveLength(2)
  })
  it('Estrategista custa 1 PE por aliado, até o Intelecto', () => {
    const a = agente(['Estrategista'])
    expect(acaoDaHabilidade(a, a.abilities[0])!.botoes.map((b) => b.custo)).toEqual([1, 2, 3])
  })
  it('Brecha na Guarda aumenta o alcance de Inspirar Confiança', () => {
    expect(alcanceDaAjuda(agente(['Inspirar Confiança']), 'inspirar confianca')).toBe('curto')
    expect(alcanceDaAjuda(agente(['Inspirar Confiança', 'NEX 65% - Brecha na Guarda']), 'inspirar confianca')).toBe('medio')
  })
})
