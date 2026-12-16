#!/usr/bin/env node
// Teste de ida e volta do backup nos emuladores (npm run test:backup):
//   semear → backup → decifrar → importar (validação do site) → comparar
//   → limpar os emuladores → restaurar neles (--emulador) → novo backup → comparar de novo.
// Nunca toca no projeto real: recusa rodar sem FIRESTORE_EMULATOR_HOST.

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { agenteParaDocumento, gerarParDeChaves, lerJson } from './gerado/compartilhado.mjs'

const host = process.env.FIRESTORE_EMULATOR_HOST
if (!host) {
  console.error('Rode pelo npm run test:backup (precisa dos emuladores).')
  process.exit(1)
}
const projeto = process.env.GCLOUD_PROJECT || 'demo-marcadosui'
process.env.GCLOUD_PROJECT = projeto
const aqui = dirname(fileURLToPath(import.meta.url))
const raiz = join(aqui, '..', '..')
const app = initializeApp({ projectId: projeto }, 'teste')
const db = getFirestore(app)
const auth = getAuth(app)
const tmp = mkdtempSync(join(tmpdir(), 'marcados-teste-'))

async function limparEmuladores() {
  await fetch(`http://${host}/emulator/v1/projects/${projeto}/databases/(default)/documents`, { method: 'DELETE' })
}

function rodar(script, args) {
  return execFileSync(process.execPath, [join(aqui, script), ...args], { encoding: 'utf8', env: process.env })
}

function fichasRestauradas(pasta) {
  const dir = join(pasta, 'fichas')
  const porId = new Map()
  for (const nome of readdirSync(dir)) {
    const r = lerJson(readFileSync(join(dir, nome), 'utf8'))
    assert.deepEqual(r.erros, [], `ficha ${nome} não importa`)
    porId.set(r.agentes[0].id, r.agentes[0])
  }
  return porId
}

async function semear() {
  const exemplo = lerJson(readFileSync(join(raiz, 'exemplos', 'agente-exemplo.json'), 'utf8')).agentes[0]
  const fichas = []
  for (let i = 0; i < 3; i++) {
    const a = structuredClone(exemplo)
    a.id = `ficha-${i}`
    a.info.name = ['Iara Vasconcelos', 'Obá Occean', 'Roberto Córdova'][i]
    a.ownerId = i < 2 ? 'uid-mestre' : 'uid-jogador'
    a.campaignId = i === 0 ? 'camp1' : ''
    a.info.photoUrl = 'data:image/webp;base64,' + 'F'.repeat(1000 + i) // pequena: fica no documento
    if (a.abilities[0]) a.abilities[0].image = 'data:image/webp;base64,' + String.fromCharCode(65 + i).repeat(300_000) // grande: subcoleção
    fichas.push(a)
    const { doc, imagens } = await agenteParaDocumento(a, i < 2 ? 'Mestre' : 'Jogador')
    await db.collection('agentes').doc(a.id).set(doc)
    for (const [hash, dados] of imagens) await db.collection('agentes').doc(a.id).collection('imagens').doc(hash).set({ dados })
  }
  await db.collection('agentes').doc('ficha-0').collection('imagens').doc('orfa').set({ dados: 'data:image/webp;base64,AAAA' })
  const camp = db.collection('campanhas').doc('camp1')
  await camp.set({ name: 'Mesa de teste', gmUid: 'uid-mestre', gmName: 'Mestre', members: ['uid-jogador'], createdAt: Timestamp.fromDate(new Date('2026-12-01T20:00:00Z')) })
  await camp.collection('privado').doc('convite').set({ codigo: 'segredo-do-convite' })
  await camp.collection('membros').doc('uid-jogador').set({ name: 'Jogador', convite: 'segredo-do-convite', joinedAt: Timestamp.now() })
  for (let i = 0; i < 5; i++) await camp.collection('rolagens').doc(`r${i}`).set({ total: i, playerName: 'Jogador', createdAt: Timestamp.now() })
  await camp.collection('secretas').doc('s1').set({ total: 20, playerName: 'Mestre' })
  await db.collection('usuarios').doc('uid-mestre').set({ fichas: ['ficha-0', 'ficha-1'], alterada: Timestamp.now() })
  await db.collection('usuarios').doc('uid-jogador').set({ fichas: ['ficha-2'], alterada: Timestamp.now() })
  await db.collection('mestres').doc('uid-mestre').set({ campanhas: ['camp1'], alterada: Timestamp.now() })
  await db.collection('permitidos').doc('mestre@exemplo.com').set({})
  await db.collection('permitidos').doc('sumido@exemplo.com').set({})
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    await auth.createUser({ uid: 'uid-mestre', email: 'mestre@exemplo.com', displayName: 'Mestre' })
    await auth.createUser({ uid: 'uid-jogador', email: 'jogador@exemplo.com', displayName: 'Jogador' })
  }
  return fichas
}

