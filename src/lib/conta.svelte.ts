// Login (Google) e escolha do modo de armazenamento: local (este navegador) ou nuvem (Firebase).
// Sem configuração do Firebase no `.env.local`, o site fica só no modo local, como antes.

import { armazenamentoLocal, usarArmazenamento } from './armazenamento'
import { configuracao } from './firebaseConfiguracao'
import type { Usuario } from './acesso'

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
  modo: 'local' as Modo,
  /** Muda a cada troca de modo/conta, para as páginas recarregarem. */
  versao: 0,
})

/** O usuário atual no formato das regras de acesso (`acesso.ts`). */
export function usuarioAcesso(): Usuario {
  return { uid: conta.usuario?.uid ?? null, permitido: conta.permitido, mestreDe: conta.mestreDe }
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
    const { emailPermitido, campanhasComoMestre } = await import('./armazenamentoNuvem')
    const { auth, db } = servicos()
    onAuthStateChanged(auth, async (u) => {
      if (u) {
        conta.usuario = { uid: u.uid, email: u.email ?? '', nome: u.displayName ?? u.email ?? '', foto: u.photoURL ?? '' }
        conta.permitido = !!u.email && (await emailPermitido(db, u.email))
        conta.mestreDe = conta.permitido ? await campanhasComoMestre(db, u.uid) : []
      } else {
        conta.usuario = null
        conta.permitido = false
        conta.mestreDe = []
      }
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
