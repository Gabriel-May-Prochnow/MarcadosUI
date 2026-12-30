import { describe, expect, it } from 'vitest'
import { CONDICOES } from './condicoes'
import { criarAgente } from './agentes'
import { bonusDeManobra, CONFRONTOS, confrontoDoRotulo, confrontoPor, morreNoGolpe } from './manobras'
import { EFEITOS_DE_CENA } from './efeitosDeCena'

describe('confrontos', () => {
  it('são reconhecidos pelo começo do rótulo da rolagem', () => {
    for (const c of CONFRONTOS) expect(confrontoDoRotulo(`${c.nome}: Luta`)?.chave).toBe(c.chave)
    expect(confrontoDoRotulo('Luta')).toBeUndefined()
    expect(confrontoDoRotulo('Derrubar')).toBeUndefined()
  })

  it('só usam condições que existem', () => {
    const chaves = JSON.stringify(CONDICOES)
    for (const c of CONFRONTOS) for (const dif of [1, 5, 10]) for (const e of c.venceu(dif).entram ?? []) expect(chaves).toContain(`"${e.chave}"`)
  })

  it('a diferença conta', () => {
    expect(confrontoPor('empurrar')!.venceu(1).empurra).toBe(1.5)
    expect(confrontoPor('empurrar')!.venceu(5).empurra).toBe(3)
    expect(confrontoPor('empurrar')!.venceu(12).empurra).toBe(4.5)
    expect(confrontoPor('derrubar')!.venceu(4).empurra).toBeUndefined()
    expect(confrontoPor('derrubar')!.venceu(5).empurra).toBe(1.5)
    expect(confrontoPor('assustar')!.venceu(9).entram).toHaveLength(1)
    expect(confrontoPor('assustar')!.venceu(10).entram).toContainEqual({ chave: 'apavorado', rodadas: 1 })
  })
})

it('investida, misericórdia e Técnicas de Contenção', () => {
  expect(EFEITOS_DE_CENA['acao:investida'].numeros!({} as never, {} as never)).toEqual({ defesa: -5 })
  expect(morreNoGolpe(1)).toMatch(/^Morre na hora$/)
  expect(morreNoGolpe(3)).toMatch(/NPC/)
  expect(morreNoGolpe(4)).toMatch(/^Não/)
  expect(bonusDeManobra(criarAgente())).toBe(0)
})
