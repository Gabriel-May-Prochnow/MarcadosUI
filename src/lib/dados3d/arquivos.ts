// Som e imagens que a pessoa escolhe para os próprios dados. No aparelho dela, o som é cortado e vira um
// WAV pequeno, sempre no mesmo formato, e a imagem é recortada e reduzida: são eles que ficam guardados e
// que vão para a mesa. As contas são puras, testadas no Vitest.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

const TAXA = 22_050
/** Uma jogada dura uns dois segundos: mais que isso o som atrasaria a próxima. */
export const SEGUNDOS_SOM = 2.5
/** Sons do 20, do crítico da arma e do 1, que tocam depois de os dados pararem. */
export const SEGUNDOS_LANCE = 5
const CABECALHO = 44
/** O maior WAV que este arquivo faz: serve de limite para o que chega dos outros. */
export const LIMITE_SOM_DADO = CABECALHO + SEGUNDOS_LANCE * TAXA * 2
/** Mais comprido que isso é a gravação de uma jogada inteira, e não de uma batida. */
export const SEGUNDOS_BATIDA = 0.6
/** Imagem já pronta para o dado. */
export const LIMITE_IMAGEM_DADO = 200 * 1024
const LIMITE_ARQUIVO = 10 * 1024 * 1024
const MUDO = 0.02

/** Tira o silêncio do começo e do fim, corta o que passar do limite e deixa o ponto mais alto em 1. Null = só silêncio. */
export function aparar(onda: Float32Array, taxa: number, segundos = SEGUNDOS_SOM): Float32Array<ArrayBuffer> | null {
  const maior = onda.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  if (!(maior > 0.001)) return null
  const ouve = (v: number) => Math.abs(v) > maior * MUDO
  const primeiro = onda.findIndex(ouve)
  const inicio = Math.max(0, primeiro - Math.round(taxa * 0.002))
  const fim = Math.min(onda.findLastIndex(ouve) + 1, inicio + Math.floor(taxa * segundos))
  const saida = onda.slice(inicio, fim).map((v) => v / maior)
  // Some aos poucos: cortado de repente, daria um estalo.
  const some = Math.min(saida.length, Math.round(taxa * (fim - inicio >= taxa * segundos - 1 ? 0.25 : 0.01)))
  for (let i = 0; i < some; i++) saida[saida.length - 1 - i] *= i / some
  return saida
}

