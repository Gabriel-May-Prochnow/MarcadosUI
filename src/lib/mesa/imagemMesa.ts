// Prepara as imagens da mesa: confere, reduz as grandes demais (celulares não abrem) e calcula o hash.

import { tipoAnimado, type TipoAnimado } from './animada'
import { LIMITE_IMAGEM, LIMITE_SOM, LIMITE_VIDEO, TIPOS_IMAGEM, TIPOS_SOM, TIPOS_VIDEO } from './protocolo'

export interface ImagemPronta {
  hash: string
  blob: Blob
  largura: number
  altura: number
  video?: boolean
  animada?: boolean
  duracao?: number
}

export const LADO_MAPA = 4096
export const LADO_TOKEN = 512
/** Pistas e documentos: dá para ler o texto. */
export const LADO_IMAGEM = 2560
/** Documento que um jogador manda ao quadro do caso, pela internet dele. */
export const LADO_DOCUMENTO = 2048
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
    const gravar = (tipo: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, 0.88))
    let novo = await gravar('image/webp')
    // O Safari não faz WebP e devolve PNG: uma foto passaria do limite, então vai como JPEG se não tiver transparência.
    if (novo && novo.type !== 'image/webp' && (arquivo.type === 'image/jpeg' || opaca(canvas))) novo = await gravar('image/jpeg')
    if (!novo) throw new Error('Não foi possível preparar a imagem.')
    blob = novo
  }
  bitmap.close()
  if (blob.size > LIMITE_IMAGEM) throw new Error('A imagem é grande demais. Use uma de até 25 MB.')
  return { hash: await resumir(blob), blob, largura, altura }
}

/** Nenhum ponto transparente, olhando uma versão reduzida. */
function opaca(imagem: HTMLCanvasElement): boolean {
  const lado = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = lado
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.drawImage(imagem, 0, 0, lado, lado)
  const { data } = g.getImageData(0, 0, lado, lado)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return false
  return true
}

