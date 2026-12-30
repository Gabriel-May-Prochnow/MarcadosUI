import { describe, expect, it } from 'vitest'
import { COLINHA, emUso, explicacaoDe, procurarCondicoes, type ChaveCondicao } from './colinha'
import { CONDICOES } from './condicoes'
import { DESENHOS } from './condicoesDesenhos'
import { descontosDasCondicoes, somaDosDescontos } from './condicoesNoTeste'
import { defesaCom } from './mesa/acerto'

const texto = (c: string) => COLINHA[c as ChaveCondicao].efeitos.join('\n')

describe('colinha', () => {
  it('toda condição tem explicação curta e um desenho só dela', () => {
    for (const { chave } of CONDICOES) {
      expect(COLINHA[chave].efeitos.length, chave).toBeGreaterThan(0)
      for (const e of COLINHA[chave].efeitos) expect(e.length, e).toBeLessThanOrEqual(90)
    }
    expect(new Set(CONDICOES.map((c) => DESENHOS[c.chave])).size).toBe(CONDICOES.length)
  })
  it('diz da Defesa o mesmo que a mesa desconta', () => {
    for (const { chave } of CONDICOES) {
      if (chave === 'caido') continue
      const tira = 10 - defesaCom(10, [chave], null).valor
      const escrito = /−(\d+) na Defesa/.exec(texto(chave))
      // Morrendo vem sempre com Inconsciente, que é quem traz a Defesa pior.
      if (chave !== 'morrendo') expect(Number(escrito?.[1] ?? 0), chave).toBe(tira)
    }
  })
  it('diz dos dados o mesmo que a ficha desconta', () => {
    const dados = (c: string, t: Parameters<typeof descontosDasCondicoes>[1]) => -somaDosDescontos(descontosDasCondicoes([c], t))
    for (const { chave } of CONDICOES) {
      const pior = Math.max(...(['AGI', 'INT', 'PRE'] as const).flatMap((atributo) => ['reflexos', 'luta', 'percepcao', 'iniciativa', 'vontade'].flatMap((pericia) => [dados(chave, { atributo, pericia }), dados(chave, { atributo, pericia, ataque: 'perto' })])))
      const escritos = [...texto(chave).matchAll(/−(\d) dados?/g)].map((m) => Number(m[1]))
      if (/falha sozinho em Reflexos/.test(texto(chave)) || chave === 'morrendo') continue
      expect(Math.max(0, ...escritos), chave).toBeGreaterThanOrEqual(pior)
      if (escritos.length) expect(pior, chave).toBeLessThanOrEqual(Math.max(...escritos))
    }
  })
  it('o que vem junto já está escrito', () => {
    for (const { chave } of CONDICOES)
      for (const i of COLINHA[chave].inclui ?? []) {
        if (chave === 'indefeso') continue
        for (const e of COLINHA[i].efeitos.slice(0, 1)) expect(texto(chave), `${chave} inclui ${i}`).toContain(e)
      }
  })
  it('procura sem acento no nome, no tipo e no efeito', () => {
    expect(procurarCondicoes('caido')[0]).toBe('caido')
    expect(procurarCondicoes('defesa')).toContain('vulneravel')
    expect(procurarCondicoes('', 'medo')).toEqual(['abalado', 'apavorado'])
    expect(procurarCondicoes('xyz')).toEqual([])
  })
  it('junta quem está com cada uma', () => {
    expect(emUso([{ nome: 'Ana', condicoes: ['Marcada', 'surdo'] }, { nome: '', condicoes: ['caido', 'surdo'] }])).toEqual([
      { chave: 'caido', quem: ['Token sem nome'] },
      { chave: 'surdo', quem: ['Ana', 'Token sem nome'] },
      { chave: 'Marcada', quem: ['Ana'] },
    ])
    expect(explicacaoDe('toString')).toBeNull()
  })
})
