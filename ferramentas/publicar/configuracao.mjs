// Grava o `.env.local` da montagem com a configuração pública do Firebase, lida do próprio site no
// ar (endereço reservado do Firebase Hosting). Não é segredo: já vai no código que todos baixam.
import { appendFileSync, writeFileSync } from 'node:fs'

const r = await fetch('https://marcadosui.web.app/__/firebase/init.json', { cache: 'no-store' })
if (!r.ok) throw new Error(`Não consegui ler a configuração do Firebase: ${r.status}`)
const c = await r.json()

const campos = {
  VITE_FIREBASE_API_KEY: c.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: c.authDomain,
  VITE_FIREBASE_PROJECT_ID: c.projectId,
  VITE_FIREBASE_STORAGE_BUCKET: c.storageBucket,
  VITE_FIREBASE_MESSAGING_SENDER_ID: c.messagingSenderId,
  VITE_FIREBASE_APP_ID: c.appId,
}
// Sem isto o site iria ao ar só com o modo local, sem login.
const faltando = Object.keys(campos).filter((k) => !/^[\w.:-]+$/.test(campos[k] ?? ''))
if (faltando.length) throw new Error(`Faltam campos na configuração do Firebase: ${faltando.join(', ')}`)
if (c.projectId !== 'marcadosui' || !/^\d+$/.test(c.messagingSenderId)) throw new Error('A configuração lida não é a do projeto marcadosui.')

writeFileSync('.env.local', Object.entries(campos).map(([k, v]) => `${k}=${v}\n`).join(''))
// O "messagingSenderId" é o número do projeto, que o login sem chave usa.
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `projeto=${c.messagingSenderId}\n`)
console.log('Configuração do Firebase pronta.')
