import { describe, expect, it } from 'vitest'
import { criarAgente } from './agentes'
import { calcular } from './calculos'
import { novoItem, type Item } from './esquema'
import { acabou, gastarUma, restaMunicao, textoRestante } from './municao'

const municao = (name: string, resto: Partial<Item> = {}): Item => ({ ...novoItem(), kind: 'municao', name, ...resto })

describe('munição por pacotes', () => {
  it('cada tipo dura o que diz o livro', () => {
    expect(['Balas curtas', 'Balas longas', 'Cartuchos', 'Combustível', 'Flechas', 'Foguete'].map((n) => textoRestante(municao(n)))).toEqual([
      '2 cenas', '1 cena', '1 cena', '1 cena', '1 missão', '1 disparo',
    ])
  })

  it('gasta uma cena por vez, abre o pacote seguinte e guarda o último vazio', () => {
    const m = municao('Balas curtas', { qty: 2 })
    const restos = []
    for (let i = 0; i < 4; i++) {
      Object.assign(m, gastarUma(m))
      restos.push([m.qty, m.packSpent, restaMunicao(m)])
    }
    expect(restos).toEqual([[2, 1, 3], [1, 0, 2], [1, 1, 1], [1, 2, 0]])
    expect([acabou(m), textoRestante(m)]).toEqual([true, 'acabou'])
  })

  it('a duração escrita na ficha vence', () => {
    expect(textoRestante(municao('Balas longas', { packUses: 3, packSpent: 1 }))).toBe('2 cenas')
  })

  it('o pacote vazio não pesa na carga', () => {
    const a = criarAgente()
    a.inventory.items = [municao('Cartuchos', { spaces: 1, qty: 2 })]
    expect(calcular(a).cargaAtual).toBe(2)
    a.inventory.items = [municao('Cartuchos', { spaces: 1, packSpent: 1 })]
    expect(calcular(a).cargaAtual).toBe(0)
  })
})
