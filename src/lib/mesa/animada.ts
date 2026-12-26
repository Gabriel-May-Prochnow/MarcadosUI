// Descobre, pelos bytes, se uma imagem se mexe. O navegador não conta: ele só abre o primeiro quadro.

import { TIPO_GIF } from './protocolo'

export type TipoAnimado = typeof TIPO_GIF | 'image/webp' | 'image/png'

const texto = (b: Uint8Array, em: number, tamanho: number) => String.fromCharCode(...b.subarray(em, em + tamanho))

/** O formato, se a imagem tem mais de um quadro; null = parada ou de outro formato. */
export function tipoAnimado(b: Uint8Array): TipoAnimado | null {
  if (/^GIF8[79]a$/.test(texto(b, 0, 6))) return gifAnimado(b) ? TIPO_GIF : null
  if (texto(b, 0, 4) === 'RIFF' && texto(b, 8, 4) === 'WEBP') return texto(b, 12, 4) === 'VP8X' && b[20] & 2 ? 'image/webp' : null
  if (texto(b, 0, 8) === '\x89PNG\r\n\x1a\n') return pngAnimado(b) ? 'image/png' : null
  return null
}

const tabelaDeCores = (marcas: number) => (marcas & 0x80 ? 3 << ((marcas & 7) + 1) : 0)

/** Conta os quadros até o segundo. */
function gifAnimado(b: Uint8Array): boolean {
  let i = 13 + tabelaDeCores(b[10])
  const pularBlocos = () => {
    while (i < b.length && b[i]) i += b[i] + 1
    i++
  }
  let quadros = 0
  while (i < b.length) {
    if (b[i] === 0x21) {
      i += 2
      pularBlocos()
    } else if (b[i] === 0x2c) {
      if (++quadros > 1) return true
      i += 11 + tabelaDeCores(b[i + 9])
      pularBlocos()
    } else return false
  }
  return false
}

/** O PNG animado avisa num bloco próprio, antes da imagem. */
function pngAnimado(b: Uint8Array): boolean {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  for (let i = 8; i + 8 <= b.length; i += v.getUint32(i) + 12) {
    const bloco = texto(b, i + 4, 4)
    if (bloco === 'acTL') return true
    if (bloco === 'IDAT') return false
  }
  return false
}
