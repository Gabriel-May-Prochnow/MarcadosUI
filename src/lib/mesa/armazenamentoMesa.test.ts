import { expect, it } from 'vitest'
import { comItem, type ItemBiblioteca } from './armazenamentoMesa'

const item = (nome: string, hash = nome): ItemBiblioteca => ({ nome, hash, tipo: 'token', largura: 1, altura: 1 })

it('o item novo entra no lugar certo da lista, sem repetir', () => {
  const nomes = ['Zumbi 10', 'Água', 'zumbi 2', 'Bruxa', 'Zumbi 2']
  const lista = nomes.reduce<ItemBiblioteca[]>((l, n) => comItem(l, item(n)), [])
  expect(lista.map((i) => i.nome)).toEqual(['Água', 'Bruxa', 'zumbi 2', 'Zumbi 2', 'Zumbi 10'])
  expect(comItem(lista, item('Aranha', 'Bruxa')).map((i) => i.nome)).toEqual(['Água', 'Aranha', 'zumbi 2', 'Zumbi 2', 'Zumbi 10'])
})
