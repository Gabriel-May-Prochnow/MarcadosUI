import { describe, expect, it } from 'vitest'
import { gabarito } from './bancada'
import { cenaSchema } from './cena'
import { usarPorta } from './visao'
import { cenaDeTreino, ehTreino, PASSOS_TREINO, passosFeitos } from './treino'

const nova = () => cenaDeTreino('a'.repeat(64))
const veAgente = (c: ReturnType<typeof nova>) => {
  const ve = gabarito(c, [c.tokens[0].id])
  return (x: number, y: number) => ve({ x, y })
}
const MONSTRO = [840, 320] as const

describe('cena de treino', () => {
  it('cabe no formato das cenas e começa sem nenhum passo feito', () => {
    const c = nova()
    expect(cenaSchema.parse(c)).toEqual(c)
    expect(ehTreino(c)).toBe(true)
    expect(passosFeitos(c)).toEqual([])
  })

  it('cada passo mostra o que o texto promete', () => {
    const c = nova()
    let ve = veAgente(c)
    expect(ve(480, 480)).toBe(true)
    // Atrás da coluna, em linha com o Agente.
    expect(ve(460, 120)).toBe(false)
    expect(ve(...MONSTRO)).toBe(false)

    let n = 0
    c.paredes = usarPorta(c.paredes, 'treino-porta', () => `n${n++}`, 24)
    expect(passosFeitos(c)).toEqual(['porta'])
    ve = veAgente(c)
    expect(ve(...MONSTRO)).toBe(true)
    expect(ve(600, 500)).toBe(false)

    Object.assign(c.tokens[0], { x: 680, y: 440 })
    expect(passosFeitos(c)).toEqual(['porta', 'andar'])
    ve = veAgente(c)
    expect(ve(600, 500)).toBe(true)
    expect(ve(120, 120)).toBe(false)

    c.escuro = true
    expect(passosFeitos(c)).toEqual(['porta', 'andar', 'escuro'])
    ve = veAgente(c)
    expect(ve(840, 220)).toBe(true)
    expect(ve(1000, 520)).toBe(false)
    expect(PASSOS_TREINO.map((p) => p.id).slice(0, 3)).toEqual(passosFeitos(c))
  })
})
