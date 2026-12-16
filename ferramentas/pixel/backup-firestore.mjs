#!/usr/bin/env node
// Backup diário cifrado do Firestore (roda no Pixel, pelo crond; também roda no PC contra os emuladores).
//
// Lê o banco só com permissão de leitura, monta uma ficha de exportação por agente (com as imagens de volta),
// empacota tudo em memória (tar → gzip → age) e grava `marcados-AAAA-MM-DD.tar.gz.age`. Nada aberto vai para o disco.
// Também grava `ultimo-backup.json`, só com números (fica aberto no Pixel, que está sem PIN).
//
// Configuração: `config.json` ao lado do script (ou --config caminho). Campos (todos opcionais):
//   chave         conta de serviço só de leitura (padrão: chave.json ao lado do script)
//   chavePublica  arquivo com a chave pública do age (padrão: age-publica.txt)
//   saida         pasta dos backups (padrão: backups/)
//   meses         retenção: guarda os backups dos últimos N meses do calendário (padrão: 3)
//   ntfy          endereço do tópico (ex.: https://ntfy.sh/marcados-xxxx); manda só "ok" ou "falhou"
//   ntfyQuando    "sempre" (padrão) ou "falha"
//   secretas, convites  incluir rolagens secretas e códigos de convite (padrão: false)
// Com FIRESTORE_EMULATOR_HOST definido, usa os emuladores (projeto demo-marcadosui) e não precisa de chave.
//
// Precisa de: npm run pixel:build (gera gerado/compartilhado.mjs) e o pacote firebase-admin.

import { existsSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import {
  dataLocal,
  empacotar,
  escolherParaApagar,
  lerChavePublica,
  montarPacote,
  nomeDoBackup,
  paraJsonSimples,
  resumoPublico,
} from './gerado/compartilhado.mjs'

const VERSAO_SCRIPT = 1
const aqui = dirname(fileURLToPath(import.meta.url))

const { values: args } = parseArgs({
  options: {
    config: { type: 'string' },
    saida: { type: 'string' },
    'sem-retencao': { type: 'boolean', default: false },
  },
})

function lerConfig() {
  const caminho = resolve(args.config ?? join(aqui, 'config.json'))
  const base = existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : {}
  const rel = (v, padrao) => resolve(dirname(caminho), v ?? padrao)
  return {
    chave: rel(base.chave, 'chave.json'),
    chavePublica: rel(base.chavePublica, 'age-publica.txt'),
    saida: args.saida ? resolve(args.saida) : rel(base.saida, 'backups'),
    meses: base.meses ?? 3,
    ntfy: base.ntfy ?? '',
    ntfyQuando: base.ntfyQuando ?? 'sempre',
    secretas: base.secretas ?? false,
    convites: base.convites ?? false,
  }
}

async function abrirBanco(config) {
  const { initializeApp, cert } = await import('firebase-admin/app')
  const { getFirestore } = await import('firebase-admin/firestore')
  const { getAuth } = await import('firebase-admin/auth')
  let app
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    app = initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-marcadosui' }, 'backup')
  } else {
    if (!existsSync(config.chave)) throw new Error(`Falta a chave da conta de serviço (${config.chave}).`)
    const conta = JSON.parse(readFileSync(config.chave, 'utf8'))
    app = initializeApp({ credential: cert(conta), projectId: conta.project_id }, 'backup')
  }
  return { db: getFirestore(app), auth: getAuth(app), projeto: app.options.projectId ?? '' }
}

