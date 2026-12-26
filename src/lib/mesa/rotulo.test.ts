import { describe, expect, it } from 'vitest'
import { lugarDoRotulo } from './rotulo'

const tela = { largura: 360, altura: 640 }
const rotulo = { largura: 116, altura: 50 }

describe('rótulo da distância', () => {
  it('no toque, em qualquer ponto da tela, cabe inteiro e não fica sob o dedo', () => {
    for (let px = 0; px <= tela.largura; px += 10)
      for (let py = 0; py <= tela.altura; py += 10) {
        const { x, y } = lugarDoRotulo({ x: px, y: py }, rotulo, tela, true)
        const onde = `${px},${py}`
        expect(x >= 0 && y >= 0 && x + rotulo.largura <= tela.largura && y + rotulo.altura <= tela.altura, onde).toBe(true)
        // O dedo cobre uns 40 px em volta do ponto e tudo que está logo abaixo dele.
        const longeX = Math.max(x - px, px - (x + rotulo.largura))
        expect(longeX >= 40 || py - (y + rotulo.altura) >= 40, onde).toBe(true)
      }
  })

  it('com o mouse fica ao lado da ponta e não passa da borda', () => {
    expect(lugarDoRotulo({ x: 100, y: 300 }, rotulo, tela, false)).toEqual({ x: 111, y: 235 })
    expect(lugarDoRotulo({ x: 350, y: 300 }, rotulo, tela, false).x).toBe(236)
  })

  it('com a ponta fora da tela, o rótulo sai junto', () => {
    expect(lugarDoRotulo({ x: 900, y: 300 }, rotulo, tela, true).x).toBeGreaterThan(tela.largura)
  })
})
