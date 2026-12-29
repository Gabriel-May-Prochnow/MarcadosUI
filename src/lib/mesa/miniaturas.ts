// Miniaturas da biblioteca do mestre, guardadas no aparelho para não serem refeitas a cada vez que a mesa
// abre. Banco próprio: um banco que já existe não muda de versão enquanto outra aba o usa. Tudo aqui pode
// ser apagado sem perder nada, e uma falha (aparelho cheio, janela privada) só faz a miniatura ser refeita.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

interface Esquema extends DBSchema {
  miniaturas: { key: string; value: Blob }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-miniaturas', 1, {
    upgrade: (db) => void db.createObjectStore('miniaturas'),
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
    console.warn('Miniatura não guardada neste aparelho', e)
    return null
  }
}

export const lerMiniatura = (hash: string) => tentar(async (db) => (await db.get('miniaturas', hash)) ?? null)
export const salvarMiniatura = (hash: string, mini: Blob) => tentar((db) => db.put('miniaturas', mini, hash))
export const apagarMiniatura = (hash: string) => tentar((db) => db.delete('miniaturas', hash))
