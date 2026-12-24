// Cenas e imagens da mesa, guardadas só no aparelho do mestre. Banco próprio (separado do das
// fichas), com uma cena por campanha; as imagens são guardadas pelo hash, sem repetir.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { cenaSchema, cenaVazia, imagensDaCena, type Cena } from './cena'

interface Esquema extends DBSchema {
  cenas: { key: string; value: { campanhaId: string; cena: Cena } }
  imagens: { key: string; value: { hash: string; blob: Blob } }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-mesa', 1, {
    upgrade(db) {
      db.createObjectStore('cenas', { keyPath: 'campanhaId' })
      db.createObjectStore('imagens', { keyPath: 'hash' })
    },
  })
  return conexao
}

export async function carregarCena(campanhaId: string): Promise<Cena> {
  const salvo = await (await banco()).get('cenas', campanhaId)
  if (!salvo) return cenaVazia()
  return cenaSchema.parse(salvo.cena)
}

export async function salvarCena(campanhaId: string, cena: Cena) {
  await (await banco()).put('cenas', { campanhaId, cena })
}

export async function salvarImagem(hash: string, blob: Blob) {
  await (await banco()).put('imagens', { hash, blob })
}

export async function obterImagem(hash: string): Promise<Blob | null> {
  return (await (await banco()).get('imagens', hash))?.blob ?? null
}

/** Apaga as imagens que nenhuma cena deste aparelho usa mais. */
export async function limparImagensSoltas() {
  const tx = (await banco()).transaction(['cenas', 'imagens'], 'readwrite')
  const usadas = new Set((await tx.objectStore('cenas').getAll()).flatMap((c) => imagensDaCena(c.cena)))
  const imagens = tx.objectStore('imagens')
  for (const hash of await imagens.getAllKeys()) if (!usadas.has(hash)) await imagens.delete(hash)
  await tx.done
}

/** Pede ao navegador para não apagar os mapas sozinho quando faltar espaço. */
export async function pedirPersistencia() {
  await navigator.storage?.persist?.().catch(() => false)
}
