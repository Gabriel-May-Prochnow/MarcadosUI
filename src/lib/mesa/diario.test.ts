import { describe, expect, it } from 'vitest'
import { acrescentar, porSessao } from './diario'
import { lerAnotacao } from './anotacao'
import { precisaDeCopia } from './copia'

describe('diário por sessão', () => {
  const noite = new Date(2026, 11, 25, 22, 0)

  it('a primeira anotação do dia abre a sessão, e a madrugada ainda é dela', () => {
    let d = acrescentar('Antes de tudo', 'Chegaram à vila', noite)
    d = acrescentar(d, 'Ana: achei a chave', new Date(2026, 11, 26, 1, 0))
    expect(d).toBe('Antes de tudo\n\n== Sessão de 25/12/2026 ==\n\nChegaram à vila\n\nAna: achei a chave')
    d = acrescentar(d, 'Fim', new Date(2027, 0, 2, 20, 0))
    expect(porSessao(d)).toEqual([
      { titulo: '', texto: 'Antes de tudo' },
      { titulo: 'Sessão de 25/12/2026', texto: 'Chegaram à vila\n\nAna: achei a chave' },
      { titulo: 'Sessão de 02/01/2027', texto: 'Fim' },
    ])
    expect(porSessao('')).toEqual([])
  })
})

describe('lembrete da cópia de segurança', () => {
  const agora = new Date('2026-12-25T12:00:00Z')
  const ha = (dias: number) => new Date(agora.getTime() - dias * 86_400_000).toISOString()

  it('lembra quem nunca guardou ou guardou há mais de cinco dias', () => {
    expect(precisaDeCopia({ desde: ha(0.1) }, agora)).toBe(false)
    expect(precisaDeCopia({ desde: ha(2) }, agora)).toBe(true)
    expect(precisaDeCopia({ desde: ha(30), copiaEm: ha(3) }, agora)).toBe(false)
    expect(precisaDeCopia({ desde: ha(30), copiaEm: ha(6) }, agora)).toBe(true)
    expect(precisaDeCopia({ desde: ha(30), copiaEm: ha(6), adiadaEm: ha(1) }, agora)).toBe(false)
    expect(precisaDeCopia({ desde: ha(30), adiadaEm: ha(3) }, agora)).toBe(true)
  })
})

describe('texto dos pinos', () => {
  it('tópicos e ligações; a que não acha o pino vira texto comum', () => {
    const pinos = [{ id: 'p1', titulo: 'Porão' }]
    expect(lerAnotacao('- Leva ao [[porao]]\n\nVer [[Sótão]] a - b', pinos)).toEqual([
      { topico: true, pedacos: [{ texto: 'Leva ao ' }, { texto: 'porao', pino: 'p1' }] },
      { topico: false, pedacos: [] },
      { topico: false, pedacos: [{ texto: 'Ver ' }, { texto: 'Sótão' }, { texto: ' a - b' }] },
    ])
  })
})
