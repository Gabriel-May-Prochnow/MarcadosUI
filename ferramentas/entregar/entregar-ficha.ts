// Entrega fichas direto na conta de um jogador, sem ele precisar importar (só no PC do dono do site).
//
// Uso (veja LEIA-ME.md ao lado):
//   npm run entregar -- <arquivo.json> <email do jogador>              mostra o plano, não grava nada
//   npm run entregar -- <arquivo.json> <email do jogador> --confirmar  grava
//   ... --substituir   permite trocar uma ficha que já está na conta do jogador (atualização)
//   ... --emulador     usa os emuladores locais (npm run emuladores) em vez do projeto real
//
// Como funciona: usa o login do Firebase que já está no PC (`npx firebase login`, conta dona do
// projeto). Com essa credencial do Google, o Firestore não aplica as regras de segurança, por isso
// o script confere sozinho o que as regras confeririam: o jogador precisa ter entrado no site uma
// vez (para existir o uid), a ficha não pode ser de outra pessoa e o limite de 5 fichas vale.
// O documento é montado com o mesmo código do site (`agenteParaDocumento`), então o resultado é
// igual ao de uma importação feita pelo próprio jogador.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { lerJson } from '../../src/lib/importacao'
import { agenteParaDocumento, documentoParaAgente, imagensReferenciadas, type DocumentoFicha } from '../../src/lib/nuvemMapeamento'
import { LIMITE_FICHAS } from '../../src/lib/acesso'
import type { Agente } from '../../src/lib/esquema'

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const [arquivo, emailBruto] = args.filter((a) => !a.startsWith('--'))
const confirmar = flags.has('--confirmar')
const substituir = flags.has('--substituir')
const emulador = flags.has('--emulador')

if (!arquivo || !emailBruto) {
  console.error('Uso: npm run entregar -- <arquivo.json> <email do jogador> [--confirmar] [--substituir] [--emulador]')
  process.exit(1)
}
const email = emailBruto.trim().toLowerCase()

const PROJETO = emulador ? 'demo-marcadosui' : 'marcadosui'
const FIRESTORE = emulador
  ? `http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents`
  : `https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents`
const NOME_BASE = `projects/${PROJETO}/databases/(default)/documents`
const AUTH = emulador
  ? `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJETO}`
  : `https://identitytoolkit.googleapis.com/v1/projects/${PROJETO}`

// ---------- Credencial ----------

async function token(): Promise<string> {
  if (emulador) return 'owner'
  // O firebase-tools guarda o login do `npx firebase login`; o script só pede um token de acesso
  // novo a partir dele (nada é mostrado nem gravado).
  const require = createRequire(import.meta.url)
  const auth = require('firebase-tools/lib/auth')
  const conta = auth.getGlobalDefaultAccount()
  if (!conta?.tokens?.refresh_token) throw new Error('O Firebase não está logado neste PC. Rode `npx firebase login` antes.')
  const t = await auth.getAccessToken(conta.tokens.refresh_token, [])
  return t.access_token as string
}

let cabecalhos: Record<string, string> = {}

