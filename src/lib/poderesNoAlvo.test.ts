import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { acaoDaHabilidade } from './acoesDeHabilidade'
import { margemDoEnsaio } from './interludio'
import { perigoDoEspecial } from './especiais'
import { dtDoPoder, PODERES_NO_ALVO } from './poderesNoAlvo'
import { chaveDasPartes } from './rituaisDeArea'

describe('poderes dos Arquivos Secretos 3', () => {
  it('a DT é 10 + limite de PE + Presença + 5', () => {
    const a = criarAgente({ nex: 50, attributes: { AGI: 1, FOR: 1, INT: 1, VIG: 1, PRE: 3 } })
    expect(dtDoPoder(a)).toBe(28)
    a.peLimitOverride = 4
    expect(dtDoPoder(a)).toBe(22)
  })
  it('todas as partes são entendidas, e só tem DT quem pede teste', () => {
    for (const [nome, p] of Object.entries(PODERES_NO_ALVO)) {
      expect(perigoDoEspecial(chaveDasPartes(nome, p.partes, 20)), nome).not.toBeNull()
      expect(/DT/.test(p.partes), nome).toBe(p.dt !== null)
    }
  })
  it('cada poder tem os seus botões', () => {
    const a = criarAgente({ nex: 50, abilities: ['Causar Culpa', 'Ódio Suprimido', 'Arrogância Diabólica', 'Estimular Hedonismo'].map((title) => ({ title })) })
    const nomes = a.abilities.flatMap((h) => acaoDaHabilidade(a, h)!.botoes.flatMap((b) => (b.faz === 'alvo' ? [b.nome] : [])))
    for (const n of nomes) expect(PODERES_NO_ALVO[n], n).toBeTruthy()
    expect(nomes).toContain('Ódio suprimido: disparo')
  })
  it('o Ensaio aumenta a margem com o NEX', () => {
    expect([10, 40, 65, 99].map(margemDoEnsaio)).toEqual([1, 2, 3, 4])
  })
})
