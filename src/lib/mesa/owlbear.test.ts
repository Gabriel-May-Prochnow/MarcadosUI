import { deflateRawSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { cenaSchema } from './cena'
import { lerOwlbear, metrosDaEscala, type ImagemPosta } from './owlbear'
import { abrirZip } from './zip'

/** ZIP mínimo, como o do Owlbear. `aberto` mente o tamanho no índice. */
function zipar(itens: Record<string, string | Uint8Array>, { comprimir = true, aberto }: { comprimir?: boolean; aberto?: number } = {}): Blob {
  const partes: Uint8Array[] = []
  const indice: Uint8Array[] = []
  let onde = 0
  for (const [nome, dado] of Object.entries(itens)) {
    const bruto = typeof dado === 'string' ? new TextEncoder().encode(dado) : dado
    const dados = comprimir ? new Uint8Array(deflateRawSync(bruto)) : bruto
    const n = new TextEncoder().encode(nome)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(26, n.length, true)
    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(10, comprimir ? 8 : 0, true)
    c.setUint32(20, dados.length, true)
    c.setUint32(24, aberto ?? bruto.length, true)
    c.setUint16(28, n.length, true)
    c.setUint32(42, onde, true)
    partes.push(new Uint8Array(local.buffer), n, dados)
    indice.push(new Uint8Array(c.buffer), n)
    onde += 30 + n.length + dados.length
  }
  const fim = new DataView(new ArrayBuffer(22))
  fim.setUint32(0, 0x06054b50, true)
  fim.setUint16(10, Object.keys(itens).length, true)
  fim.setUint32(12, indice.reduce((s, p) => s + p.length, 0), true)
  fim.setUint32(16, onde, true)
  return new Blob([...partes, ...indice, new Uint8Array(fim.buffer)] as BlobPart[])
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const imagem = (id: string, lista: string, width: number, height: number, dpi: number, mais = {}) => ({
  id,
  name: id,
  path: `images/${lista}/${id}`,
  type: 'IMAGE',
  metadata: { image: { url: `assets/images/items/${id}.png`, mime: 'image/png', width, height }, grid: { dpi, offset: lista === 'maps' ? { x: 0, y: 0 } : { x: width / 2, y: height / 2 } }, scale: { x: 1, y: 1 }, ...mais },
})
const peca = (id: string, layer: string, de: ReturnType<typeof imagem>, x: number, y: number, mais = {}) => ({ id, type: 'IMAGE', layer, name: id, image: de.metadata.image, grid: de.metadata.grid, position: { x, y }, rotation: 0, scale: { x: 1, y: 1 }, visible: true, locked: false, zIndex: 1, ...mais })

const mansao = imagem('mansao', 'maps', 1400, 700, 70)
const zumbi = imagem('zumbi', 'characters', 300, 300, 300)
const ogro = imagem('ogro', 'characters', 300, 300, 100)
const mesa = imagem('mesa', 'props', 200, 100, 100)

function arquivo(itens: Record<string, unknown>, doc: Record<string, unknown> = {}, extras: Record<string, unknown> = {}) {
  const cena = { grid: { dpi: 150, type: 'SQUARE', scale: '1.5m' }, fog: { filled: false }, items: itens, ...doc }
  return zipar({
    'manifest.json': JSON.stringify({ version: 1, assets: { mansao, zumbi, ogro, mesa, c1: { name: 'Mansão Scene', path: 'scenes/c1', type: 'SCENE', metadata: { doc: 'assets/docs/scenes/c1.json', thumbnail: '' } }, ...extras } }),
    'assets/docs/scenes/c1.json': JSON.stringify(cena),
    ...Object.fromEntries(['mansao', 'zumbi', 'ogro', 'mesa'].map((n) => [`assets/images/items/${n}.png`, PNG])),
  })
}

const HASH = (n: number) => n.toString(16).padStart(64, '0')
async function montar(blob: Blob, sem: string[] = []) {
  const b = await lerOwlbear(blob)
  const hashes = new Map<string, ImagemPosta>(b.itens.filter((i) => !sem.includes(i.nome)).map((i, n) => [i.id, { hash: HASH(n) }]))
  let n = 0
  const cena = b.cenas[0].montar(hashes, () => `id${n++}`)
  expect(cenaSchema.safeParse(cena).error).toBeUndefined()
  return { b, cena, token: (nome: string) => cena.tokens.find((t) => t.nome === nome)! }
}

describe('biblioteca do Owlbear', () => {
  it('separa por lista, com pasta e tamanho', async () => {
    const { itens, cenas, comDefeito } = await lerOwlbear(arquivo({}, {}, { ruim: { name: 'Quebrado' } }))
    expect(itens.map((i) => [i.nome, i.tipo, i.pasta, i.lado])).toEqual([
      ['mansao', 'mapa', 'Owlbear', undefined],
      ['zumbi', 'token', 'Owlbear: personagens', undefined],
      ['ogro', 'token', 'Owlbear: personagens', 3],
      ['mesa', 'token', 'Owlbear: objetos', 2],
    ])
    expect(cenas.map((c) => c.nome)).toEqual(['Mansão Scene'])
    expect(comDefeito).toEqual(['Quebrado'])
    const blob = await itens[0].abrir()
    expect([blob.type, new Uint8Array(await blob.arrayBuffer())]).toEqual(['image/png', PNG])
  })

  it('a cena vem com o mapa, a grade e os tokens no mesmo quadrado', async () => {
    // Na cena de lá cada quadrado tem 150; no mapa, 70.
    const { cena, token } = await montar(
      arquivo({
        a: peca('mapa', 'MAP', mansao, 0, 0),
        b: peca('b', 'CHARACTER', zumbi, 225, 375, { text: { plainText: 'Zumbi velho' }, visible: false }),
        c: peca('ogro', 'CHARACTER', ogro, 600, 600, { scale: { x: -2, y: 2 }, rotation: -90, locked: true }),
        d: peca('mesa', 'PROP', mesa, 300, 300, { attachedTo: 'ogro' }),
        e: { id: 'e', type: 'CURVE', layer: 'DRAWING' },
      }),
    )
    expect(cena.mapa).toMatchObject({ largura: 1400, altura: 700 })
    expect(cena.grade).toMatchObject({ tipo: 'quadrada', x: 0, y: 0, metros: 1.5 })
    expect(cena.grade.tamanho).toBeCloseTo(70)
    expect(cena.tokens.map((t) => t.nome)).toEqual(['mesa', 'Zumbi velho', 'ogro'])
    const z = token('Zumbi velho')
    expect([z.x / 70, z.y / 70, z.tamanho, z.oculto]).toEqual([expect.closeTo(1.5), expect.closeTo(2.5), 1, true])
    expect(token('ogro')).toMatchObject({ tamanho: 6, viradoH: true, viradoV: false, angulo: 270, fixo: true })
    expect(token('mesa')).toMatchObject({ objeto: true, presoA: token('ogro').id })
    expect(cena.nevoa.ligada).toBe(false)
  })

  it('mapa fora do canto e mapa girado levam a grade e os tokens juntos', async () => {
    const { cena, token } = await montar(
      arquivo({
        a: peca('m1', 'MAP', mansao, -150, 75),
        b: peca('m2', 'MAP', mansao, 0, 1575, { rotation: 90, zIndex: 2 }),
        c: peca('zumbi', 'CHARACTER', zumbi, 75, 225),
      }),
    )
    // m1 vai de -150 a 2850; m2, em pé, de -1500 a 0: o canto do conjunto é -1500, 75.
    expect(cena.mapas[0]).toMatchObject({ giro: 1, largura: 700, altura: 1400 })
    expect(cena.mapa!.x).toBeCloseTo((1350 * 70) / 150)
    expect([token('zumbi').x, token('zumbi').y]).toEqual([expect.closeTo((1575 * 70) / 150), expect.closeTo(70)])
    expect(cena.grade.y).toBeCloseTo(35)
  })

  it('cena sem mapa, com névoa ou com imagem faltando continua de pé', async () => {
    const semMapa = await montar(arquivo({ a: peca('zumbi', 'CHARACTER', zumbi, 90_000, -90_000) }, { fog: { filled: true } }))
    expect(semMapa.cena.mapa).toBeNull()
    expect([semMapa.token('zumbi').x, semMapa.token('zumbi').y]).toEqual([expect.closeTo(70), expect.closeTo(70)])
    expect(semMapa.cena.nevoa).toEqual({ ligada: true, areas: [] })
    const semMesa = await montar(arquivo({ a: peca('mesa', 'PROP', mesa, 0, 0), b: peca('zumbi', 'CHARACTER', zumbi, 0, 0, { attachedTo: 'mesa' }) }), ['mesa'])
    expect(semMesa.cena.tokens.map((t) => [t.nome, t.presoA])).toEqual([['zumbi', null]])
  })

  it('cena com milhares de tokens fica no limite da mesa', async () => {
    const itens = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`t${i}`, peca(`t${i}`, 'CHARACTER', zumbi, i, i)]))
    expect((await montar(arquivo(itens))).cena.tokens).toHaveLength(200)
  })

  it('só busca fora do arquivo as imagens do próprio Owlbear', async () => {
    const busca = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(PNG))
    const de = (url: string) => ({ ...zumbi, metadata: { ...zumbi.metadata, image: { ...zumbi.metadata.image, url } } })
    const { itens } = await lerOwlbear(arquivo({}, {}, { x: de('https://exemplo.com/a.png'), y: de('https://images.owlbear.rodeo.exemplo.com/a.png'), z: de('https://images.owlbear.rodeo/a.png') }))
    await expect(itens.at(-3)!.abrir()).rejects.toThrow('não veio no arquivo')
    await expect(itens.at(-2)!.abrir()).rejects.toThrow('não veio no arquivo')
    expect(busca).not.toHaveBeenCalled()
    expect((await itens.at(-1)!.abrir()).type).toBe('image/png')
    expect(busca).toHaveBeenCalledOnce()
    busca.mockRestore()
  })

  it('outro arquivo é recusado com uma frase que se entende', async () => {
    await expect(lerOwlbear(new Blob(['x'.repeat(50)]))).rejects.toThrow('.ob2')
    await expect(lerOwlbear(zipar({ 'a.txt': 'oi' }))).rejects.toThrow('.ob2')
    await expect(lerOwlbear(zipar({ 'manifest.json': '{"version":9}' }))).rejects.toThrow('ainda não conhece')
    await expect(lerOwlbear(arquivo({}).slice(0, 900))).rejects.toThrow('incompleto')
  })

  it('escala da grade em metros', () => {
    expect(['5ft', '5 ft', '1.5m', '1,5 m', '10 casas', ''].map(metrosDaEscala)).toEqual([1.5, 1.5, 1.5, 1.5, 1.5, 1.5])
    expect(metrosDaEscala('3m')).toBe(3)
  })
})

describe('zip', () => {
  it('abre itens com e sem compressão', async () => {
    for (const comprimir of [true, false]) {
      const zip = (await abrirZip(zipar({ 'a/é.txt': 'olá', 'b.txt': 'b'.repeat(5000) }, { comprimir })))!
      expect(new TextDecoder().decode(await zip.get('a/é.txt')!.ler(100))).toBe('olá')
      expect(await zip.get('b.txt')!.ler(5000)).toHaveLength(5000)
    }
  })

  it('para no limite mesmo que o índice minta', async () => {
    const zip = (await abrirZip(zipar({ a: new Uint8Array(3_000_000) }, { aberto: 10 })))!
    await expect(zip.get('a')!.ler(1_000_000)).rejects.toThrow('grande demais')
  })
})
