// Login (Google) e escolha do modo de armazenamento: local (este navegador) ou nuvem (Firebase).
// Sem configuração do Firebase no `.env.local`, o site fica só no modo local, como antes.

import { armazenamentoLocal, usarArmazenamento } from './armazenamento'
import { configuracao } from './firebaseConfiguracao'
import type { Usuario } from './acesso'
import type { Campanha } from './campanhaMapeamento'

export type Modo = 'local' | 'nuvem'

interface UsuarioLogado {
  uid: string
  email: string
  nome: string
  foto: string
}

const CHAVE_MODO = 'ficha-op:modo'

export const conta = $state({
  /** O Firebase está configurado neste build? */
  disponivel: !!configuracao.apiKey,
  /** Ainda resolvendo a sessão salva (evita abrir a ficha no modo errado). */
  carregando: !!configuracao.apiKey,
  usuario: null as UsuarioLogado | null,
  /** O e-mail está na lista do grupo (`permitidos`)? */
  permitido: false,
  mestreDe: [] as string[],
  jogadorDe: [] as string[],
  /** Campanhas em que a pessoa é mestre ou jogadora (com nome, para os menus). */
  campanhas: [] as Campanha[],
  modo: 'local' as Modo,
  /** Muda a cada troca de modo/conta, para as páginas recarregarem. */
  versao: 0,
})

/** O usuário atual no formato das regras de acesso (`acesso.ts`). */
export function usuarioAcesso(): Usuario {
  return {
    uid: conta.usuario?.uid ?? null,
    permitido: conta.permitido,
    mestreDe: conta.mestreDe,
    jogadorDe: conta.jogadorDe,
  }
}

/** Quem está logado, no formato que `campanhas.ts` grava (uid e nome). */
export function quemSou() {
  if (!conta.usuario || !conta.permitido) throw new Error('Entre com uma conta do grupo para usar campanhas.')
  return { uid: conta.usuario.uid, nome: conta.usuario.nome }
}

/** Relê as campanhas da pessoa (depois de criar, entrar, sair ou apagar). */
export async function recarregarCampanhas() {
  if (!conta.usuario || !conta.permitido) {
    conta.campanhas = []
    conta.mestreDe = []
    conta.jogadorDe = []
    return
  }
  const { servicos } = await import('./firebase')
  const { listarMinhasCampanhas } = await import('./campanhas')
  const uid = conta.usuario.uid
  try {
    const lista = await listarMinhasCampanhas(servicos().db, uid)
    conta.campanhas = lista
    conta.mestreDe = lista.filter((c) => c.gmUid === uid).map((c) => c.id)
    conta.jogadorDe = lista.filter((c) => c.members.includes(uid)).map((c) => c.id)
  } catch (e) {
    console.error('Falha ao ler as campanhas', e)
  }
}

/** O armazenamento na nuvem da conta logada, mesmo estando no modo local (para "Atualizar com a nuvem"). */
export async function armazenamentoNuvemDaConta() {
  if (!conta.usuario || !conta.permitido) throw new Error('Entre com uma conta do grupo para usar a nuvem.')
  const { servicos } = await import('./firebase')
  const { criarArmazenamentoNuvem } = await import('./armazenamentoNuvem')
  return criarArmazenamentoNuvem(servicos().db, { uid: conta.usuario.uid, nome: conta.usuario.nome })
}

async function aplicarModo() {
  const querNuvem = localStorage.getItem(CHAVE_MODO) !== 'local'
  if (conta.usuario && conta.permitido && querNuvem) {
    usarArmazenamento(await armazenamentoNuvemDaConta())
    conta.modo = 'nuvem'
  } else {
    usarArmazenamento(armazenamentoLocal)
    conta.modo = 'local'
  }
  conta.versao++
}

export async function iniciarConta() {
  if (!conta.disponivel) return
  try {
    const { servicos } = await import('./firebase')
    const { onAuthStateChanged } = await import('firebase/auth')
    const { emailPermitido } = await import('./armazenamentoNuvem')
    const { auth, db } = servicos()
    onAuthStateChanged(auth, async (u) => {
      if (u) {
        conta.usuario = { uid: u.uid, email: u.email ?? '', nome: u.displayName ?? u.email ?? '', foto: u.photoURL ?? '' }
        conta.permitido = !!u.email && (await emailPermitido(db, u.email))
      } else {
        conta.usuario = null
        conta.permitido = false
      }
      await recarregarCampanhas()
      await aplicarModo()
      conta.carregando = false
    })
  } catch (e) {
    console.error('Falha ao iniciar o Firebase', e)
    conta.carregando = false
  }
}

export async function entrar() {
  const { servicos } = await import('./firebase')
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
  const provedor = new GoogleAuthProvider()
  provedor.setCustomParameters({ prompt: 'select_account' })
  await signInWithPopup(servicos().auth, provedor)
}

export async function sair() {
  const { servicos } = await import('./firebase')
  const { signOut } = await import('firebase/auth')
  await signOut(servicos().auth)
}

export async function escolherModo(modo: Modo) {
  localStorage.setItem(CHAVE_MODO, modo)
  await aplicarModo()
}

/** Funções de campanha (`campanhas.ts`) com o banco já aberto, carregadas sob demanda. */
export async function apiCampanhas() {
  const { servicos } = await import('./firebase')
  const api = await import('./campanhas')
  return { db: servicos().db, ...api }
}

/** Fichas de que a pessoa é dona na conta online (para escolher qual jogar numa campanha). */
export async function minhasFichasNaConta() {
  const uid = quemSou().uid
  const todas = await (await armazenamentoNuvemDaConta()).listar()
  return todas
    .filter((a) => a.ownerId === uid)
    .sort((a, b) => (a.info.name || '').localeCompare(b.info.name || '', 'pt-BR'))
}