export async function resumir(blob: Blob): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Mapa animado: vai como está, sem reduzir; só confere se o navegador abre. */
export async function prepararVideo(arquivo: Blob): Promise<ImagemPronta> {
  const tipo = arquivo.type.split(';')[0]
  if (!(TIPOS_VIDEO as readonly string[]).includes(tipo)) throw new Error('Use um vídeo MP4 ou WebM.')
  if (arquivo.size > LIMITE_VIDEO) throw new Error('O vídeo é grande demais. Use um de até 100 MB.')
  const blob = arquivo.slice(0, arquivo.size, tipo)
  const url = URL.createObjectURL(blob)
  try {
    const video = document.createElement('video')
    video.muted = video.playsInline = true
    video.preload = 'metadata'
    await new Promise<void>((ok, erro) => {
      // O iPhone pode não avisar nada quando não abre o vídeo.
      setTimeout(() => erro(new Error('O vídeo demorou demais para abrir. Tente outro arquivo.')), 20_000)
      video.onloadedmetadata = () => ok()
      video.onerror = () => erro(new Error('Este navegador não consegue abrir o vídeo. Use MP4 (H.264) ou WebM.'))
      video.src = url
      video.load()
    })
    if (!video.videoWidth) throw new Error('Este arquivo não tem imagem, só som.')
    return { hash: await resumir(blob), blob, largura: video.videoWidth, altura: video.videoHeight, video: true }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** O tipo vem do conteúdo: há arquivo com o final trocado, e os jogadores só aceitam os tipos da lista. */
export async function prepararMapa(arquivo: Blob): Promise<ImagemPronta> {
  const tipo = tipoAnimado(new Uint8Array(await arquivo.arrayBuffer()))
  return tipo ? prepararAnimada(arquivo, tipo) : prepararImagem(arquivo, LADO_MAPA)
}

/** GIF, WebP ou PNG animado: vai como está, porque reduzir deixaria só o primeiro quadro. */
async function prepararAnimada(arquivo: Blob, tipo: TipoAnimado): Promise<ImagemPronta> {
  if (arquivo.size > LIMITE_VIDEO) throw new Error('A imagem animada é grande demais. Use uma de até 100 MB ou o mesmo mapa em vídeo (MP4 ou WebM), que pesa bem menos.')
  const blob = arquivo.slice(0, arquivo.size, tipo)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(blob)
  } catch {
    throw new Error('O navegador não conseguiu abrir esta imagem animada. Tente outro arquivo.')
  }
  const { width: largura, height: altura } = bitmap
  bitmap.close()
  if (Math.max(largura, altura) > LADO_MAPA) throw new Error(`A imagem animada tem ${largura} × ${altura} pontos, e os celulares não abrem. Use uma de até ${LADO_MAPA} pontos de lado.`)
  return { hash: await resumir(blob), blob, largura, altura, animada: true }
}

/** Cada sistema chama o mesmo formato de um jeito. */
const NOMES_SOM: Record<string, (typeof TIPOS_SOM)[number]> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', oga: 'audio/ogg', wav: 'audio/wav' }

/** Música, ambiente ou efeito: vai como está; só confere se o navegador toca. */
export async function prepararSom(arquivo: Blob): Promise<ImagemPronta> {
  const final = arquivo instanceof File ? (arquivo.name.split('.').pop() ?? '').toLowerCase() : ''
  const tipo = NOMES_SOM[final] ?? TIPOS_SOM.find((t) => t === arquivo.type.split(';')[0])
  if (!tipo) throw new Error('Use um som MP3, M4A, OGG ou WAV.')
  if (arquivo.size > LIMITE_SOM) throw new Error('O som é grande demais. Use um de até 25 MB.')
  const blob = arquivo.slice(0, arquivo.size, tipo)
  const url = URL.createObjectURL(blob)
  try {
    const som = new Audio()
    som.preload = 'metadata'
    await new Promise<void>((ok, erro) => {
      setTimeout(() => erro(new Error('O som demorou demais para abrir. Tente outro arquivo.')), 20_000)
      som.onloadedmetadata = () => ok()
      som.onerror = () => erro(new Error('Este navegador não consegue tocar este som. Tente em MP3.'))
      som.src = url
    })
    return { hash: await resumir(blob), blob, largura: 1, altura: 1, duracao: Number.isFinite(som.duration) ? som.duration : undefined }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** A imagem girada em quartos de volta. */
export async function girarImagem(blob: Blob, giro: number): Promise<Blob> {
  const bitmap = await createImageBitmap(blob)
  const { width: l, height: a } = bitmap
  const canvas = Object.assign(document.createElement('canvas'), giro % 2 ? { width: a, height: l } : { width: l, height: a })
  const g = canvas.getContext('2d')!
  g.translate(canvas.width / 2, canvas.height / 2)
  g.rotate((giro * Math.PI) / 2)
  g.drawImage(bitmap, -l / 2, -a / 2)
  bitmap.close()
  const girada = await new Promise<Blob | null>((ok) => canvas.toBlob(ok))
  if (!girada) throw new Error('Não foi possível ler o mapa girado.')
  return girada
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

const LADO_PREVIA = 1920

/** Primeiro quadro de um mapa animado: chega na hora e já dá para jogar em cima. */
export async function fazerPrevia(blob: Blob): Promise<Blob | null> {
  const desenhar = (imagem: CanvasImageSource, l: number, a: number) => {
    const escala = Math.min(1, LADO_PREVIA / Math.max(l, a))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(l * escala)), height: Math.max(1, Math.round(a * escala)) })
    canvas.getContext('2d')!.drawImage(imagem, 0, 0, canvas.width, canvas.height)
    return new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.75))
  }
  if (!blob.type.startsWith('video/')) {
    const bitmap = await createImageBitmap(blob)
    return desenhar(bitmap, bitmap.width, bitmap.height).finally(() => bitmap.close())
  }
  const url = URL.createObjectURL(blob)
  try {
    const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' })
    await new Promise<void>((ok, erro) => {
      setTimeout(() => erro(new Error('O vídeo demorou demais para abrir.')), 20_000)
      video.onloadeddata = () => ok()
      video.onerror = () => erro(new Error('O vídeo não abriu.'))
      video.src = url
      video.load()
    })
    return await desenhar(video, video.videoWidth, video.videoHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Versão pequena, para as listas: com muitos mapas, abrir cada um inteiro travaria a tela. */
export async function fazerMiniatura(blob: Blob, lado = 160): Promise<Blob | null> {
  const bitmap = await createImageBitmap(blob)
  const escala = Math.min(1, lado / Math.min(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * escala))
  canvas.height = Math.max(1, Math.round(bitmap.height * escala))
  const g = canvas.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.8))
}
