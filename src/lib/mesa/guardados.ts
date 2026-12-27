// Arquivos da mesa guardados no aparelho para não passar de novo pela internet. No do jogador: os que já
// chegaram do mestre e o começo dos que pararam no meio. No do mestre: a versão leve e a imagem parada de
// cada mapa animado. Tudo aqui pode ser apagado sem perder nada: volta a ser pedido ou feito. Por isso
// uma falha (aparelho cheio, janela privada) só faz a mesa trabalhar sem isto.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

/** Quanto o jogador guarda; o que faz mais tempo que não usa sai primeiro. */
const LIMITE_GUARDADO = 400 * 1024 * 1024
/** O que não se usa há tanto tempo sai, mesmo cabendo. */
const VALIDADE = 60 * 24 * 60 * 60 * 1000

export interface MapaLeve {
  hash: string
  /** Muda se a versão leve for refeita: metade de uma não serve para continuar a outra. */
  versao: string
  previa: Blob | null
  /** null = vale mais mandar o original. */
  leve: Blob | null
}

interface Recebido {
  chave: string
  tamanho: number
  usado: number
}

/** O pedaço que já chegou de um arquivo; `n` = ordem. */
interface Parte {
  chave: string
  n: number
  versao: string
  tipo: string
  tamanho: number
  blob: Blob
}

/** Um arquivo que parou no meio. */
export interface Metade {
  versao: string
  tipo: string
  tamanho: number
  blobs: Blob[]
  bytes: number
}

interface Esquema extends DBSchema {
  leves: { key: string; value: MapaLeve }
  recebidos: { key: string; value: Recebido }
  /** Os arquivos à parte: a lista é lida sem abrir nenhum. */
  blobs: { key: string; value: Blob }
  partes: { key: [string, number]; value: Parte }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-recebidos', 1, {
    upgrade(db) {
      db.createObjectStore('leves', { keyPath: 'hash' })
      db.createObjectStore('recebidos', { keyPath: 'chave' })
      db.createObjectStore('blobs')
      db.createObjectStore('partes', { keyPath: ['chave', 'n'] })
    },
    terminated: () => (conexao = null),
  }).catch((e) => {
    conexao = null
    throw e
  })
  return conexao
}

async function tentar<T>(fazer: (db: IDBPDatabase<Esquema>) => Promise<T>): Promise<T | null> {
  try {
    return await fazer(await banco())
  } catch (e) {
    console.warn('Arquivo da mesa não guardado neste aparelho', e)
    return null
  }
}

// ---------- Mestre ----------

export const lerLeve = (hash: string) => tentar(async (db) => (await db.get('leves', hash)) ?? null)
export const salvarLeve = (m: MapaLeve) => tentar((db) => db.put('leves', m))
export const apagarLeve = (hash: string) => tentar((db) => db.delete('leves', hash))

// ---------- Jogador ----------

/** O arquivo, se já chegou inteiro. A chave leva o código da mesa: uma não vale na outra. */
export function lerRecebido(chave: string): Promise<Blob | null> {
  return tentar(async (db) => {
    const tx = db.transaction(['recebidos', 'blobs'], 'readwrite')
    const [ficha, blob] = [await tx.objectStore('recebidos').get(chave), await tx.objectStore('blobs').get(chave)]
    if (ficha) await tx.objectStore('recebidos').put({ ...ficha, usado: Date.now() })
    await tx.done
    return blob ?? null
  })
}

/** Que arquivos saem para o novo caber. */
export function sobram(lista: Recebido[], novo: number, agora: number, limite = LIMITE_GUARDADO): string[] {
  let total = novo
  return [...lista]
    .sort((a, b) => b.usado - a.usado)
    .filter((r) => {
      if (agora - r.usado > VALIDADE || total + r.tamanho > limite) return true
      total += r.tamanho
      return false
    })
    .map((r) => r.chave)
}

export function guardarRecebido(chave: string, blob: Blob) {
  return tentar(async (db) => {
    const tx = db.transaction(['recebidos', 'blobs', 'partes'], 'readwrite')
    const [fichas, blobs] = [tx.objectStore('recebidos'), tx.objectStore('blobs')]
    const lista = (await fichas.getAll()).filter((r) => r.chave !== chave)
    for (const c of sobram(lista, blob.size, Date.now())) await Promise.all([fichas.delete(c), blobs.delete(c)])
    await Promise.all([fichas.put({ chave, tamanho: blob.size, usado: Date.now() }), blobs.put(blob, chave), tx.objectStore('partes').delete(daChave(chave))])
    await tx.done
  })
}

const daChave = (chave: string) => IDBKeyRange.bound([chave, 0], [chave, Infinity])

/** O começo de um arquivo que parou no meio. */
export function lerMetade(chave: string): Promise<Metade | null> {
  return tentar(async (db) => {
    const partes = await db.getAll('partes', daChave(chave))
    const [primeira] = partes
    if (!primeira || partes.some((p, i) => p.n !== i || p.versao !== primeira.versao)) return null
    const { versao, tipo, tamanho } = primeira
    return { versao, tipo, tamanho, blobs: partes.map((p) => p.blob), bytes: partes.reduce((n, p) => n + p.blob.size, 0) }
  })
}

/** A parte 0 começa o arquivo de novo. */
export function guardarParte(parte: Parte) {
  return tentar(async (db) => {
    const tx = db.transaction('partes', 'readwrite')
    if (!parte.n) await tx.store.delete(daChave(parte.chave))
    await tx.store.put(parte)
    await tx.done
  })
}
