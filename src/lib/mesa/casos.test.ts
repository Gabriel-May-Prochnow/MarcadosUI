import { describe, expect, it } from 'vitest'
import { casoParaJogadores, casoSchema, criarCartao, inversa, lugarLivre, mudancaSchema, mudarCaso, novoCaso, type Caso, type MudancaQuadro } from './casos'

const criar = (id: string, x = 0) => criarCartao(id, 'nota', { texto: id, x, y: 0 })
const fazer = (c: Caso, quem: string | null, ...ms: MudancaQuadro[]) => ms.reduce((c, m) => mudarCaso(c, m, quem)!, c)
const base = () => {
  const c = fazer(novoCaso('c', 'Caso'), null, criar('a'), criar('b'), criar('s'), { como: 'ligar', id: 'f', de: 'a', ate: 'b' }, { como: 'ligar', id: 'g', de: 'a', ate: 's' })
  return { ...c, cartoes: c.cartoes.map((k) => ({ ...k, oculto: k.id === 's' })) }
}

describe('quadro do caso', () => {
  it('cria, move, escreve, marca, liga e corta', () => {
    const c = fazer(base(), null, { como: 'mover', id: 'a', x: 9, y: 8 }, { como: 'escrever', id: 'a', tipo: 'pessoa', titulo: 'Zé', texto: '' }, { como: 'marcar', id: 'a', feito: true }, { como: 'escreverFio', id: 'f', texto: 'irmãos' })
    expect(c.cartoes[0]).toMatchObject({ id: 'a', x: 9, y: 8, titulo: 'Zé', tipo: 'pessoa', feito: true })
    expect(c.fios[0].texto).toBe('irmãos')
    expect(mudarCaso(c, { como: 'cortar', id: 'f' }, null)!.fios.map((f) => f.id)).toEqual(['g'])
    expect(casoSchema.parse(c)).toEqual(c)
  })
  it('não liga duas vezes, nem um cartão a ele mesmo', () => {
    for (const [de, ate] of [['b', 'a'], ['a', 'a'], ['a', 'x']]) expect(mudarCaso(base(), { como: 'ligar', id: 'n', de, ate }, null)).toBeNull()
    expect(mudarCaso(base(), criar('a'), null)).toBeNull()
  })
  it('apagar um cartão leva os fios dele', () => expect(mudarCaso(base(), { como: 'apagar', id: 'a' }, null)!.fios).toEqual([]))
  it('o jogador não vê, não mexe nem cria escondidos; no resto, faz tudo', () => {
    const c = base()
    const dele = casoParaJogadores(c)
    expect([dele.cartoes.map((k) => k.id), dele.fios.map((f) => f.id)]).toEqual([['a', 'b'], ['f']])
    for (const m of [{ como: 'mover', id: 's', x: 1, y: 1 }, { como: 'ligar', id: 'n', de: 'b', ate: 's' }, { como: 'cortar', id: 'g' }, { como: 'esconder', id: 'a', oculto: true }] as MudancaQuadro[]) expect(mudarCaso(c, m, 'Bia')).toBeNull()
    const com = mudarCaso(c, { ...criar('d'), oculto: true }, 'Bia')!
    expect(com.cartoes.at(-1)).toMatchObject({ autor: 'Bia', oculto: false })
    for (const id of ['a', 'd']) expect(mudarCaso(com, { como: 'apagar', id }, 'Lia')!.cartoes).toHaveLength(3)
  })
  it('o trancado não se mexe até ser destrancado', () => {
    const c = fazer(base(), null, { como: 'estilo', id: 'a', estilo: { preso: true } })
    for (const m of [{ como: 'mover', id: 'a', x: 1, y: 1 }, { como: 'apagar', id: 'a' }, { como: 'estilo', id: 'a', estilo: { largura: 300 } }] as MudancaQuadro[]) expect(mudarCaso(c, m, null)).toBeNull()
    expect(mudarCaso(c, { como: 'estilo', id: 'a', estilo: { preso: false } }, 'Bia')!.cartoes[0].preso).toBe(false)
  })
  it('desfazer volta exatamente ao que era, para toda mudança', () => {
    const c = fazer(base(), null, { como: 'escreverFio', id: 'f', texto: 'irmãos' })
    const mudancas: MudancaQuadro[] = [
      criar('n'),
      { como: 'mover', id: 'a', x: 9, y: 9 },
      { como: 'escrever', id: 'a', tipo: 'pessoa', titulo: 't', texto: 'x' },
      { como: 'estilo', id: 'a', estilo: { largura: 400, cor: 'azul', x: 5, preso: true } },
      { como: 'imagem', id: 'a', imagem: 'a'.repeat(64) },
      { como: 'ordem', id: 'a', lugar: 2 },
      { como: 'marcar', id: 'a', feito: true },
      { como: 'esconder', id: 's', oculto: false },
      { como: 'apagar', id: 'a' },
      { como: 'apagar', id: 's' },
      { como: 'ligar', id: 'n', de: 'b', ate: 's' },
      { como: 'escreverFio', id: 'f', texto: 'x' },
      { como: 'cortar', id: 'f' },
    ]
    const porId = (c: Caso) => ({ ...c, fios: c.fios.toSorted((a, b) => a.id.localeCompare(b.id)) })
    for (const m of mudancas) {
      expect(mudancaSchema.parse(m)).toEqual(m)
      expect(porId(fazer(c, null, m, ...inversa(c, m))), m.como).toEqual(porId(c))
    }
  })
  it('quadro guardado antes das novidades abre igual', () => {
    const antigo = { id: 'c', nome: 'Velho', cartoes: [{ id: 'a', tipo: 'nota', titulo: '', texto: 'x', imagem: null, x: 1, y: 2, oculto: false, feito: false, autor: '' }], fios: [] }
    expect(casoSchema.parse(antigo).cartoes[0]).toMatchObject({ largura: 220, altura: null, giro: null, cor: '', letra: 16, preso: false })
  })
  it('acha lugar sem ficar em cima de outro', () => {
    let c = novoCaso('c', '')
    for (let i = 0; i < 30; i++) {
      const p = lugarLivre(c)
      expect(c.cartoes.some((k) => Math.abs(k.x - p.x) < 220 && Math.abs(k.y - p.y) < 180)).toBe(false)
      c = mudarCaso(c, { ...criar(`k${i}`), ...p } as MudancaQuadro, null)!
    }
  })
})
