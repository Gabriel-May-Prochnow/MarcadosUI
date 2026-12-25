// Cenas e biblioteca de imagens da mesa, guardadas só no aparelho do mestre. Banco próprio
// (separado do das fichas). As imagens são guardadas pelo hash: a mesma imagem nunca se repete.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { cenaSchema, imagensDaCena, type Cena, type Token } from './cena'

export interface CenaSalva {
  id: string
  campanhaId: string
  nome: string
  criadaEm: string
  cena: Cena
}

export interface ItemBiblioteca {
  hash: string
  nome: string
  /** `imagem` = pista, foto ou documento para mostrar a todos. */
  tipo: 'mapa' | 'token' | 'imagem'
  largura: number
  altura: number
  /** Mapa animado. */
  video?: boolean
}

export interface ImagemSalva extends ItemBiblioteca {
  blob: Blob
}

export interface OpcoesMesa {
  campanhaId: string
  /** Cena que os jogadores veem. */
  cenaId: string
  /** Os jogadores veem os PV dos tokens. */
  mostrarPv: boolean
  /** Os jogadores veem quem está com metade dos PV ou menos. */
  mostrarMachucado?: boolean
  jogadoresDesenham?: boolean
  jogadoresTrocamFigura?: boolean
  /** Diário que o grupo lê e anotações só do mestre. */
  diario?: string
  notas?: string
  /** Tokens guardados para usar de novo. */
  modelos?: Token[]
}

interface Esquema extends DBSchema {
  cenas: { key: string; value: CenaSalva; indexes: { porCampanha: string } }
  imagens: { key: string; value: ImagemSalva }
  /** Última cena usada e escolhas do mestre em cada campanha. */
  opcoes: { key: string; value: OpcoesMesa }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-mesa', 1, {
    upgrade(db) {
      db.createObjectStore('cenas', { keyPath: 'id' }).createIndex('porCampanha', 'campanhaId')
      db.createObjectStore('imagens', { keyPath: 'hash' })
      db.createObjectStore('opcoes', { keyPath: 'campanhaId' })
    },
  })
  return conexao
}

/** Cenas da campanha, da mais antiga para a mais nova. */
export async function listarCenas(campanhaId: string): Promise<CenaSalva[]> {
  const lista = await (await banco()).getAllFromIndex('cenas', 'porCampanha', campanhaId)
  return lista
    .map((c) => ({ ...c, cena: cenaSchema.parse(c.cena) }))
    .sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))
}

export async function salvarCena(c: CenaSalva) {
  await (await banco()).put('cenas', c)
}

export async function apagarCena(id: string) {
  await (await banco()).delete('cenas', id)
}

export async function lerOpcoes(campanhaId: string): Promise<OpcoesMesa | null> {
  return (await (await banco()).get('opcoes', campanhaId)) ?? null
}

export async function salvarOpcoes(opcoes: OpcoesMesa) {
  await (await banco()).put('opcoes', opcoes)
}

export async function listarBiblioteca(): Promise<ItemBiblioteca[]> {
  const todas = await (await banco()).getAll('imagens')
  return todas
    .map(({ blob: _blob, ...item }) => item)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
}

export async function salvarImagem(imagem: ImagemSalva) {
  await (await banco()).put('imagens', imagem)
}

export async function obterImagem(hash: string): Promise<ImagemSalva | null> {
  return (await (await banco()).get('imagens', hash)) ?? null
}

/** Nome de uma cena ou de um modelo (de qualquer campanha) que usa a imagem, ou null se ela pode ser apagada. */
export async function quemUsa(hash: string): Promise<string | null> {
  const cenas = await (await banco()).getAll('cenas')
  const modelos = (await (await banco()).getAll('opcoes')).flatMap((o) => o.modelos ?? [])
  return cenas.find((c) => imagensDaCena(c.cena).includes(hash))?.nome ?? modelos.find((t) => t.imagem === hash)?.nome ?? null
}

export async function apagarImagem(hash: string) {
  await (await banco()).delete('imagens', hash)
}

/** Pede ao navegador para não apagar os mapas sozinho quando faltar espaço. */
export async function pedirPersistencia() {
  await navigator.storage?.persist?.().catch(() => false)
}
