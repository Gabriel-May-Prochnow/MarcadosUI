import { describe, expect, it } from 'vitest'
import { AMEACAS } from './catalogo/ameacas'
import { ESPECIAIS } from './catalogo/ameacas-especiais'
import { lerEspecial, perigoDoEspecial, resumoDoEspecial } from './especiais'
import { linhaDoPerigo } from './mesa/perigo'
import { descreverPerigo, enfrentar, perigoDe } from './perigos'

const fixo = () => 10

describe('habilidades das ameaças', () => {
  it('toda linha da tabela se entende, e a chave também', () => {
    const erradas = Object.entries(ESPECIAIS).flatMap(([id, linhas]) => linhas.filter((l) => {
      const e = lerEspecial(l)
      return !e || (e.chave && !perigoDoEspecial(e.chave))
    }).map((l) => `${id}: ${l}`))
    expect(erradas).toEqual([])
  })
  it('só há ameaças do catálogo, e nenhuma linha fica muda', () => {
    const ids = new Set(AMEACAS.map((a) => a.id))
    expect(Object.keys(ESPECIAIS).filter((id) => !ids.has(id))).toEqual([])
    const mudas = Object.entries(ESPECIAIS).flatMap(([id, linhas]) => linhas.filter((l) => {
      const e = lerEspecial(l)
      return e && !e.lembrete && !e.chave && !e.cura && !e.manobra && !e.rola
    }).map((l) => `${id}: ${l}`))
    expect(mudas).toEqual([])
    expect(AMEACAS.map((a) => a.id).filter((id) => !(id in ESPECIAIS)).sort()).toEqual(['policial', 'zumbi-de-sangue'])
  })
  it('não aceita o que não conhece', () => {
    for (const l of ['X | padrao | curto; fica voando | ', 'X | padrao | 2d6 Ácido | ', 'X | sempre | | ', 'X | padrao | ref 20 metade | ', 'X | padrao | certo | ', 'X | padrao | | a | b']) expect(lerEspecial(l), l).toBeNull()
    expect(perigoDe('esp:X|2d6 Ácido|')).toBeUndefined()
  })
  it('metade, anula e sem palavra', () => {
    const golpe = (l: string, passou: boolean) => enfrentar(lerEspecial(l)!.chave!, undefined, passou, fixo)
    expect(golpe('X | padrao | 4d6 Fogo; fica caido; ref 20 metade | ', true)).toMatchObject({ metade: true, golpe: { dano: '4d6', tipo: 'Fogo' } })
    expect(golpe('X | padrao | 4d6 Fogo; ref 20 anula | ', true).golpe).toBeNull()
    expect(golpe('X | padrao | 4d6 Fogo; fica cego; passa ofuscado 1; ref 20 | ', true).golpe).toEqual({ dano: '4d6', tipo: 'Fogo', condicoes: ['ofuscado'], dura: '1' })
    expect(golpe('X | padrao | fica cego 1d4; ref 20 anula | ', false).golpe).toEqual({ condicoes: ['cego'], dura: '1d4' })
  })
  it('o que volta: novo teste, dano certo e dois seguidos', () => {
    const chave = (l: string) => lerEspecial(`X | padrao | ${l} | `)!.chave!
    const solta = chave('fica agarrado; ref 20 anula; turno 2d8 Morte')
    const preso = enfrentar(solta, undefined, false, fixo).fica!
    expect(enfrentar(solta, undefined, true, fixo).fica).toBeNull()
    expect(enfrentar(solta, preso, false, fixo)).toMatchObject({ golpe: { dano: '2d8' }, fica: { tests: 2 } })
    expect(enfrentar(solta, preso, true, fixo).fica).toBeNull()
    const certo = chave('fica agarrado; ref 20 anula; turno 2d8 Morte; certo')
    expect(linhaDoPerigo('a', certo, enfrentar(certo, undefined, false, fixo).fica!, 40, fixo)).toMatchObject({ dt: null, seFalhar: { dano: 10 } })
    const dois = chave('6d6 Sangue; fort 20 metade; turno 4d8 Sangue; seguidos')
    const um = enfrentar(dois, enfrentar(dois, undefined, true, fixo).fica!, true, fixo).fica!
    expect(um.passes).toBe(1)
    expect(enfrentar(dois, um, true, fixo).fica).toBeNull()
  })
  it('explica em palavras', () => {
    const e = lerEspecial('X | completa | curto todos; 4d6 Fogo; fica caido; ref 20 metade; cena | ')!
    expect(resumoDoEspecial(e)).toBe('Ação completa, alcance curto, em todos, uma vez por cena')
    expect(descreverPerigo(perigoDe(e.chave!)!)).toEqual([['Falhou', '4d6 de fogo; caído.'], ['Passou', 'metade do dano.']])
  })
})