async function pedir(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...cabecalhos, ...(init.headers ?? {}) } })
  if (r.status === 404) return null
  const texto = await r.text()
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${url.replace(/\?.*/, '')}: ${r.status} ${texto.slice(0, 400)}`)
  return texto ? JSON.parse(texto) : {}
}

// ---------- Valores do Firestore (formato REST) ----------

type Valor = Record<string, unknown>

function paraValor(v: unknown): Valor {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(paraValor) } }
  if (typeof v === 'object') return { mapValue: { fields: paraCampos(v as Record<string, unknown>) } }
  throw new Error(`Tipo não suportado: ${typeof v}`)
}

function paraCampos(o: Record<string, unknown>): Record<string, Valor> {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, paraValor(v)]))
}

function deValor(v: any): unknown {
  if ('nullValue' in v) return null
  if ('stringValue' in v) return v.stringValue
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('timestampValue' in v) return v.timestampValue
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(deValor)
  if ('mapValue' in v) return deCampos(v.mapValue.fields ?? {})
  return undefined
}

function deCampos(f: Record<string, any>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, deValor(v)]))
}

async function lerDoc(caminho: string): Promise<Record<string, unknown> | null> {
  const d = await pedir(`${FIRESTORE}/${caminho}`)
  return d ? deCampos(d.fields ?? {}) : null
}

async function idsDaColecao(caminho: string): Promise<string[]> {
  const ids: string[] = []
  let pagina = ''
  do {
    const d = await pedir(`${FIRESTORE}/${caminho}?pageSize=300&mask.fieldPaths=__name__${pagina ? `&pageToken=${pagina}` : ''}`)
    for (const doc of d?.documents ?? []) ids.push(String(doc.name).split('/').pop()!)
    pagina = d?.nextPageToken ?? ''
  } while (pagina)
  return ids
}

// ---------- Plano ----------

async function main() {
  cabecalhos = { Authorization: `Bearer ${await token()}`, ...(emulador ? {} : { 'x-goog-user-project': PROJETO }) }

  const leitura = lerJson(readFileSync(arquivo, 'utf8'), arquivo)
  for (const e of leitura.erros) console.error(`Erro em ${e.origem}: ${e.mensagem} ${e.detalhes.join("; ")}`)
  for (const a of leitura.avisos) console.warn(`Aviso (${a.nome}): ${a.mensagens.join('; ')}`)
  if (!leitura.agentes.length) throw new Error('Nenhuma ficha válida no arquivo.')

  const busca = await pedir(`${AUTH}/accounts:lookup`, { method: 'POST', body: JSON.stringify({ email: [email] }) })
  const pessoa = busca?.users?.[0]
  if (!pessoa?.localId) {
    throw new Error(`Ninguém com o e-mail ${email} entrou no site ainda. Peça para a pessoa entrar uma vez com o Google e rode de novo.`)
  }
  const uid = pessoa.localId as string
  const nome = (pessoa.displayName as string | undefined) || email.split('@')[0]
  if (!(await lerDoc(`permitidos/${encodeURIComponent(email)}`))) {
    console.warn(`Atenção: ${email} não está em "permitidos". A ficha fica gravada, mas a pessoa só a vê depois de liberada.`)
  }

  const usuario = await lerDoc(`usuarios/${uid}`)
  const fichasDaPessoa = new Set((usuario?.fichas as string[] | undefined) ?? [])
  const agora = new Date().toISOString()
  const escritas: Valor[] = []
  const linhas: string[] = []

  for (const original of leitura.agentes) {
    const id = original.id
    const existente = (await lerDoc(`agentes/${id}`)) as unknown as DocumentoFicha | null
    const titulo = `"${original.info.name || 'sem nome'}" (${id})`
    if (existente && existente.ownerId !== uid) {
      throw new Error(`${titulo} já está na conta de outra pessoa (${existente.ownerName || existente.ownerId}). Nada foi gravado.`)
    }
    if (existente && !substituir) {
      throw new Error(
        `${titulo} já está na conta de ${nome} (alterada em ${existente.updatedAt}). Para trocar pela versão do arquivo, rode de novo com --substituir. Nada foi gravado.`,
      )
    }
    if (!existente && !fichasDaPessoa.has(id) && fichasDaPessoa.size >= LIMITE_FICHAS) {
      throw new Error(`${nome} já tem ${LIMITE_FICHAS} fichas na conta (o limite). Nada foi gravado.`)
    }

    // Campanha e compartilhamento que já estão na conta continuam como estão.
    const agente: Agente = {
      ...original,
      ownerId: uid,
      campaignId: existente ? existente.campaignId : null,
      sharing: existente
        ? { private: existente.private, gmCanEdit: existente.gmCanEdit, anyoneCanEdit: existente.anyoneCanEdit }
        : original.sharing,
      updatedAt: agora,
    }
    const { doc, imagens } = await agenteParaDocumento(agente, existente?.ownerName || nome)
    const antigas = existente ? await idsDaColecao(`agentes/${id}/imagens`) : []

    for (const [hash, dados] of imagens) {
      if (!antigas.includes(hash)) escritas.push({ update: { name: `${NOME_BASE}/agentes/${id}/imagens/${hash}`, fields: paraCampos({ dados }) } })
    }
    escritas.push({ update: { name: `${NOME_BASE}/agentes/${id}`, fields: paraCampos(doc as unknown as Record<string, unknown>) } })
    for (const hash of antigas) {
      if (!imagens.has(hash)) escritas.push({ delete: `${NOME_BASE}/agentes/${id}/imagens/${hash}` })
    }
    fichasDaPessoa.add(id)
    linhas.push(`  ${existente ? 'ATUALIZAR' : 'CRIAR'} ${titulo}: ${imagens.size} imagem(ns), ${Math.round(doc.json.length / 1024)} KB`)
  }
  escritas.push({
    update: {
      name: `${NOME_BASE}/usuarios/${uid}`,
      fields: paraCampos({ fichas: [...fichasDaPessoa], alterada: leitura.agentes.at(-1)!.id }),
    },
  })

  console.log(`Projeto: ${PROJETO}${emulador ? ' (emuladores)' : ''}`)
  console.log(`Para: ${nome} <${email}>`)
  console.log(linhas.join('\n'))
  console.log(`  Fichas na conta depois: ${fichasDaPessoa.size} de ${LIMITE_FICHAS}`)

  if (!confirmar) {
    console.log('\nNada foi gravado. Para gravar, rode de novo com --confirmar.')
    return
  }

  // Tudo num commit só: ou entra tudo, ou nada (limite: 500 escritas e 10 MiB por commit).
  await pedir(`${FIRESTORE}:commit`, { method: 'POST', body: JSON.stringify({ writes: escritas }) })

  // Confere lendo de volta como o site leria.
  for (const original of leitura.agentes) {
    const d = (await lerDoc(`agentes/${original.id}`)) as unknown as DocumentoFicha
    const mapa = new Map<string, string>()
    for (const hash of imagensReferenciadas(d.json)) {
      const img = await lerDoc(`agentes/${original.id}/imagens/${hash}`)
      if (!img) throw new Error(`Imagem ${hash} faltando depois de gravar.`)
      mapa.set(hash, img.dados as string)
    }
    const lido = await documentoParaAgente(d, mapa)
    const igual = JSON.stringify({ ...lido, updatedAt: '' }) === JSON.stringify({ ...original, ownerId: uid, campaignId: lido.campaignId, sharing: lido.sharing, updatedAt: '' })
    if (!igual) throw new Error(`"${original.info.name}" gravada, mas a leitura de volta não bateu com o arquivo.`)
  }
  console.log(`\nGravado e conferido. ${nome} já vê ${leitura.agentes.length === 1 ? 'a ficha' : 'as fichas'} em "Na conta" (recarregar a página).`)
}

main().catch((e) => {
  console.error(`\n${e instanceof Error ? e.message : e}`)
  process.exit(1)
})
