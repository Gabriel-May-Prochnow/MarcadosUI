// Prepara as imagens da mesa: confere, reduz as grandes demais (celulares não abrem) e calcula o hash.

import { LIMITE_IMAGEM, TIPOS_IMAGEM } from './protocolo'

export interface ImagemPronta {
  hash: string
  blob: Blob
  largura: number
  altura: number
}

export const LADO_MAPA = 4096
export const LADO_TOKEN = 512
/** Pistas e documentos: dá para ler o texto. */
export const LADO_IMAGEM = 2560
const BYTES_SEM_REDUZIR = 6 * 1024 * 1024

export async function prepararImagem(arquivo: Blob, lado: number): Promise<ImagemPronta> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(arquivo)
  } catch {
    throw new Error('Este arquivo não é uma imagem que o navegador consiga abrir. Use PNG, JPG ou WebP.')
  }
  const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height))
  const largura = Math.max(1, Math.round(bitmap.width * escala))
  const altura = Math.max(1, Math.round(bitmap.height * escala))
  let blob = arquivo
  const aceito = (TIPOS_IMAGEM as readonly string[]).includes(arquivo.type)
  if (escala < 1 || !aceito || arquivo.size > BYTES_SEM_REDUZIR) {
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, largura, altura)
    // Navegador sem WebP devolve PNG, que também serve.
    const novo = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.88))
    if (!novo) throw new Error('Não foi possível preparar a imagem.')
    blob = novo
  }
  bitmap.close()
  if (blob.size > LIMITE_IMAGEM) throw new Error('A imagem é grande demais. Use uma de até 25 MB.')
  const resumo = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const hash = [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { hash, blob, largura, altura }
}

/** A imagem tem fundo transparente? Olha uma versão pequena; cantos só arredondados não contam. */
export async function temTransparencia(blob: Blob): Promise<boolean> {
  if (blob.type === 'image/jpeg') return false
  const lado = 48
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bitmap, 0, 0, lado, lado)
  bitmap.close()
  const { data } = g.getImageData(0, 0, lado, lado)
  let vazios = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) vazios++
  return vazios > lado * lado * 0.03
}
