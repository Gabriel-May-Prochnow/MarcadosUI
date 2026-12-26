// Envia para a conta as descrições extraídas por `npm run descricoes:extrair` (só no PC do dono do site).
//
// Uso:
//   npm run descricoes:enviar -- <chave do livro>                 mostra o plano, não grava nada
//   npm run descricoes:enviar -- <chave do livro> --confirmar     grava
//   ... --sobrescrever   troca também as descrições que já estão na conta (ex.: corrigidas pelo grupo)
//   ... --emulador       usa os emuladores locais (npm run emuladores)
//
// Lê `descricoes-livros/<livro>.json` e grava em `descricoes/<livro>` com o login do firebase-tools
// deste PC (dono do projeto, passa por cima das regras). Sem --sobrescrever, só preenche as entradas
// que ainda não têm descrição na conta, para não desfazer correções feitas pelo botão do catálogo.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { LIVROS } from '../../src/lib/catalogo'
import { LIMITE_DESCRICAO } from '../../src/lib/descricoesTexto'

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const [livro] = args.filter((a) => !a.startsWith('--'))
const confirmar = flags.has('--confirmar')
const sobrescrever = flags.has('--sobrescrever')
const emulador = flags.has('--emulador')

// As perícias não são do catálogo: ficam num documento próprio.
if (!livro || (livro !== 'pericias' && !LIVROS.some((l) => l.chave === livro))) {
  console.error('Uso: npm run descricoes:enviar -- <chave do livro ou "pericias"> [--confirmar] [--sobrescrever] [--emulador]')
  process.exit(1)
}

const PROJETO = emulador ? 'demo-marcadosui' : 'marcadosui'
const FIRESTORE = emulador
  ? `http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents`
const NOME_BASE = `projects/${PROJETO}/databases/(default)/documents`

async function token(): Promise<string> {
  if (emulador) return 'owner'
  const require = createRequire(import.meta.url)
  const auth = require('firebase-tools/lib/auth')
  const conta = auth.getGlobalDefaultAccount()
  if (!conta?.tokens?.refresh_token) throw new Error('O Firebase não está logado neste PC. Rode `npx firebase login` antes.')
  return (await auth.getAccessToken(conta.tokens.refresh_token, [])).access_token as string
}

let cabecalhos: Record<string, string> = {}

async function pedir(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...cabecalhos } })
  if (r.status === 404) return null
  const texto = await r.text()
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${url.replace(/\?.*/, '')}: ${r.status} ${texto.slice(0, 400)}`)
  return texto ? JSON.parse(texto) : {}
}

/** Caminho de campo do Firestore para uma chave do mapa (ids têm hífen: vão entre crases). */
const campo = (id: string) => `textos.\`${id.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\``

async function main() {
  cabecalhos = { Authorization: `Bearer ${await token()}`, ...(emulador ? {} : { 'x-goog-user-project': PROJETO }) }

  const arquivo = join('descricoes-livros', `${livro}.json`)
  const { textos } = JSON.parse(readFileSync(arquivo, 'utf8')) as { textos: Record<string, string> }
  const grandes = Object.entries(textos).filter(([, t]) => t.length > LIMITE_DESCRICAO)
  if (grandes.length) throw new Error(`Descrições acima de ${LIMITE_DESCRICAO} caracteres: ${grandes.map(([id]) => id).join(', ')}`)

  const atual = await pedir(`${FIRESTORE}/descricoes/${livro}`)
  const naConta: Record<string, string> = Object.fromEntries(
    Object.entries((atual?.fields?.textos?.mapValue?.fields ?? {}) as Record<string, { stringValue?: string }>).map(([k, v]) => [k, v.stringValue ?? '']),
  )

  const novas = Object.keys(textos).filter((id) => !naConta[id])
  const diferentes = Object.keys(textos).filter((id) => naConta[id] && naConta[id] !== textos[id])
  const enviar = sobrescrever ? [...novas, ...diferentes] : novas

  console.log(`Livro: ${livro} · no arquivo: ${Object.keys(textos).length} · já na conta: ${Object.keys(naConta).length}`)
  console.log(`Novas: ${novas.length} · diferentes da conta: ${diferentes.length}${sobrescrever ? ' (serão trocadas)' : ' (ficam como estão; use --sobrescrever para trocar)'}`)
  if (diferentes.length) console.log(`  Diferentes: ${diferentes.join(', ')}`)
  if (!enviar.length) return console.log('Nada para enviar.')
  if (!confirmar) return console.log(`\nVai gravar ${enviar.length} descrições em descricoes/${livro}. Rode de novo com --confirmar para gravar.`)

  // Um commit só, com a máscara de campos: as outras descrições do documento não são tocadas.
  const fields = {
    textos: { mapValue: { fields: Object.fromEntries(enviar.map((id) => [id, { stringValue: textos[id] }])) } },
    alterada: { stringValue: '' },
    atualizada: { stringValue: new Date().toISOString() },
  }
  const escrita = {
    update: { name: `${NOME_BASE}/descricoes/${livro}`, fields },
    updateMask: { fieldPaths: [...enviar.map(campo), 'alterada', 'atualizada'] },
  }
  await pedir(`${FIRESTORE}:commit`, { method: 'POST', body: JSON.stringify({ writes: [escrita] }) })

  const depois = await pedir(`${FIRESTORE}/descricoes/${livro}`)
  const total = Object.keys(depois?.fields?.textos?.mapValue?.fields ?? {}).length
  console.log(`Gravado. descricoes/${livro} tem agora ${total} descrições.`)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
