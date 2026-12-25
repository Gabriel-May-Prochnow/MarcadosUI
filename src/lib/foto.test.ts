import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { agenteSchema } from './esquema'
import { arrastarFoto, estiloDaFoto, FOCO_PADRAO, posicaoDaFoto } from './foto'
import { gerarJsonExportacao, lerJson } from './importacao'

const foto = { largura: 320, altura: 320 }
const cartao = { largura: 400, altura: 200 }

describe('enquadramento da foto', () => {
  it('ficha antiga fica como estava; valor estragado não impede de abrir', () => {
    expect(agenteSchema.parse({}).info.photoFocus).toBeNull()
    expect(agenteSchema.parse({ info: { photoFocus: { x: 900 } } }).info.photoFocus).toBeNull()
    expect(posicaoDaFoto(null)).toBeUndefined()
    expect(estiloDaFoto(null)).toContain('50% 25%')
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

  it('com zoom, também anda para os lados', () => {
    expect(arrastarFoto({ x: 50, y: 50, zoom: 2 }, -100, 0, foto, cartao).x).toBe(75)
  })
})
