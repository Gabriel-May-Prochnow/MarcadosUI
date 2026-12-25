import { describe, expect, it } from 'vitest'
import { cabecalhoPedaco, lugarDoPedaco, ReceptorPedacos, retangulosDoPedaco, sobraDe } from './pedacos'

const pedaco = { largura: 100, altura: 60, celula: 8, coluna: 1, linha: 0, colunas: 3, linhas: 2, celulas: '110001' }
const cabecalho = { serie: 3, tipo: 'image/webp' as const, tamanho: 4, pedaco }

describe('pedaço do mapa', () => {
  it('a imagem leva uma margem, sem sair do mapa', () => {
    expect(lugarDoPedaco(pedaco)).toEqual({ x: 3, y: 0, l: 34, a: 21 })
  })

  it('pinta só as células que valem', () => {
    expect(retangulosDoPedaco(pedaco, 0)).toEqual([{ x: 8, y: 0, l: 16, a: 8 }, { x: 24, y: 8, l: 8, a: 8 }])
    expect(sobraDe(32)).toBe(4)
  })

  it('recusa cabeçalho que não fecha', () => {
    expect(cabecalhoPedaco.safeParse(cabecalho).success).toBe(true)
    for (const p of [{ celulas: '11' }, { coluna: 12 }, { linha: 9 }, { colunas: 17 }, { celulas: '11x001' }]) expect(cabecalhoPedaco.safeParse({ ...cabecalho, pedaco: { ...pedaco, ...p } }).success).toBe(false)
  })
})

describe('receptor', () => {
  it('separa os pedaços das outras imagens', async () => {
    const [meus, outros]: [string[], unknown[]] = [[], []]
    const r = new ReceptorPedacos((c, b) => void b.text().then((t) => meus.push(`${c.serie}:${t}`)), { receber: (d) => outros.push(d) })
    const bytes = (t: string) => new TextEncoder().encode(t).buffer
    r.receber(JSON.stringify(cabecalho))
    r.receber(bytes('ab'))
    r.receber(bytes('cd'))
    r.receber('{"imagem":"x"}')
    r.receber(bytes('zz'))
    // Passou do tamanho anunciado: descarta.
    r.receber(JSON.stringify(cabecalho))
    r.receber(bytes('abcde'))
    await new Promise((ok) => setTimeout(ok, 10))
    expect(meus).toEqual(['3:abcd'])
    expect(outros).toHaveLength(2)
  })
})