/** Lê o banco inteiro (só leitura). Devolve o instantâneo e quantos documentos leu. */
async function lerBanco(db, auth, projeto, config) {
  let leituras = 0
  const colecao = async (ref) => {
    const snap = await ref.get()
    leituras += Math.max(1, snap.size)
    return Object.fromEntries(snap.docs.map((d) => [d.id, paraJsonSimples(d.data())]))
  }

  const agentes = []
  for (const [id, doc] of Object.entries(await colecao(db.collection('agentes')))) {
    const imagens = {}
    for (const [hash, img] of Object.entries(await colecao(db.collection('agentes').doc(id).collection('imagens')))) {
      if (typeof img.dados === 'string') imagens[hash] = img.dados
    }
    agentes.push({ id, doc, imagens })
  }

  const campanhas = []
  for (const [id, doc] of Object.entries(await colecao(db.collection('campanhas')))) {
    const ref = db.collection('campanhas').doc(id)
    const c = { id, doc, membros: await colecao(ref.collection('membros')), rolagens: await colecao(ref.collection('rolagens')) }
    if (config.secretas) c.secretas = await colecao(ref.collection('secretas'))
    if (config.convites) {
      const conv = await ref.collection('privado').doc('convite').get()
      leituras++
      if (conv.exists) c.convite = paraJsonSimples(conv.data())
    }
    campanhas.push(c)
  }

  // Contas de login: precisa do papel de leitura do Authentication; sem ele, o relatório pula essa parte.
  let contas = null
  try {
    contas = []
    let pagina
    do {
      const r = await auth.listUsers(1000, pagina)
      for (const u of r.users) {
        contas.push({
          uid: u.uid,
          email: u.email ?? '',
          nome: u.displayName ?? '',
          criadaEm: u.metadata.creationTime ?? '',
          ultimoLogin: u.metadata.lastSignInTime ?? '',
        })
      }
      pagina = r.pageToken
    } while (pagina)
  } catch {
    contas = null
  }

  const inst = {
    geradoEm: new Date().toISOString(),
    projeto,
    agentes,
    campanhas,
    usuarios: await colecao(db.collection('usuarios')),
    mestres: await colecao(db.collection('mestres')),
    permitidos: await colecao(db.collection('permitidos')),
    contas,
  }
  return { inst, leituras }
}

async function avisar(config, ok) {
  if (!config.ntfy || (ok && config.ntfyQuando === 'falha')) return
  try {
    await fetch(config.ntfy, {
      method: 'POST',
      body: ok ? 'Backup das fichas: ok' : 'Backup das fichas: FALHOU',
      headers: { Title: 'Backup das fichas', Priority: ok ? 'min' : 'high', Tags: ok ? 'white_check_mark' : 'warning' },
    })
  } catch {
    // sem internet: o aviso fica para a tarefa do PC (backup com mais de 2 dias)
  }
}

function gravarAtomico(caminho, dados) {
  const tmp = `${caminho}.tmp`
  writeFileSync(tmp, dados, { mode: 0o600 })
  renameSync(tmp, caminho)
}

async function principal() {
  const config = lerConfig()
  const inicio = new Date()
  const status = { versaoScript: VERSAO_SCRIPT, ok: false, data: dataLocal(inicio), inicio: inicio.toISOString() }
  mkdirSync(config.saida, { recursive: true })
  try {
    if (!existsSync(config.chavePublica)) throw new Error(`Falta a chave pública do age (${config.chavePublica}).`)
    const chavePublica = lerChavePublica(readFileSync(config.chavePublica, 'utf8'))
    const { db, auth, projeto } = await abrirBanco(config)
    const { inst, leituras } = await lerBanco(db, auth, projeto, config)
    const { entradas, resumo } = await montarPacote(inst)
    const cifrado = await empacotar(entradas, chavePublica, inicio)
    const arquivo = nomeDoBackup(status.data)
    gravarAtomico(join(config.saida, arquivo), cifrado)

    let apagados = []
    if (!args['sem-retencao']) {
      apagados = escolherParaApagar(readdirSync(config.saida), status.data, config)
      for (const nome of apagados) unlinkSync(join(config.saida, nome))
    }
    Object.assign(status, {
      ok: true,
      arquivo,
      tamanhoBytes: cifrado.length,
      leituras,
      ...resumoPublico(resumo),
      apagados: apagados.length,
    })
  } catch (e) {
    status.erro = e instanceof Error ? e.message : String(e)
  }
  status.fim = new Date().toISOString()
  status.duracaoSegundos = Math.round((Date.parse(status.fim) - inicio.getTime()) / 1000)
  gravarAtomico(join(config.saida, 'ultimo-backup.json'), JSON.stringify(status, null, 2) + '\n')
  await avisar(config, status.ok)
  if (status.ok) {
    const c = status.contagens
    console.log(`Backup ok: ${status.arquivo} (${Math.round(status.tamanhoBytes / 1024)} KB, ${c.fichas} fichas, ${c.campanhas} campanhas, ${status.leituras} leituras).`)
    if (c.fichasComErro) console.log(`Atenção: ${c.fichasComErro} ficha(s) não puderam ser montadas; o documento original foi guardado.`)
  } else {
    console.error(`Backup FALHOU: ${status.erro}`)
    process.exitCode = 1
  }
}

await principal()
// O firebase-admin deixa conexões abertas; o processo do crond tem de terminar.
process.exit(process.exitCode ?? 0)
