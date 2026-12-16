// Inicialização do Firebase, carregada sob demanda (import dinâmico): quem usa só o modo local
// não baixa o SDK. Configuração em `firebaseConfiguracao.ts` / `.env.local`.

import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'
import { configuracao } from './firebaseConfiguracao'

let app: FirebaseApp | null = null

export function servicos(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  app ??= initializeApp(configuracao)
  return { app, auth: getAuth(app), db: getFirestore(app) }
}
