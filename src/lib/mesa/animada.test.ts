import { describe, expect, it } from 'vitest'
import { tipoAnimado } from './animada'
import { cenaVazia, vaiInteiro } from './cena'
import { lerCopia, montarCopia } from './copia'
import { ReceptorImagens } from './protocolo'

// Quadrados de 4 × 4 pontos: os animados têm um quadro vermelho e um azul.
const ANIMADAS = {
  'image/gif': 'R0lGODlhBAAEAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAABAAEAAAICQABCBxIsCCAgAAh+QQBFAABACwAAAAABAAEAIEAAP8AAAAAAAAAAAAICQABCBxIsCCAgAA7',
  'image/webp': 'UklGRsQAAABXRUJQVlA4WAoAAAACAAAAAwAAAwAAQU5JTQYAAAAAAAAAAABBTk1GSgAAAAAAAAAAAAMAAAMAAMgAAAJWUDggMgAAADABAJ0BKgQABAABQCYloAADcAD+8ut///mwP/bz/wR6Af//0uD//pcH//S4P/SkAAAAQU5NRkYAAAAAAAAAAAADAAADAADIAAAAVlA4IC4AAAA0AQCdASoEAAQAAAAmJaAAA3AA/vtV4///S4P/+lwf/9Lg/9Lg//rV5Vesq6AA',
  'image/png': 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAAEAAAABAAAAAAAAAAAAAEABQAAXC5E3AAAABBJREFUeJxj/M+AAEwMRHEAM9EBBzqEPrgAAAAaZmNUTAAAAAEAAAAEAAAABAAAAAAAAAAAAAEABQAAx12uCAAAABhmZEFUAAAAAnicY2Rg+M8AA0wMSAA3BwAx0wEHhrHizAAAAABJRU5ErkJggg==',
}
const PARADAS = {
  gif: 'R0lGODdhBAAEAIEAAP8AAAAAAAAAAAAAACwAAAAABAAEAAAICQABCBxIsCCAgAA7',
  webp: 'UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoEAAQAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=',
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP8z4AATAxEcQAz0QEHOoQ+uAAAAABJRU5ErkJggg==',
}
const bytes = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'))

describe('imagem animada', () => {
  it.each(Object.entries(ANIMADAS))('reconhece %s', (tipo, b64) => expect(tipoAnimado(bytes(b64))).toBe(tipo))
  it.each(Object.entries(PARADAS))('%s de um quadro só é parada', (_, b64) => expect(tipoAnimado(bytes(b64))).toBeNull())

  it('arquivo cortado ou de outro formato não trava', () => {
    for (const b64 of [...Object.values(ANIMADAS), ...Object.values(PARADAS)]) {
      const b = bytes(b64)
      for (let n = 0; n < b.length; n++) expect(() => tipoAnimado(b.subarray(0, n))).not.toThrow()
    }
    expect(tipoAnimado(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
  })

  it('só o mapa parado vai em pedaços', () => {
    const mapa = { imagem: 'a'.repeat(64), largura: 5, altura: 5, video: false }
    expect([null, mapa, { ...mapa, video: true }, { ...mapa, animada: true }].map(vaiInteiro)).toEqual([false, false, true, true])
  })

  it('o GIF chega ao jogador e volta da cópia de segurança', async () => {
    const imagem = 'a'.repeat(64)
    const gif = bytes(ANIMADAS['image/gif'])
    const chegou: string[] = []
    const receptor = new ReceptorImagens((c) => chegou.push(c.tipo))
    receptor.receber(JSON.stringify({ imagem, tipo: 'image/gif', tamanho: gif.length }))
    receptor.receber(gif.slice().buffer)
    expect(chegou).toEqual(['image/gif'])

    const cena = { ...cenaVazia(), mapa: { imagem, largura: 4, altura: 4, video: false, animada: true } }
    const item = { hash: imagem, nome: 'Rio', tipo: 'mapa' as const, largura: 4, altura: 4, animada: true }
    const lida = await lerCopia(montarCopia({ cenas: [{ nome: 'Rio', cena }], imagens: [{ ...item, blob: new Blob([gif], { type: 'image/gif' }) }] }))
    expect(lida.cenas[0].cena).toEqual(cena)
    expect(lida.imagens[0]).toMatchObject(item)
    expect(lida.imagens[0].blob.type).toBe('image/gif')
  })
})
