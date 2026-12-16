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
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'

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
    // O pacote de testes tipa o Firestore com a API antiga; na prática é a instância modular.
    env.authenticatedContext(uid, { email: EMAILS[uid], email_verified: true }).firestore() as unknown as Firestore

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
      await setDoc(doc(db, 'usuarios', 'dono'), { fichas: ['publica', 'privada'], alterada: '' })
      await setDoc(doc(db, 'usuarios', 'jogador'), { fichas: [], alterada: '' })
    })
  })

  /** Cria a ficha como o site faz: num lote com a entrada em usuarios/{uid}. */
  function criarComLista(db: Firestore, uid: string, id: string, lista: string[], dados = ficha({ ownerId: uid })) {
    const lote = writeBatch(db)
    lote.set(doc(db, 'agentes', id), dados)
    lote.set(doc(db, 'usuarios', uid), { fichas: [...lista, id], alterada: id })
    return lote.commit()
  }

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

  it('criar: só como dono, com os campos certos e entrando na lista de fichas da pessoa', async () => {
    const db = como('jogador')
    await assertSucceeds(criarComLista(db, 'jogador', 'nova', []))
    await assertFails(criarComLista(db, 'jogador', 'nova2', ['nova'], ficha({ ownerId: 'dono' })))
    await assertFails(criarComLista(db, 'jogador', 'nova3', ['nova'], { ...ficha({ ownerId: 'jogador' }), extra: 1 } as never))
    // Sem a entrada na lista, não cria.
    await assertFails(setDoc(doc(db, 'agentes', 'nova4'), ficha({ ownerId: 'jogador' })))
    await assertFails(setDoc(doc(como('estranho'), 'agentes', 'nova5'), ficha({ ownerId: 'estranho' })))
  })

  it('limite de 5 fichas por pessoa', async () => {
    const db = como('jogador')
    const lista: string[] = []
    for (let i = 1; i <= 5; i++) {
      await assertSucceeds(criarComLista(db, 'jogador', `f${i}`, lista))
      lista.push(`f${i}`)
    }
    await assertFails(criarComLista(db, 'jogador', 'f6', lista))
    // Tirar da lista uma ficha que ainda existe não é permitido (seria um jeito de burlar o limite).
    await assertFails(setDoc(doc(db, 'usuarios', 'jogador'), { fichas: lista.slice(1), alterada: 'f1' }))
    // Apagando uma (no mesmo lote em que sai da lista), abre vaga.
    const lote = writeBatch(db)
    lote.delete(doc(db, 'agentes', 'f1'))
    lote.set(doc(db, 'usuarios', 'jogador'), { fichas: lista.slice(1), alterada: 'f1' })
    await assertSucceeds(lote.commit())
    await assertSucceeds(criarComLista(db, 'jogador', 'f6', lista.slice(1)))
  })

  it('a lista de fichas é só da própria pessoa', async () => {
    await assertFails(getDoc(doc(como('jogador'), 'usuarios', 'dono')))
    await assertSucceeds(getDoc(doc(como('jogador'), 'usuarios', 'jogador')))
    await assertFails(setDoc(doc(como('jogador'), 'usuarios', 'dono'), { fichas: [], alterada: '' }))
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
    const db = como('dono')
    const lote = writeBatch(db)
    lote.delete(doc(db, 'agentes', 'publica'))
    lote.set(doc(db, 'usuarios', 'dono'), { fichas: ['privada'], alterada: 'publica' })
    await assertSucceeds(lote.commit())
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