async function principal() {
  await limparEmuladores()
  const originais = await semear()
  const par = await gerarParDeChaves()
  const chavePrivada = join(tmp, 'chave-age.txt')
  writeFileSync(chavePrivada, par.arquivo)
  writeFileSync(join(tmp, 'age-publica.txt'), par.publica + '\n')
  writeFileSync(join(tmp, 'config.json'), JSON.stringify({ chavePublica: 'age-publica.txt', saida: 'backups' }))

  // 1. backup
  console.log(rodar('backup-firestore.mjs', ['--config', join(tmp, 'config.json')]).trim())
  const status = JSON.parse(readFileSync(join(tmp, 'backups', 'ultimo-backup.json'), 'utf8'))
  assert.equal(status.ok, true)
  assert.equal(status.contagens.fichas, 3)
  assert.equal(status.contagens.rolagens, 5, 'secretas ficam de fora por padrão')
  assert.equal(status.problemas.imagensOrfas, 1)
  const textoStatus = JSON.stringify(status)
  for (const proibido of ['Iara', 'Mestre', 'exemplo.com', 'segredo']) assert.ok(!textoStatus.includes(proibido), `ultimo-backup.json tem "${proibido}"`)
  const arquivo = join(tmp, 'backups', status.arquivo)
  assert.ok(!readFileSync(arquivo).includes('Iara'), 'o backup não está cifrado')
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) assert.equal(status.problemas.permitidosQueNuncaEntraram, 1)

  // 2. decifrar, importar e comparar
  console.log(rodar('restaurar-backup.mjs', [arquivo, '--chave', chavePrivada, '--verificar']).trim())
  rodar('restaurar-backup.mjs', [arquivo, '--chave', chavePrivada, '--saida', join(tmp, 'restaurado1')])
  const restauradas = fichasRestauradas(join(tmp, 'restaurado1'))
  for (const a of originais) assert.deepEqual(restauradas.get(a.id), a, `ficha ${a.info.name} mudou no backup`)
  const campanha = JSON.parse(readFileSync(join(tmp, 'restaurado1', 'firestore', 'campanhas', 'camp1.json'), 'utf8'))
  assert.equal(campanha.convite, undefined, 'o código do convite não entra por padrão')
  assert.equal(campanha.secretas, undefined)
  assert.equal(campanha.doc.createdAt.__tipo, 'timestamp')
  const todas = lerJson(readFileSync(join(tmp, 'restaurado1', 'todas-as-fichas.json'), 'utf8'))
  assert.equal(todas.agentes.length, 3)

  rodar('restaurar-backup.mjs', [arquivo, '--chave', chavePrivada, '--relatorio', '--pasta', tmp])
  const relatorio = readFileSync(join(tmp, `relatorio-${status.data}.md`), 'utf8')
  assert.match(relatorio, /orfa/)

  // 3. restaurar nos emuladores vazios e fazer outro backup: tem de dar o mesmo resultado
  await limparEmuladores()
  console.log(rodar('restaurar-backup.mjs', [arquivo, '--chave', chavePrivada, '--emulador']).trim())
  const doc = (await db.collection('campanhas').doc('camp1').get()).data()
  assert.ok(doc.createdAt instanceof Timestamp, 'createdAt voltou como Timestamp')
  rodar('backup-firestore.mjs', ['--config', join(tmp, 'config.json'), '--saida', join(tmp, 'backups2')])
  const status2 = JSON.parse(readFileSync(join(tmp, 'backups2', 'ultimo-backup.json'), 'utf8'))
  assert.equal(status2.ok, true)
  rodar('restaurar-backup.mjs', [join(tmp, 'backups2', status2.arquivo), '--chave', chavePrivada, '--saida', join(tmp, 'restaurado2')])
  const restauradas2 = fichasRestauradas(join(tmp, 'restaurado2'))
  for (const a of originais) assert.deepEqual(restauradas2.get(a.id), a, `ficha ${a.info.name} mudou depois de restaurar nos emuladores`)
  assert.equal(status2.contagens.rolagens, 5)
  assert.equal(status2.problemas.imagensOrfas, 0, 'a imagem órfã não volta na restauração (só as usadas)')

  // 4. chave errada não abre
  const outra = await gerarParDeChaves()
  writeFileSync(join(tmp, 'outra.txt'), outra.arquivo)
  assert.throws(() => rodar('restaurar-backup.mjs', [arquivo, '--chave', join(tmp, 'outra.txt'), '--verificar']))

  console.log('Ida e volta ok.')
}

try {
  await principal()
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(0)
