// Persistência das fichas e do log de rolagens.
//
// As fichas passam por uma camada trocável (`ArmazenamentoAgentes`): o modo local (IndexedDB, sem
// login, sempre disponível) e o modo nuvem (Firestore, em `armazenamentoNuvem.ts`). O resto do site
// chama `listarAgentes`, `obterAgente` etc. e não sabe qual está em uso. O log de rolagens continua
// neste aparelho; numa campanha, as rolagens vão para o log compartilhado (`campanhas.ts`).

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { agenteSchema, type Agente } from './esquema'

export interface DadoRolado {
  value: number
  sides: number
  kept: boolean
}

/** Uma entrada do log de rolagens. */
export interface Rolagem {
  /** Número no log deste aparelho; id do documento no log da campanha. */
  id?: number | string
  /** Só no log da campanha: quem rolou (uid e nome da conta) e se é rolagem secreta do mestre. */
  uid?: string
  playerName?: string
  secret?: boolean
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

/** O que um modo de armazenamento de fichas precisa oferecer. */
export interface ArmazenamentoAgentes {
  readonly tipo: 'local' | 'nuvem'
  listar(): Promise<Agente[]>
  /** A lista da última vez, com o que esta página gravou depois; null se ainda não foi lida (só na conta online). */
  ultimaLista?(): Agente[] | null
  obter(id: string): Promise<Agente | undefined>
  salvar(agente: Agente): Promise<void>
  apagar(id: string): Promise<void>
  /**
   * Acompanha a ficha ao vivo (só na conta online): chama `aoMudar` a cada gravação de outra pessoa
   * ou aba (mestre ajustando PV, por exemplo). Devolve a função que para de acompanhar.
   */
  observar?(id: string, aoMudar: (agente: Agente) => void): () => void
  /** Só id e data das minhas fichas, sem baixar fotos (só na conta online). */
  versoes?(): Promise<Pick<Agente, 'id' | 'updatedAt'>[]>
  /** Quantas fichas a pessoa tem e o máximo permitido (só na conta online). */
  cota?(): Promise<{ usadas: number; maximo: number }>
}

/** Fichas no IndexedDB deste navegador. */
export const armazenamentoLocal: ArmazenamentoAgentes = {
  tipo: 'local',
  async listar() {
    const todos = await (await banco()).getAll('agentes')
    return todos.map(normalizar)
  },
  async obter(id) {
    const a = await (await banco()).get('agentes', id)
    return a && normalizar(a)
  },
  async salvar(agente) {
    await (await banco()).put('agentes', agente)
  },
  async apagar(id) {
    await (await banco()).delete('agentes', id)
  },
}

let atual: ArmazenamentoAgentes = armazenamentoLocal

/** Troca o modo em uso (chamado por `conta.svelte.ts` ao entrar, sair ou trocar de modo). */
export function usarArmazenamento(novo: ArmazenamentoAgentes) {
  atual = novo
}

export function armazenamentoAtual(): ArmazenamentoAgentes {
  return atual
}

export const listarAgentes = () => atual.listar()
export const obterAgente = (id: string) => atual.obter(id)
export const salvarAgente = (agente: Agente) => atual.salvar(agente)
export const apagarAgente = (id: string) => atual.apagar(id)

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
