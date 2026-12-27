// Som e imagens que a pessoa escolhe para os próprios dados. No aparelho dela, o som é cortado e vira um
// WAV pequeno, sempre no mesmo formato, e a imagem é recortada e reduzida: são eles que ficam guardados e
// que vão para a mesa. As contas são puras, testadas no Vitest.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { AJUSTE_PADRAO, tamanhoDaFoto, type Ajuste } from './recorte'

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

/** Parte da imagem que não é transparente e quantos pontos dela são transparentes, mesmo que pouco. */
function recorteCheio(g: CanvasRenderingContext2D): { x: number; y: number; l: number; a: number; vazios: number } {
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
  return { x: x0, y: y0, l: x1 - x0 + 1, a: y1 - y0 + 1, vazios }
}

function novaTela(largura: number, altura: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [Math.max(1, Math.round(largura)), Math.max(1, Math.round(altura))]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  return g
}

/** Abre uma imagem qualquer, já em pé e com até `maior` pontos de lado. */
export async function abrirFoto(arquivo: Blob, maior = 1024): Promise<HTMLCanvasElement> {
  let imagem: ImageBitmap
  try {
    imagem = await createImageBitmap(arquivo)
  } catch {
    throw new Error('Este arquivo não é uma imagem que o aparelho consiga abrir. Use PNG, JPG ou WebP.')
  }
  const escala = Math.min(1, maior / Math.max(imagem.width, imagem.height))
  const g = novaTela(imagem.width * escala, imagem.height * escala)
  g.drawImage(imagem, 0, 0, g.canvas.width, g.canvas.height)
  imagem.close()
  if (recorteCheio(g).l < 1) throw new Error('Esta imagem é toda transparente.')
  return g.canvas
}

const gravar = (c: HTMLCanvasElement, tipo: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, 0.82))
/** WebP ou, no Safari, que devolve PNG no lugar, JPEG quando nada é transparente: numa foto, o PNG pesa demais. */
async function comprimir(g: CanvasRenderingContext2D): Promise<ArrayBuffer | undefined> {
  let blob = await gravar(g.canvas, 'image/webp')
  if (blob?.type !== 'image/webp' && recorteCheio(g).vazios === 0) blob = await gravar(g.canvas, 'image/jpeg')
  return blob?.arrayBuffer()
}

/** O maior tamanho desta lista que cabe no limite de um dado. */
async function noLimite(lados: number[], pintar: (g: CanvasRenderingContext2D, lado: number) => void): Promise<{ id: string; bytes: ArrayBuffer }> {
  for (const lado of lados) {
    const g = novaTela(lado, lado)
    pintar(g, lado)
    const bytes = await comprimir(g)
    if (bytes && tipoDoArquivo(bytes)) return { id: await resumirBytes(bytes), bytes }
  }
  throw new Error('Não foi possível preparar a imagem.')
}

/** Imagem no lugar de um número: cabe inteira ali. */
export async function prepararSimbolo(arquivo: Blob): Promise<{ id: string; bytes: ArrayBuffer }> {
  const foto = await abrirFoto(arquivo, 512)
  const { x, y, l, a, vazios } = recorteCheio(foto.getContext('2d')!)
  const opaca = vazios < foto.width * foto.height * 0.01
  return noLimite([256, 192, 128], (g, lado) => {
    if (opaca) {
      // Uma foto no lugar do número vira um medalhão redondo.
      g.arc(lado / 2, lado / 2, lado / 2, 0, 2 * Math.PI)
      g.clip()
      pintarRecorte(g, lado, foto, AJUSTE_PADRAO)
    } else {
      const e = lado / Math.max(l, a)
      g.drawImage(foto, x, y, l, a, (lado - l * e) / 2, (lado - a * e) / 2, l * e, a * e)
    }
  })
}

/** Pinta a foto como ela fica no recorte, com o recorte medindo `lado`. */
export function pintarRecorte(g: CanvasRenderingContext2D, lado: number, foto: HTMLCanvasElement, { x, y, zoom, giro }: Ajuste) {
  const { width, height } = tamanhoDaFoto(foto, zoom * lado)
  g.save()
  g.translate(x * lado, y * lado)
  g.rotate((giro * Math.PI) / 180)
  g.drawImage(foto, -width / 2, -height / 2, width, height)
  g.restore()
}

/** Imagem que cobre o dado, com o recorte que a pessoa fez, e a foto de onde ele saiu, para ajustar de novo. */
export async function prepararRecorte(foto: HTMLCanvasElement, ajuste: Ajuste): Promise<{ id: string; bytes: ArrayBuffer; guardar: FotoGuardada | null }> {
  const pronta = await noLimite([384, 320, 256, 192, 128], (g, lado) => pintarRecorte(g, lado, foto, ajuste))
  const bytes = await comprimir(foto.getContext('2d')!)
  return { ...pronta, guardar: bytes ? { foto: bytes, ajuste } : null }
}

// ---------- No aparelho ----------

/** Só para ajustar o recorte de novo: nunca sai do aparelho. */
export interface FotoGuardada {
  foto: ArrayBuffer
  ajuste: Ajuste
}

interface Esquema extends DBSchema {
  /** Os arquivos dos dados, pelo hash, e a foto de onde saiu cada recorte, em `foto:` e o hash dele. */
  arquivos: { key: string; value: ArrayBuffer | FotoGuardada }
}
let conexao: Promise<IDBPDatabase<Esquema>> | null = null
function banco() {
  conexao ??= openDB<Esquema>('marcados-dados3d', 1, { upgrade: (db) => void db.createObjectStore('arquivos'), terminated: () => (conexao = null) }).catch((e) => {
    conexao = null
    throw e
  })
  return conexao
}

export async function arquivoGuardado(id: string): Promise<ArrayBuffer | undefined> {
  const achado = await (await banco()).get('arquivos', id)
  return achado instanceof ArrayBuffer ? achado : undefined
}

export async function fotoGuardada(id: string): Promise<FotoGuardada | undefined> {
  const achado = await (await banco()).get('arquivos', `foto:${id}`)
  return achado instanceof ArrayBuffer ? undefined : achado
}

export const guardarArquivo = async (id: string, bytes: ArrayBuffer | FotoGuardada) => void (await (await banco()).put('arquivos', bytes, id))

/** Apaga o que não está mais em uso. */
export async function manterArquivos(ids: string[]) {
  const t = (await banco()).transaction('arquivos', 'readwrite')
  for (const id of await t.store.getAllKeys()) if (!ids.includes(id.replace(/^foto:/, ''))) await t.store.delete(id)
  await t.done
}
