import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { agenteSchema } from './esquema'
import { arrastarFoto, escalaDaFoto, FOCO_PADRAO, posicaoDaFoto } from './foto'
import { gerarJsonExportacao, lerJson } from './importacao'

const foto = { largura: 320, altura: 320 }
const cartao = { largura: 400, altura: 200 }

describe('enquadramento da foto', () => {
  it('ficha antiga fica como estava; valor estragado não impede de abrir', () => {
    expect(agenteSchema.parse({}).info.photoFocus).toBeNull()
    expect(agenteSchema.parse({ info: { photoFocus: { x: 900 } } }).info.photoFocus).toBeNull()
    expect(posicaoDaFoto(null)).toBeUndefined()
  })

  it('vai junto no arquivo da ficha', () => {
    const photoFocus = { x: 40, y: 70, zoom: 1.5 }
    const r = lerJson(gerarJsonExportacao([criarAgente({ info: { photoFocus } })]), 'a.json')
    expect(r.agentes[0].info.photoFocus).toEqual(photoFocus)
  })

  it('arrastar para cima mostra a parte de baixo, sem passar da borda', () => {
    // Foto quadrada num cartão 2:1: sobram 200 px na altura e nada na largura.
    expect(arrastarFoto(FOCO_PADRAO, 30, -50, foto, cartao)).toEqual({ x: 50, y: 50, zoom: 1 })
    expect(arrastarFoto(FOCO_PADRAO, 0, -900, foto, cartao).y).toBe(100)
    expect(arrastarFoto(FOCO_PADRAO, 0, 900, foto, cartao).y).toBe(0)
  })

  it('afastar vai até a foto inteira caber, em qualquer moldura', () => {
    expect(escalaDaFoto(1, foto, cartao)).toBe(1.25)
    expect(escalaDaFoto(0, foto, cartao)).toBe(0.625) // 200 px de altura: a do cartão
    expect(escalaDaFoto(0.5, foto, cartao)).toBeCloseTo(0.9375)
    expect(escalaDaFoto(0, { largura: 200, altura: 400 }, { largura: 300, altura: 200 })).toBe(0.5)
  })

  it('afastada, a foto acompanha o dedo e não sai da moldura', () => {
    expect(arrastarFoto({ x: 50, y: 50, zoom: 0 }, 50, 30, foto, cartao)).toEqual({ x: 75, y: 50, zoom: 0 })
    expect(arrastarFoto({ x: 50, y: 50, zoom: 0 }, 900, 0, foto, cartao).x).toBe(100)
  })

  it('com zoom, também anda para os lados', () => {
    expect(arrastarFoto({ x: 50, y: 50, zoom: 2 }, -100, 0, foto, cartao).x).toBe(75)
  })
})
