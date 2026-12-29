// Configuração pública do Firebase, lida do `.env.local` (fora do git). Arquivo separado de
// `firebase.ts` para saber se a nuvem está disponível sem carregar o SDK.
// A segurança não depende destas chaves, e sim de `firestore.rules`.

const env = import.meta.env

/**
 * Modo de teste local (`npm run dev:emulador`): login e banco nos emuladores do Firebase, num
 * projeto de demonstração. Nada vai para o projeto real.
 */
export const usarEmulador = env.VITE_FIREBASE_EMULADOR === '1'

/**
 * Chave pública do App Check (reCAPTCHA Enterprise): com ela, o banco pode recusar pedidos que não vêm do
 * site. Vazia = desligado. Como ligar: `ferramentas/publicar/LEIA-ME.md`.
 */
export const chaveAppCheck: string = ''

export const configuracao = {
  apiKey: (usarEmulador ? env.VITE_FIREBASE_API_KEY || 'demo' : env.VITE_FIREBASE_API_KEY) as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: (usarEmulador ? 'demo-marcadosui' : env.VITE_FIREBASE_PROJECT_ID) as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
}
