import { describe, expect, it } from 'vitest'
import { casoParaJogadores, casoSchema, lugarLivre, mudarCaso, novoCaso, type Caso, type MudancaQuadro } from './casos'

const criar = (id: string, x = 0): MudancaQuadro => ({ como: 'criar', id, tipo: 'nota', titulo: '', texto: id, x, y: 0 })
const fazer = (c: Caso, quem: string | null, ...ms: MudancaQuadro[]) => ms.reduce((c, m) => mudarCaso(c, m, quem)!, c)
const base = () => {
  const c = fazer(novoCaso('c', 'Caso'), null, criar('a'), criar('b'), criar('s'), { como: 'ligar', id: 'f', de: 'a', ate: 'b' }, { como: 'ligar', id: 'g', de: 'a', ate: 's' })
  return { ...c, cartoes: c.cartoes.map((k) => ({ ...k, oculto: k.id === 's' })) }
}

describe('quadro do caso', () => {
  it('cria, move, escreve, marca, liga e corta', () => {
    const c = fazer(base(), null, { como: 'mover', id: 'a', x: 9, y: 8 }, { como: 'escrever', id: 'a', tipo: 'pessoa', titulo: 'Zé', texto: '' }, { como: 'marcar', id: 'a', feito: true }, { como: 'escreverFio', id: 'f', texto: 'irmãos' })
    expect(c.cartoes.at(-1)).toMatchObject({ id: 'a', x: 9, y: 8, titulo: 'Zé', tipo: 'pessoa', feito: true })
    expect(c.fios[0].texto).toBe('irmãos')
    expect(mudarCaso(c, { como: 'cortar', id: 'f' }, null)!.fios.map((f) => f.id)).toEqual(['g'])
    expect(casoSchema.parse(c)).toEqual(c)
  })
  it('não liga duas vezes, nem um cartão a ele mesmo', () => {
    for (const [de, ate] of [['b', 'a'], ['a', 'a'], ['a', 'x']]) expect(mudarCaso(base(), { como: 'ligar', id: 'n', de, ate }, null)).toBeNull()
    expect(mudarCaso(base(), criar('a'), null)).toBeNull()
  })
  it('apagar um cartão leva os fios dele', () => expect(mudarCaso(base(), { como: 'apagar', id: 'a' }, null)!.fios).toEqual([]))
  it('o jogador não vê nem mexe no escondido, e só apaga o que escreveu', () => {
    const c = base()
    const dele = casoParaJogadores(c)
    expect([dele.cartoes.map((k) => k.id), dele.fios.map((f) => f.id)]).toEqual([['a', 'b'], ['f']])
    for (const m of [{ como: 'mover', id: 's', x: 1, y: 1 }, { como: 'ligar', id: 'n', de: 'b', ate: 's' }, { como: 'cortar', id: 'g' }, { como: 'apagar', id: 'a' }] as MudancaQuadro[]) expect(mudarCaso(c, m, 'Bia')).toBeNull()
    const com = mudarCaso(c, criar('d'), 'Bia')!
    expect(com.cartoes.at(-1)!.autor).toBe('Bia')
    expect([mudarCaso(com, { como: 'apagar', id: 'd' }, 'Lia'), mudarCaso(com, { como: 'apagar', id: 'd' }, 'Bia')!.cartoes.length]).toEqual([null, 3])
  })
  it('acha lugar sem ficar em cima de outro', () => {
    let c = novoCaso('c', '')
    for (let i = 0; i < 30; i++) {
      const p = lugarLivre(c)
      expect(c.cartoes.some((k) => Math.abs(k.x - p.x) < 220 && Math.abs(k.y - p.y) < 200)).toBe(false)
      c = mudarCaso(c, { ...criar(`k${i}`), ...p } as MudancaQuadro, null)!
    }
  })
})
