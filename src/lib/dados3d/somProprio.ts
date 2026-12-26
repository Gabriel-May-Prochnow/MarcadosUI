// Som que a pessoa escolhe para os próprios dados. O arquivo é cortado e reduzido no aparelho dela até
// virar um WAV pequeno, sempre no mesmo formato: é ele que fica guardado e que vai para a mesa. As contas
// são puras, testadas no Vitest.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

const TAXA = 22_050
/** Uma jogada dura uns dois segundos: mais que isso o som atrasaria a próxima. */
export const SEGUNDOS_SOM = 2.5
const CABECALHO = 44
/** O maior WAV que este arquivo faz: serve de limite para o que chega dos outros. */
export const LIMITE_SOM_DADO = CABECALHO + Math.ceil(SEGUNDOS_SOM * TAXA) * 2
/** Mais comprido que isso é a gravação de uma jogada inteira, e não de uma batida. */
export const SEGUNDOS_BATIDA = 0.6
const LIMITE_ARQUIVO = 10 * 1024 * 1024
const MUDO = 0.02

/** Tira o silêncio do começo e do fim, corta o que passar do limite e deixa o ponto mais alto em 1. Null = só silêncio. */
export function aparar(onda: Float32Array, taxa: number): Float32Array<ArrayBuffer> | null {
  const maior = onda.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  if (!(maior > 0.001)) return null
  const ouve = (v: number) => Math.abs(v) > maior * MUDO
  const primeiro = onda.findIndex(ouve)
  const inicio = Math.max(0, primeiro - Math.round(taxa * 0.002))
  const fim = Math.min(onda.findLastIndex(ouve) + 1, inicio + Math.floor(taxa * SEGUNDOS_SOM))
  const saida = onda.slice(inicio, fim).map((v) => v / maior)
  // Some aos poucos: cortado de repente, daria um estalo.
  const some = Math.min(saida.length, Math.round(taxa * (fim - inicio >= taxa * SEGUNDOS_SOM - 1 ? 0.25 : 0.01)))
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

export async function resumirSom(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Abre um arquivo de som qualquer e deixa pronto para os dados. */
export async function prepararSomProprio(arquivo: Blob): Promise<{ id: string; bytes: ArrayBuffer; segundos: number }> {
  if (arquivo.size > LIMITE_ARQUIVO) throw new Error('O arquivo é grande demais. Use um som de até 10 MB; só os primeiros segundos contam.')
  let lido: AudioBuffer
  try {
    lido = await new OfflineAudioContext(1, 1, TAXA).decodeAudioData(await arquivo.arrayBuffer())
  } catch {
    throw new Error('Este aparelho não consegue abrir este arquivo. Tente um som em MP3 ou WAV.')
  }
  const canais = Array.from({ length: lido.numberOfChannels }, (_, i) => lido.getChannelData(i))
  const onda = aparar(canais.length === 1 ? canais[0] : canais[0].map((_, i) => canais.reduce((s, c) => s + c[i], 0) / canais.length), lido.sampleRate)
  if (!onda) throw new Error('Este arquivo não tem som.')
  const bytes = paraWav(onda)
  return { id: await resumirSom(bytes), bytes, segundos: onda.length / TAXA }
}

// ---------- No aparelho ----------

interface Esquema extends DBSchema {
  sons: { key: string; value: ArrayBuffer }
}
let conexao: Promise<IDBPDatabase<Esquema>> | null = null
function banco() {
  conexao ??= openDB<Esquema>('marcados-dados3d', 1, { upgrade: (db) => void db.createObjectStore('sons'), terminated: () => (conexao = null) }).catch((e) => {
    conexao = null
    throw e
  })
  return conexao
}

export const somGuardado = async (id: string) => (await banco()).get('sons', id)

/** Fica só o som em uso. */
export async function guardarSom(id: string, bytes: ArrayBuffer) {
  const t = (await banco()).transaction('sons', 'readwrite')
  await Promise.all([t.store.clear(), t.store.put(bytes, id), t.done])
}

export const apagarSom = async () => (await banco()).clear('sons')
