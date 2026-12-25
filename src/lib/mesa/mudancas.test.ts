import { describe, expect, it } from 'vitest'
import { aplicarMudancas, diferencas, juntarMudancas } from './mudancas'

const ficha = () => ({
  resources: { pv: { current: 20, maxOverride: null }, san: { current: 10 } },
  conditions: { dying: false, active: ['caido', 'cego'] },
  inventory: { items: [{ id: 'a', nome: 'Faca', uses: 1 }, { id: 'b', nome: 'Corda', uses: 1 }] },
  marcas: [true, false, false],
})
type Ficha = ReturnType<typeof ficha>
const mudar = (fazer: (f: Ficha) => void, base = ficha()) => {
  const depois = structuredClone(base)
  fazer(depois)
  return { depois, mudancas: diferencas(base, depois) }
}

describe('mudanças feitas sem internet', () => {
  it('guarda só o que mudou, e aplicar chega ao mesmo resultado', () => {
    const { depois, mudancas } = mudar((f) => {
      f.resources.pv.current = 5
      f.conditions.active = ['cego', 'sangrando']
      f.inventory.items = [{ id: 'b', nome: 'Corda', uses: 3 }, { id: 'c', nome: 'Tocha', uses: 1 }]
      f.marcas = [true, true, false]
    })
    expect(mudancas).toHaveLength(7)
    const f = ficha()
    aplicarMudancas(f, mudancas)
    expect(f).toEqual(depois)
    expect(diferencas(depois, structuredClone(depois))).toEqual([])
  })

  it('não desfaz o que o jogador mudou no resto da ficha', () => {
    const { mudancas } = mudar((f) => {
      f.resources.pv.current = 5
      f.conditions.active.push('sangrando')
      f.inventory.items[0].uses = 0
    })
    const { depois: doJogador } = mudar((f) => {
      f.resources.san.current = 3
      f.conditions.active = ['caido', 'surdo']
      f.inventory.items.push({ id: 'z', nome: 'Rádio', uses: 1 })
    })
    aplicarMudancas(doJogador, mudancas)
    expect(doJogador.resources).toEqual({ pv: { current: 5, maxOverride: null }, san: { current: 3 } })
    expect(doJogador.conditions.active).toEqual(['caido', 'surdo', 'sangrando'])
    expect(doJogador.inventory.items.map((i) => [i.id, i.uses])).toEqual([['a', 0], ['b', 1], ['z', 1]])
  })

  it('item que o jogador apagou não volta pela metade', () => {
    const { mudancas } = mudar((f) => (f.inventory.items[0].uses = 0))
    const { depois } = mudar((f) => f.inventory.items.shift())
    aplicarMudancas(depois, mudancas)
    expect(depois.inventory.items.map((i) => i.id)).toEqual(['b'])
  })

  it('cria o que falta no JSON antigo', () => {
    const f: Record<string, unknown> = {}
    aplicarMudancas(f, [{ caminho: ['resources', 'pv', 'current'], valor: 3 }, { caminho: ['conditions', 'active', '=cego'], valor: 'cego' }])
    expect(f).toEqual({ resources: { pv: { current: 3 } }, conditions: { active: ['cego'] } })
  })

  it('juntar em partes dá o mesmo que tudo de uma vez', () => {
    const passos: ((f: Ficha) => void)[] = [
      (f) => (f.resources.pv.current = 9),
      (f) => f.inventory.items.push({ id: 'c', nome: 'Tocha', uses: 1 }),
      (f) => (f.inventory.items[2].uses = 5),
      (f) => (f.conditions.active = []),
      (f) => f.inventory.items.pop(),
      (f) => f.inventory.items.push({ id: 'c', nome: 'Tocha nova', uses: 2 }),
      (f) => ((f.resources.pv.current = 4), (f.conditions.active = ['cego'])),
    ]
    let atual = ficha()
    let juntas = diferencas(atual, atual)
    for (const p of passos) {
      const { depois, mudancas } = mudar(p, atual)
      juntas = juntarMudancas(juntas, mudancas)
      atual = depois
      const f = ficha()
      aplicarMudancas(f, juntas)
      expect(f).toEqual(atual)
    }
  })
})
