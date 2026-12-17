// Auditoria de acesso às fichas (só leitura, no PC do dono do site): `npm run auditar`.
//
// 1. Confere se as regras publicadas no Firestore são exatamente as do `firestore.rules` deste
//    checkout (as regras é que bloqueiam de verdade).
// 2. Lista cada ficha na conta e quem consegue vê-la segundo essas regras: o dono e, se a ficha
//    estiver numa campanha, o mestre dela. Aponta fichas sem dono ou com dono desconhecido.
//
// Usa o login do `npx firebase login` deste PC, como o `entregar-ficha.ts`. Não grava nada.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const PROJETO = 'marcadosui'
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents`

async function token(): Promise<string> {
  const require = createRequire(import.meta.url)
  const auth = require('firebase-tools/lib/auth')
  const conta = auth.getGlobalDefaultAccount()
  if (!conta?.tokens?.refresh_token) throw new Error('O Firebase não está logado neste PC. Rode `npx firebase login` antes.')
  return (await auth.getAccessToken(conta.tokens.refresh_token, [])).access_token as string
}

let cabecalhos: Record<string, string> = {}

async function pedir(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...cabecalhos, ...(init.headers ?? {}) } })
  const texto = await r.text()
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${url.replace(/\?.*/, '')}: ${r.status} ${texto.slice(0, 400)}`)
  return texto ? JSON.parse(texto) : {}
}

function deValor(v: any): unknown {
  if ('nullValue' in v) return null
  if ('stringValue' in v) return v.stringValue
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(deValor)
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, deValor(x)]))
  return undefined
}

async function colecao(nome: string, campos: string[]) {
  const docs: { id: string; dados: Record<string, any> }[] = []
  let pagina = ''
  do {
    const mascara = campos.map((c) => `mask.fieldPaths=${c}`).join('&')
    const d = await pedir(`${FIRESTORE}/${nome}?pageSize=300&${mascara}${pagina ? `&pageToken=${pagina}` : ''}`)
    for (const doc of d.documents ?? []) {
      docs.push({
        id: String(doc.name).split('/').pop()!,
        dados: Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, x]) => [k, deValor(x)])),
      })
    }
    pagina = d.nextPageToken ?? ''
  } while (pagina)
  return docs
}

const normalizar = (s: string) => s.replace(/\r\n/g, '\n').trim()

async function main() {
  cabecalhos = { Authorization: `Bearer ${await token()}`, 'x-goog-user-project': PROJETO }

  // 1. Regras publicadas x regras deste checkout.
  const release = await pedir(`https://firebaserules.googleapis.com/v1/projects/${PROJETO}/releases/cloud.firestore`)
  const ruleset = await pedir(`https://firebaserules.googleapis.com/v1/${release.rulesetName}`)
  const publicadas = normalizar(ruleset.source.files.map((f: { content: string }) => f.content).join('\n'))
  const locais = normalizar(readFileSync('firestore.rules', 'utf8'))
  const regrasOk = publicadas === locais
  console.log(`Regras publicadas (${release.updateTime}): ${regrasOk ? 'IGUAIS ao firestore.rules deste checkout' : 'DIFERENTES do firestore.rules deste checkout!'}`)
  const linhaVer = publicadas.split('\n').find((l) => l.includes('ehDono(f) ||') && l.includes('podeVer') === false)
  console.log(`  Quem vê uma ficha: ${linhaVer?.trim() ?? '(não achei a linha de podeVer)'}`)

  // 2. Fichas e quem as vê.
  const fichas = await colecao('agentes', ['name', 'ownerId', 'ownerName', 'campaignId'])
  const campanhas = new Map((await colecao('campanhas', ['name', 'gmUid'])).map((c) => [c.id, c.dados]))
  const uids = [...new Set([...fichas.map((f) => f.dados.ownerId), ...[...campanhas.values()].map((c) => c.gmUid)].filter(Boolean))]
  const emails = new Map<string, string>()
  if (uids.length) {
    const r = await pedir(`https://identitytoolkit.googleapis.com/v1/projects/${PROJETO}/accounts:lookup`, {
      method: 'POST',
      body: JSON.stringify({ localId: uids }),
    })
    for (const u of r.users ?? []) emails.set(u.localId, u.email ?? u.localId)
  }
  const quem = (uid: string | null | undefined) => (uid ? (emails.get(uid) ?? `uid desconhecido ${uid}`) : 'NINGUÉM (sem dono)')

  console.log(`\n${fichas.length} ficha(s) na conta:`)
  let problemas = 0
  for (const f of fichas.sort((a, b) => quem(a.dados.ownerId).localeCompare(quem(b.dados.ownerId)))) {
    const dono = quem(f.dados.ownerId)
    if (!f.dados.ownerId || !emails.has(f.dados.ownerId)) problemas++
    const c = f.dados.campaignId ? campanhas.get(f.dados.campaignId) : undefined
    const mestre = c && c.gmUid !== f.dados.ownerId ? `; também o mestre da campanha "${c.name}": ${quem(c.gmUid)}` : ''
    console.log(`  "${f.dados.name || 'sem nome'}" → vê: ${dono} (dono)${mestre}`)
  }
  // Listas de fichas por pessoa (limite de 5) com ids que não existem mais ocupam vaga à toa.
  const existentes = new Set(fichas.map((f) => f.id))
  for (const u of await colecao('usuarios', ['fichas'])) {
    const sobrando = ((u.dados.fichas as string[] | undefined) ?? []).filter((id) => !existentes.has(id))
    if (sobrando.length) {
      problemas++
      console.log(`  Lista de fichas de ${quem(u.id)} cita ${sobrando.length} ficha(s) que não existe(m) mais: ${sobrando.join(', ')}`)
    }
  }

  console.log(`\n${regrasOk && !problemas ? 'Tudo certo.' : `Atenção: ${regrasOk ? '' : 'regras diferentes; '}${problemas} problema(s) acima.`}`)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
