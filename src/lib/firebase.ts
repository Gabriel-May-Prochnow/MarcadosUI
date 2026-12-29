// Inicialização do Firebase, carregada sob demanda (import dinâmico): quem usa só o modo local
// não baixa o SDK. Configuração em `firebaseConfiguracao.ts` / `.env.local`.

import { initializeApp, type FirebaseApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { chaveAppCheck, configuracao, usarEmulador } from './firebaseConfiguracao'

let app: FirebaseApp | null = null

export function servicos(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!app) {
    app = initializeApp(configuracao)
    if (chaveAppCheck && !usarEmulador) {
      // Antes de abrir o banco: o primeiro pedido já precisa ir com a prova.
      initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(chaveAppCheck), isTokenAutoRefreshEnabled: true })
    }
    if (usarEmulador) {
      connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true })
      connectFirestoreEmulator(getFirestore(app), '127.0.0.1', 8080)
    }
  }
  return { app, auth: getAuth(app), db: getFirestore(app) }
}
