// O que a mesa do mestre precisa da conta, guardado neste aparelho para ela abrir e continuar sem
// internet: a mesa, as fichas da campanha e o que ainda falta mandar para a conta. Banco à parte do das
// cenas (`armazenamentoMesa.ts`), que já ficam só no aparelho.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Rolagem } from '../armazenamento'
import type { QuemSou } from '../campanhas'
import type { DocumentoFicha } from '../nuvemMapeamento'
import type { Mudanca } from './mudancas'
import type { Mesa } from './sinal'

export interface FichaGuardada {
  id: string
  doc: DocumentoFicha
}

export interface FichaPendente {
  mudancas: Mudanca[]
  /** Imagens novas, pelo hash com que a ficha as chama. */
  imagens: Record<string, string>
}

export interface RolagemPendente {
  id: string
  rolagem: Rolagem
  quem: QuemSou
  secreta: boolean
}

export interface AEnviar {
  fichas: Record<string, FichaPendente>
  rolagens: RolagemPendente[]
}

interface Esquema extends DBSchema {
  mesas: { key: string; value: Mesa }
  /** Pela campanha, como estavam na conta. */
  fichas: { key: string; value: FichaGuardada[] }
  aEnviar: { key: string; value: AEnviar }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-sem-internet', 1, {
    upgrade(db) {
      db.createObjectStore('mesas', { keyPath: 'campaignId' })
      db.createObjectStore('fichas')
      db.createObjectStore('aEnviar')
    },
    terminated: () => (conexao = null),
  }).catch((e) => {
    conexao = null
    throw e
  })
  return conexao
}

export const guardarMesa = async (mesa: Mesa) => void (await (await banco()).put('mesas', mesa))
export const mesaGuardada = async (codigo: string) => (await (await banco()).getAll('mesas')).find((m) => m.id === codigo) ?? null
export const mesaGuardadaDaCampanha = async (campanhaId: string) => (await (await banco()).get('mesas', campanhaId)) ?? null

export const guardarFichas = async (campanhaId: string, fichas: FichaGuardada[]) => void (await (await banco()).put('fichas', fichas, campanhaId))
export const fichasGuardadas = async (campanhaId: string) => (await (await banco()).get('fichas', campanhaId)) ?? []

export const guardarAEnviar = async (campanhaId: string, tudo: AEnviar) => void (await (await banco()).put('aEnviar', tudo, campanhaId))
export const lerAEnviar = async (campanhaId: string): Promise<AEnviar> => (await (await banco()).get('aEnviar', campanhaId)) ?? { fichas: {}, rolagens: [] }

/** A pessoa saiu da conta: as cópias saem do aparelho. O que falta mandar fica, para não se perder. */
export async function esquecerCopias() {
  const db = await banco()
  await Promise.all([db.clear('mesas'), db.clear('fichas')])
}
