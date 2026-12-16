// Persistência local no navegador (IndexedDB).

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { agenteSchema, type Agente } from './esquema'

export interface DadoRolado {
  value: number
  sides: number
  kept: boolean
}

/** Uma entrada do log de rolagens. */
export interface Rolagem {
  id?: number
  sheetId: string
  characterName: string
  createdAt: string
  kind: 'skill' | 'attribute' | 'attack' | 'ritual' | 'free'
  label: string
  detail: string
  dice: DadoRolado[]
  modifier: number
  total: number
  attack: number | null
  damage: number | null
  critical: boolean
}

interface Esquema extends DBSchema {
  agentes: { key: string; value: Agente }
  rolagens: { key: number; value: Rolagem; indexes: { porData: string } }
}

const MAX_ROLAGENS = 300

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('ficha-ordem-paranormal', 1, {
    upgrade(db) {
      db.createObjectStore('agentes', { keyPath: 'id' })
      const rolagens = db.createObjectStore('rolagens', { keyPath: 'id', autoIncrement: true })
      rolagens.createIndex('porData', 'createdAt')
    },
  })
  return conexao
}

/** Passa o registro salvo pelo esquema, para preencher campos novos de versões futuras. */
function normalizar(bruto: Agente): Agente {
  const r = agenteSchema.safeParse(bruto)
  return r.success ? r.data : bruto
}

export async function listarAgentes(): Promise<Agente[]> {
  const todos = await (await banco()).getAll('agentes')
  return todos.map(normalizar)
}

export async function obterAgente(id: string): Promise<Agente | undefined> {
  const a = await (await banco()).get('agentes', id)
  return a && normalizar(a)
}

export async function salvarAgente(agente: Agente): Promise<void> {
  await (await banco()).put('agentes', agente)
}

export async function apagarAgente(id: string): Promise<void> {
  await (await banco()).delete('agentes', id)
}

export async function adicionarRolagem(rolagem: Rolagem): Promise<Rolagem> {
  const db = await banco()
  const id = await db.add('rolagens', rolagem)
  const total = await db.count('rolagens')
  if (total > MAX_ROLAGENS) {
    const tx = db.transaction('rolagens', 'readwrite')
    let cursor = await tx.store.index('porData').openCursor()
    let excesso = total - MAX_ROLAGENS
    while (cursor && excesso > 0) {
      await cursor.delete()
      excesso--
      cursor = await cursor.continue()
    }
    await tx.done
  }
  return { ...rolagem, id }
}

export async function listarRolagens(): Promise<Rolagem[]> {
  return (await banco()).getAllFromIndex('rolagens', 'porData')
}

export async function limparRolagens(): Promise<void> {
  await (await banco()).clear('rolagens')
}