export function paraWav(onda: Float32Array): ArrayBuffer {
  const bytes = new ArrayBuffer(CABECALHO + onda.length * 2)
  const v = new DataView(bytes)
  const texto = (onde: number, t: string) => [...t].forEach((c, i) => v.setUint8(onde + i, c.charCodeAt(0)))
  texto(0, 'RIFF')
  v.setUint32(4, bytes.byteLength - 8, true)
  texto(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, TAXA, true)
  v.setUint32(28, TAXA * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  texto(36, 'data')
  v.setUint32(40, onda.length * 2, true)
  onda.forEach((a, i) => v.setInt16(CABECALHO + i * 2, Math.round(Math.max(-1, Math.min(1, a)) * 32767), true))
  return bytes
}

/** Lê só o formato que `paraWav` faz: o que vem de outra pessoa nunca passa pelo leitor de áudio do navegador. */
export function lerWav(bytes: ArrayBuffer): { onda: Float32Array<ArrayBuffer>; taxa: number } | null {
  const amostras = (bytes.byteLength - CABECALHO) / 2
  if (bytes.byteLength > LIMITE_SOM_DADO || amostras < 1 || !Number.isInteger(amostras)) return null
  const modelo = new Uint8Array(paraWav(new Float32Array(amostras)), 0, CABECALHO)
  const cabeca = new Uint8Array(bytes, 0, CABECALHO)
  if (!modelo.every((b, i) => b === cabeca[i])) return null
  const v = new DataView(bytes, CABECALHO)
  return { onda: Float32Array.from({ length: amostras }, (_, i) => v.getInt16(i * 2, true) / 32768), taxa: TAXA }
}

const TIPOS: [tipo: 'audio/wav' | 'image/webp' | 'image/png' | 'image/jpeg', onde: number, marca: number[]][] = [
  ['audio/wav', 8, [0x57, 0x41, 0x56, 0x45]],
  ['image/webp', 8, [0x57, 0x45, 0x42, 0x50]],
  ['image/png', 0, [0x89, 0x50, 0x4e, 0x47]],
  ['image/jpeg', 0, [0xff, 0xd8, 0xff]],
]
/** O tipo pelo conteúdo, e não pelo que alguém disse; null = não serve para um dado ou passa do limite. */
export function tipoDoArquivo(bytes: ArrayBuffer) {
  const b = new Uint8Array(bytes)
  const tipo = TIPOS.find(([, onde, marca]) => marca.every((v, i) => b[onde + i] === v))?.[0]
  return tipo && b.length <= (tipo === 'audio/wav' ? LIMITE_SOM_DADO : LIMITE_IMAGEM_DADO) ? tipo : null
}

export async function resumirBytes(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Abre um arquivo de som qualquer e deixa pronto para os dados. */
export async function prepararSomProprio(arquivo: Blob, maximo: number): Promise<{ id: string; bytes: ArrayBuffer; segundos: number }> {
  if (arquivo.size > LIMITE_ARQUIVO) throw new Error('O arquivo é grande demais. Use um som de até 10 MB; só os primeiros segundos contam.')
  let lido: AudioBuffer
  try {
    lido = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(await arquivo.arrayBuffer())
  } catch {
    throw new Error('Este aparelho não consegue abrir este arquivo. Tente um som em MP3 ou WAV.')
  }
  const canais = Array.from({ length: lido.numberOfChannels }, (_, i) => lido.getChannelData(i))
  const onda = aparar(canais.length === 1 ? canais[0] : canais[0].map((_, i) => canais.reduce((s, c) => s + c[i], 0) / canais.length), lido.sampleRate, maximo)
  if (!onda) throw new Error('Este arquivo não tem som.')
  const bytes = paraWav(onda)
  return { id: await resumirBytes(bytes), bytes, segundos: onda.length / TAXA }
}

/** Parte da imagem que não é transparente. */
function recorteCheio(g: CanvasRenderingContext2D): { x: number; y: number; l: number; a: number; opaca: boolean } {
  const { width, height } = g.canvas
  const { data } = g.getImageData(0, 0, width, height)
  let [x0, y0, x1, y1, vazios] = [width, height, -1, -1, 0]
  for (let i = 3, p = 0; i < data.length; i += 4, p++) {
    if (data[i] < 200) vazios++
    if (data[i] < 16) continue
    const [x, y] = [p % width, Math.floor(p / width)]
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  return { x: x0, y: y0, l: x1 - x0 + 1, a: y1 - y0 + 1, opaca: vazios < width * height * 0.01 }
}

/** `simbolo`: cabe inteira no lugar do número; se não, cobre o dado, cortada num quadrado. */
export async function prepararImagemDoDado(arquivo: Blob, simbolo: boolean): Promise<{ id: string; bytes: ArrayBuffer }> {
  let imagem: ImageBitmap
  try {
    imagem = await createImageBitmap(arquivo)
  } catch {
    throw new Error('Este arquivo não é uma imagem que o aparelho consiga abrir. Use PNG, JPG ou WebP.')
  }
  const tela = (l: number, a: number) => {
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [l, a]
    return c.getContext('2d', { willReadFrequently: true })!
  }
  const escala = Math.min(1, 512 / Math.max(imagem.width, imagem.height))
  const cheia = tela(Math.max(1, Math.round(imagem.width * escala)), Math.max(1, Math.round(imagem.height * escala)))
  cheia.imageSmoothingQuality = 'high'
  cheia.drawImage(imagem, 0, 0, cheia.canvas.width, cheia.canvas.height)
  imagem.close()
  const { x, y, l, a, opaca } = recorteCheio(cheia)
  if (l < 1) throw new Error('Esta imagem é toda transparente.')
  for (const lado of simbolo ? [256, 192, 128] : [384, 320, 256, 192, 128]) {
    const g = tela(lado, lado)
    g.imageSmoothingQuality = 'high'
    if (simbolo && !opaca) {
      const e = lado / Math.max(l, a)
      g.drawImage(cheia.canvas, x, y, l, a, (lado - l * e) / 2, (lado - a * e) / 2, l * e, a * e)
    } else {
      // Uma foto no lugar do número vira um medalhão redondo.
      if (simbolo) {
        g.arc(lado / 2, lado / 2, lado / 2, 0, 2 * Math.PI)
        g.clip()
      }
      const m = Math.min(cheia.canvas.width, cheia.canvas.height)
      g.drawImage(cheia.canvas, (cheia.canvas.width - m) / 2, (cheia.canvas.height - m) / 2, m, m, 0, 0, lado, lado)
    }
    const gravar = (tipo: string) => new Promise<Blob | null>((ok) => g.canvas.toBlob(ok, tipo, 0.82))
    let blob = await gravar('image/webp')
    // O Safari não faz WebP e devolve PNG, que numa foto pesa demais.
    if (blob?.type !== 'image/webp' && !simbolo && opaca) blob = await gravar('image/jpeg')
    const bytes = await blob?.arrayBuffer()
    if (bytes && tipoDoArquivo(bytes)) return { id: await resumirBytes(bytes), bytes }
  }
  throw new Error('Não foi possível preparar a imagem.')
}

// ---------- No aparelho ----------

interface Esquema extends DBSchema {
  arquivos: { key: string; value: ArrayBuffer }
}
let conexao: Promise<IDBPDatabase<Esquema>> | null = null
function banco() {
  conexao ??= openDB<Esquema>('marcados-dados3d', 1, { upgrade: (db) => void db.createObjectStore('arquivos'), terminated: () => (conexao = null) }).catch((e) => {
    conexao = null
    throw e
  })
  return conexao
}

export const arquivoGuardado = async (id: string) => (await banco()).get('arquivos', id)

export const guardarArquivo = async (id: string, bytes: ArrayBuffer) => void (await (await banco()).put('arquivos', bytes, id))

/** Apaga o que não está mais em uso. */
export async function manterArquivos(ids: string[]) {
  const t = (await banco()).transaction('arquivos', 'readwrite')
  for (const id of await t.store.getAllKeys()) if (!ids.includes(id)) await t.store.delete(id)
  await t.done
}
