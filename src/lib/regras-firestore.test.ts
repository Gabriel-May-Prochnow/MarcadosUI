/// <reference types="node" />
// Testes de firestore.rules no emulador do Firestore. Só rodam com o emulador ligado:
//   npm run test:regras   (firebase emulators:exec, precisa de Java)
// No `npm test` comum ficam pulados.

import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, getDocs, collection, query, setDoc, updateDoc, where } from 'firebase/firestore'

const host = process.env.FIRESTORE_EMULATOR_HOST
const comEmulador = describe.runIf(!!host)

const EMAILS: Record<string, string> = {
  dono: 'dono@exemplo.com',
  mestre: 'mestre@exemplo.com',
  jogador: 'jogador@exemplo.com',
  estranho: 'estranho@exemplo.com',
}

const ficha = (m: Record<string, unknown> = {}) => ({
  version: 1,
  json: '{}',
  name: 'Agente',
  ownerName: 'Dono',
  updatedAt: '2026-12-16T00:00:00.000Z',
  ownerId: 'dono',
  campaignId: 'camp1',
  private: false,
  gmCanEdit: true,
  anyoneCanEdit: false,
  ...m,
})

comEmulador('firestore.rules (emulador)', () => {
  let env: RulesTestEnvironment

  const como = (uid: keyof typeof EMAILS) =>
    env.authenticatedContext(uid, { email: EMAILS[uid], email_verified: true }).firestore()

  beforeAll(async () => {
    const [h, p] = host!.split(':')
    env = await initializeTestEnvironment({
      projectId: 'demo-marcadosui',
      firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: h, port: Number(p) },
    })
  })

  afterAll(async () => {
    await env?.cleanup()
  })

  beforeEach(async () => {
    await env.clearFirestore()
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      for (const uid of ['dono', 'mestre', 'jogador']) await setDoc(doc(db, 'permitidos', EMAILS[uid]), {})
      await setDoc(doc(db, 'campanhas', 'camp1'), { name: 'Campanha', gmUid: 'mestre' })
      await setDoc(doc(db, 'agentes', 'publica'), ficha())
      await setDoc(doc(db, 'agentes', 'privada'), ficha({ private: true }))
      await setDoc(doc(db, 'agentes', 'privada', 'imagens', 'h1'), { dados: 'data:image/webp;base64,AA' })
    })
  })

  it('lista de permitidos: cada um lê só o próprio e-mail; ninguém grava', async () => {
    await assertSucceeds(getDoc(doc(como('jogador'), 'permitidos', EMAILS.jogador)))
    await assertFails(getDoc(doc(como('jogador'), 'permitidos', EMAILS.dono)))
    await assertFails(setDoc(doc(como('estranho'), 'permitidos', EMAILS.estranho), {}))
  })

  it('ver: ficha pública para o grupo; privada só para dono e mestre; fora da lista, nada', async () => {
    await assertSucceeds(getDoc(doc(como('jogador'), 'agentes', 'publica')))
    await assertFails(getDoc(doc(como('jogador'), 'agentes', 'privada')))
    await assertSucceeds(getDoc(doc(como('dono'), 'agentes', 'privada')))
    await assertSucceeds(getDoc(doc(como('mestre'), 'agentes', 'privada')))
    await assertFails(getDoc(doc(como('estranho'), 'agentes', 'publica')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'agentes', 'publica')))
  })

  it('as consultas do site (minhas e públicas) passam; listar tudo não', async () => {
    const db = como('jogador')
    await assertSucceeds(getDocs(query(collection(db, 'agentes'), where('ownerId', '==', 'jogador'))))
    await assertSucceeds(getDocs(query(collection(db, 'agentes'), where('private', '==', false))))
    await assertFails(getDocs(collection(db, 'agentes')))
  })

  it('criar: só como dono e com os campos certos', async () => {
    const db = como('jogador')
    await assertSucceeds(setDoc(doc(db, 'agentes', 'nova'), ficha({ ownerId: 'jogador' })))
    await assertFails(setDoc(doc(db, 'agentes', 'nova2'), ficha({ ownerId: 'dono' })))
    await assertFails(setDoc(doc(db, 'agentes', 'nova3'), { ...ficha({ ownerId: 'jogador' }), extra: 1 }))
    await assertFails(setDoc(doc(como('estranho'), 'agentes', 'nova4'), ficha({ ownerId: 'estranho' })))
  })

  it('editar: dono sim; mestre com gmCanEdit; jogador só com anyoneCanEdit', async () => {
    await assertSucceeds(updateDoc(doc(como('dono'), 'agentes', 'publica'), { json: '{"a":1}' }))
    await assertSucceeds(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { json: '{"a":2}' }))
    await assertFails(updateDoc(doc(como('jogador'), 'agentes', 'publica'), { json: '{"a":3}' }))

    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'agentes', 'publica'), { gmCanEdit: false }),
    )
    await assertFails(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { json: '{"a":4}' }))

    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'agentes', 'publica'), { anyoneCanEdit: true }),
    )
    await assertSucceeds(updateDoc(doc(como('jogador'), 'agentes', 'publica'), { json: '{"a":5}' }))
    // Com anyoneCanEdit, o mestre também edita (é do grupo), mesmo sem gmCanEdit.
    await assertSucceeds(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { json: '{"a":6}' }))
  })

  it('anyoneCanEdit não vale em ficha privada', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), 'agentes', 'privada'), { anyoneCanEdit: true, gmCanEdit: false }),
    )
    await assertFails(updateDoc(doc(como('jogador'), 'agentes', 'privada'), { json: '{}' }))
    await assertFails(updateDoc(doc(como('mestre'), 'agentes', 'privada'), { json: '{"x":1}' }))
  })

  it('só o dono mexe no compartilhamento e ninguém troca o dono', async () => {
    await assertSucceeds(updateDoc(doc(como('dono'), 'agentes', 'publica'), { private: true }))
    await assertFails(updateDoc(doc(como('dono'), 'agentes', 'publica'), { ownerId: 'jogador' }))
    await assertFails(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { gmCanEdit: false }))
    await assertFails(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { ownerName: 'Mestre' }))
  })

  it('apagar: só o dono', async () => {
    await assertFails(deleteDoc(doc(como('mestre'), 'agentes', 'publica')))
    await assertSucceeds(deleteDoc(doc(como('dono'), 'agentes', 'publica')))
  })

  it('imagens seguem a ficha-mãe', async () => {
    await assertSucceeds(getDoc(doc(como('mestre'), 'agentes', 'privada', 'imagens', 'h1')))
    await assertFails(getDoc(doc(como('jogador'), 'agentes', 'privada', 'imagens', 'h1')))
    await assertSucceeds(setDoc(doc(como('dono'), 'agentes', 'privada', 'imagens', 'h2'), { dados: 'x' }))
    await assertFails(setDoc(doc(como('jogador'), 'agentes', 'publica', 'imagens', 'h3'), { dados: 'x' }))
    await assertFails(setDoc(doc(como('dono'), 'agentes', 'privada', 'imagens', 'h4'), { dados: 'x', outro: 1 }))
  })

  it('campanhas: o grupo lê; só o mestre cria como ele mesmo e altera', async () => {
    await assertSucceeds(getDoc(doc(como('jogador'), 'campanhas', 'camp1')))
    await assertFails(setDoc(doc(como('jogador'), 'campanhas', 'camp2'), { name: 'X', gmUid: 'mestre' }))
    await assertSucceeds(setDoc(doc(como('jogador'), 'campanhas', 'camp3'), { name: 'Y', gmUid: 'jogador' }))
    await assertFails(updateDoc(doc(como('jogador'), 'campanhas', 'camp1'), { name: 'Tomada' }))
    await assertSucceeds(updateDoc(doc(como('mestre'), 'campanhas', 'camp1'), { name: 'Nova' }))
  })
})
