// Descrições das entradas do catálogo, guardadas na conta (Firestore `descricoes/{livro}`).
// O texto vem dos livros do grupo e por isso nunca entra no código nem no repositório:
// só quem está na lista de permitidos lê. Sem login (modo local), o catálogo fica sem descrição.

import { conta } from './conta.svelte'
import { mensagemAmigavel } from './mensagens'

export const descricoes = $state({
  /** id do catálogo → texto. */
  textos: {} as Record<string, string>,
  carregado: false,
  carregando: false,
  erro: '',
})

let uidCarregado: string | null = null

/** Lê as descrições uma vez por sessão (uma leitura por livro). */
export async function carregarDescricoes(): Promise<void> {
  const uid = conta.usuario?.uid ?? null
  if (!conta.disponivel || !uid || !conta.permitido) return
  if (descricoes.carregando || (descricoes.carregado && uidCarregado === uid)) return
  descricoes.carregando = true
  descricoes.erro = ''
  try {
    const { servicos } = await import('./firebase')
    const { collection, getDocs } = await import('firebase/firestore')
    const snap = await getDocs(collection(servicos().db, 'descricoes'))
    const textos: Record<string, string> = {}
    for (const d of snap.docs) Object.assign(textos, (d.data().textos ?? {}) as Record<string, string>)
    descricoes.textos = textos
    descricoes.carregado = true
    uidCarregado = uid
  } catch (e) {
    descricoes.erro = mensagemAmigavel(e)
  } finally {
    descricoes.carregando = false
  }
}

export function descricaoDe(id: string): string {
  return descricoes.textos[id] ?? ''
}

/** Grava a descrição de uma entrada (para todo o grupo). Texto vazio = sem descrição. */
export async function salvarDescricao(livro: string, id: string, texto: string): Promise<void> {
  const { servicos } = await import('./firebase')
  const { doc, setDoc } = await import('firebase/firestore')
  const limpo = texto.trim()
  await setDoc(
    doc(servicos().db, 'descricoes', livro),
    { textos: { [id]: limpo }, alterada: id, atualizada: new Date().toISOString() },
    { merge: true },
  )
  descricoes.textos[id] = limpo
}
