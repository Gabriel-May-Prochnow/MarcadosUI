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
  addDoc,
  collection,
  limit,
  orderBy,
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

const AGORA = '2026-12-16T00:00:00.000Z'
const CODIGO = 'codigo-secreto-0123456789'

const campanhaDoc = (m: Record<string, unknown> = {}) => ({
  name: 'Campanha',
  gmUid: 'mestre',
  gmName: 'Mestre',
  members: [] as string[],
  createdAt: AGORA,
  ...m,
})

const rolagem = (uid: string, m: Record<string, unknown> = {}) => ({
  uid,
  playerName: uid,
  sheetId: 'publica',
  characterName: 'Agente',
  createdAt: AGORA,
  kind: 'free',
  label: '1d20',
  detail: '1d20 (12) = 12',
  dice: [{ value: 12, sides: 20, kept: true }],
  modifier: 0,
  total: 12,
  attack: null,
  damage: null,
  critical: false,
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
      await setDoc(doc(db, 'campanhas', 'camp1'), campanhaDoc({ members: ['dono'] }))
      await setDoc(doc(db, 'campanhas', 'camp1', 'privado', 'convite'), { codigo: CODIGO })
      await setDoc(doc(db, 'campanhas', 'camp1', 'membros', 'dono'), { name: 'Dono', convite: CODIGO, joinedAt: AGORA })
      await setDoc(doc(db, 'mestres', 'mestre'), { campanhas: ['camp1'], alterada: '' })
      await setDoc(doc(db, 'agentes', 'publica'), ficha())
      await setDoc(doc(db, 'agentes', 'privada'), ficha({ private: true }))
      await setDoc(doc(db, 'agentes', 'privada', 'imagens', 'h1'), { dados: 'data:image/webp;base64,AA' })
      await setDoc(doc(db, 'usuarios', 'dono'), { fichas: ['publica', 'privada'], alterada: '' })
      await setDoc(doc(db, 'usuarios', 'jogador'), { fichas: [], alterada: '' })
    })
  })

  /** Cria a ficha como o site faz: num lote com a entrada em usuarios/{uid}. */
  function criarComLista(
    db: Firestore,
    uid: string,
    id: string,
    lista: string[],
    dados = ficha({ ownerId: uid, campaignId: null }),
  ) {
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

  it('ver: só o dono e o mestre da campanha, mesmo com private false; fora da lista, nada', async () => {
    await assertFails(getDoc(doc(como('jogador'), 'agentes', 'publica')))
    await assertFails(getDoc(doc(como('jogador'), 'agentes', 'privada')))
    await assertSucceeds(getDoc(doc(como('dono'), 'agentes', 'publica')))
    await assertSucceeds(getDoc(doc(como('mestre'), 'agentes', 'publica')))
    await assertSucceeds(getDoc(doc(como('dono'), 'agentes', 'privada')))
    await assertSucceeds(getDoc(doc(como('mestre'), 'agentes', 'privada')))
    await assertFails(getDoc(doc(como('estranho'), 'agentes', 'publica')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'agentes', 'publica')))
  })

  it('a consulta do site (as minhas) passa; as não privadas e listar tudo, não', async () => {
    const db = como('jogador')
    await assertSucceeds(getDocs(query(collection(db, 'agentes'), where('ownerId', '==', 'jogador'))))
    await assertFails(getDocs(query(collection(db, 'agentes'), where('private', '==', false))))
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

  it('editar: dono sim; mestre com gmCanEdit; outro jogador nunca', async () => {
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
    // anyoneCanEdit não dá acesso a ninguém.
    await assertFails(updateDoc(doc(como('jogador'), 'agentes', 'publica'), { json: '{"a":5}' }))
    await assertFails(updateDoc(doc(como('mestre'), 'agentes', 'publica'), { json: '{"a":6}' }))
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

  /** Cria a campanha como o site faz: campanha + convite + entrada em mestres/{uid}, num lote. */
  function criarCampanha(db: Firestore, uid: string, id: string, lista: string[] | null, dados = campanhaDoc({ gmUid: uid })) {
    const lote = writeBatch(db)
    lote.set(doc(db, 'campanhas', id), dados)
    lote.set(doc(db, 'campanhas', id, 'privado', 'convite'), { codigo: CODIGO })
    lote.set(doc(db, 'mestres', uid), { campanhas: [...(lista ?? []), id], alterada: id })
    return lote.commit()
  }

  /** Entra na campanha como o site faz: inclui-se em members e cria membros/{uid}, num lote. */
  function entrar(db: Firestore, uid: string, id: string, membrosAntes: string[], codigo = CODIGO) {
    const lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', id), { members: [...membrosAntes, uid] })
    lote.set(doc(db, 'campanhas', id, 'membros', uid), { name: uid, convite: codigo, joinedAt: AGORA })
    return lote.commit()
  }

  it('campanhas: o grupo lê; criar só como mestre, com convite e dentro do limite de 3', async () => {
    await assertSucceeds(getDoc(doc(como('jogador'), 'campanhas', 'camp1')))
    await assertFails(getDoc(doc(como('estranho'), 'campanhas', 'camp1')))
    const db = como('jogador')
    // Sem a entrada em mestres/{uid}, não cria.
    await assertFails(setDoc(doc(db, 'campanhas', 'cx'), campanhaDoc({ gmUid: 'jogador' })))
    // Como outro mestre, não.
    await assertFails(criarCampanha(db, 'jogador', 'cy', null, campanhaDoc({ gmUid: 'mestre' })))
    const lista: string[] = []
    for (let i = 1; i <= 3; i++) {
      await assertSucceeds(criarCampanha(db, 'jogador', `c${i}`, lista))
      lista.push(`c${i}`)
    }
    await assertFails(criarCampanha(db, 'jogador', 'c4', lista))
    // Já com jogadores dentro, não.
    await assertFails(criarCampanha(como('dono'), 'dono', 'cz', null, campanhaDoc({ gmUid: 'dono', members: ['jogador'] })))
  })

  it('campanhas: só o mestre muda o tema e a imagem, e só com valores que valem', async () => {
    const mudar = (uid: string, m: Record<string, unknown>) => updateDoc(doc(como(uid), 'campanhas', 'camp1'), m)
    const photo = `data:image/webp;base64,${'A'.repeat(200_000)}`
    await assertSucceeds(mudar('mestre', { theme: 'energia', photo, photoFocus: { x: 50, y: 25.5, zoom: 1 } }))
    await assertFails(mudar('dono', { theme: 'morte' }))
    await assertFails(mudar('jogador', { photo: '' }))
    await assertFails(mudar('mestre', { theme: 'outro' }))
    await assertFails(mudar('mestre', { photo: 'https://exemplo.com/a.png' }))
    await assertFails(mudar('mestre', { photo: `data:image/webp;base64,${'A'.repeat(300_000)}` }))
    await assertFails(mudar('mestre', { photoFocus: { x: 'a', y: 0, zoom: 1 } }))
    await assertSucceeds(mudar('mestre', { ritualTest: true }))
    await assertFails(mudar('dono', { ritualTest: false }))
    await assertFails(mudar('jogador', { ritualTest: false }))
    await assertFails(mudar('mestre', { ritualTest: 'sim' }))
    // Com tema e imagem, entrar pelo convite continua funcionando.
    await assertSucceeds(entrar(como('jogador'), 'jogador', 'camp1', ['dono']))
    await assertSucceeds(mudar('mestre', { theme: '', photo: '', photoFocus: null }))
  })

  it('campanhas: só o mestre renomeia; ninguém troca o mestre', async () => {
    await assertFails(updateDoc(doc(como('jogador'), 'campanhas', 'camp1'), { name: 'Tomada' }))
    await assertSucceeds(updateDoc(doc(como('mestre'), 'campanhas', 'camp1'), { name: 'Nova' }))
    await assertFails(updateDoc(doc(como('mestre'), 'campanhas', 'camp1'), { gmUid: 'jogador' }))
    // O mestre não põe ninguém para dentro: cada um entra pelo convite.
    await assertFails(updateDoc(doc(como('mestre'), 'campanhas', 'camp1'), { members: ['dono', 'jogador'] }))
  })

  it('convite: só o mestre lê o código', async () => {
    await assertSucceeds(getDoc(doc(como('mestre'), 'campanhas', 'camp1', 'privado', 'convite')))
    await assertFails(getDoc(doc(como('dono'), 'campanhas', 'camp1', 'privado', 'convite')))
    await assertSucceeds(setDoc(doc(como('mestre'), 'campanhas', 'camp1', 'privado', 'convite'), { codigo: 'outro-codigo-0123456789' }))
    await assertFails(setDoc(doc(como('jogador'), 'campanhas', 'camp1', 'privado', 'convite'), { codigo: 'meu-codigo-0123456789' }))
  })

  it('entrar: com o código certo e só a si mesmo', async () => {
    await assertFails(entrar(como('jogador'), 'jogador', 'camp1', ['dono'], 'codigo-errado-0123456789'))
    // Sem criar membros/{uid}, não entra.
    await assertFails(updateDoc(doc(como('jogador'), 'campanhas', 'camp1'), { members: ['dono', 'jogador'] }))
    // Não põe outra pessoa.
    const db = como('jogador')
    const lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: ['dono', 'estranho'] })
    lote.set(doc(db, 'campanhas', 'camp1', 'membros', 'estranho'), { name: 'x', convite: CODIGO, joinedAt: AGORA })
    await assertFails(lote.commit())
    await assertSucceeds(entrar(como('jogador'), 'jogador', 'camp1', ['dono']))
    // Quem está fora da lista do grupo não entra nem com o código.
    await assertFails(entrar(como('estranho'), 'estranho', 'camp1', ['dono', 'jogador']))
  })

  it('sair e ser retirado', async () => {
    await assertSucceeds(entrar(como('jogador'), 'jogador', 'camp1', ['dono']))
    // O jogador não tira outra pessoa.
    let db = como('jogador')
    let lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: ['jogador'] })
    lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'dono'))
    await assertFails(lote.commit())
    // Sai sozinho.
    lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: ['dono'] })
    lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'jogador'))
    await assertSucceeds(lote.commit())
    // O mestre retira o dono.
    db = como('mestre')
    lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: [] })
    lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'dono'))
    await assertSucceeds(lote.commit())
  })

  it('jogadores da campanha veem a lista de jogadores; os outros, não', async () => {
    await assertSucceeds(getDocs(collection(como('dono'), 'campanhas', 'camp1', 'membros')))
    await assertSucceeds(getDocs(collection(como('mestre'), 'campanhas', 'camp1', 'membros')))
    await assertFails(getDocs(collection(como('jogador'), 'campanhas', 'camp1', 'membros')))
  })

  it('a ficha só entra numa campanha de que o dono participa', async () => {
    // jogador não está na camp1.
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'agentes', 'dojogador'), ficha({ ownerId: 'jogador', campaignId: null })),
    )
    await assertFails(updateDoc(doc(como('jogador'), 'agentes', 'dojogador'), { campaignId: 'camp1' }))
    // Entrando e vinculando a ficha no mesmo lote, passa.
    const db = como('jogador')
    const lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: ['dono', 'jogador'] })
    lote.set(doc(db, 'campanhas', 'camp1', 'membros', 'jogador'), { name: 'j', convite: CODIGO, joinedAt: AGORA })
    lote.update(doc(db, 'agentes', 'dojogador'), { campaignId: 'camp1' })
    await assertSucceeds(lote.commit())
    // Desvincular sempre pode.
    await assertSucceeds(updateDoc(doc(como('jogador'), 'agentes', 'dojogador'), { campaignId: null }))
    // Criar já numa campanha alheia, não.
    await assertFails(criarComLista(como('jogador'), 'jogador', 'nova', [], ficha({ ownerId: 'jogador', campaignId: 'outra' })))
  })

  it('Escudo do Mestre: o mestre lista as fichas da campanha', async () => {
    const s = await assertSucceeds(getDocs(query(collection(como('mestre'), 'agentes'), where('campaignId', '==', 'camp1'))))
    if (s.size !== 2) throw new Error(`esperava 2 fichas, veio ${s.size}`)
    // Quem não é mestre não consegue a mesma consulta (não são dele).
    await assertFails(getDocs(query(collection(como('jogador'), 'agentes'), where('campaignId', '==', 'camp1'))))
  })

  it('log: jogadores e mestre leem e rolam como si mesmos; de fora, não', async () => {
    await assertSucceeds(addDoc(collection(como('dono'), 'campanhas', 'camp1', 'rolagens'), rolagem('dono')))
    await assertSucceeds(addDoc(collection(como('mestre'), 'campanhas', 'camp1', 'rolagens'), rolagem('mestre')))
    await assertFails(addDoc(collection(como('dono'), 'campanhas', 'camp1', 'rolagens'), rolagem('mestre')))
    await assertFails(addDoc(collection(como('jogador'), 'campanhas', 'camp1', 'rolagens'), rolagem('jogador')))
    await assertFails(addDoc(collection(como('dono'), 'campanhas', 'camp1', 'rolagens'), rolagem('dono', { extra: 1 })))
    await assertFails(addDoc(collection(como('dono'), 'campanhas', 'camp1', 'rolagens'), rolagem('dono', { kind: 'outro' })))
    const q = (db: Firestore) =>
      getDocs(query(collection(db, 'campanhas', 'camp1', 'rolagens'), orderBy('createdAt', 'desc'), limit(30)))
    await assertSucceeds(q(como('dono')))
    await assertSucceeds(q(como('mestre')))
    await assertFails(q(como('jogador')))
  })

  it('log: só o mestre apaga; ninguém altera', async () => {
    const ref = await addDoc(collection(como('dono'), 'campanhas', 'camp1', 'rolagens'), rolagem('dono'))
    await assertFails(updateDoc(doc(como('dono'), 'campanhas', 'camp1', 'rolagens', ref.id), { total: 20 }))
    await assertFails(deleteDoc(doc(como('dono'), 'campanhas', 'camp1', 'rolagens', ref.id)))
    await assertSucceeds(deleteDoc(doc(como('mestre'), 'campanhas', 'camp1', 'rolagens', ref.id)))
  })

  it('rolagens secretas: só o mestre', async () => {
    await assertSucceeds(addDoc(collection(como('mestre'), 'campanhas', 'camp1', 'secretas'), rolagem('mestre')))
    await assertFails(addDoc(collection(como('dono'), 'campanhas', 'camp1', 'secretas'), rolagem('dono')))
    await assertSucceeds(getDocs(collection(como('mestre'), 'campanhas', 'camp1', 'secretas')))
    await assertFails(getDocs(collection(como('dono'), 'campanhas', 'camp1', 'secretas')))
  })

  it('apagar campanha: o mestre, depois de limpar o que há dentro, saindo da lista dele', async () => {
    const db = como('mestre')
    await assertFails(deleteDoc(doc(como('dono'), 'campanhas', 'camp1')))
    await assertSucceeds(deleteDoc(doc(db, 'campanhas', 'camp1', 'privado', 'convite')))
    // Apagar a entrada de um jogador que ainda está em members, sozinha, não pode.
    await assertFails(deleteDoc(doc(db, 'campanhas', 'camp1', 'membros', 'dono')))
    const lote = writeBatch(db)
    lote.delete(doc(db, 'campanhas', 'camp1'))
    lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'dono'))
    lote.set(doc(db, 'mestres', 'mestre'), { campanhas: [], alterada: 'camp1' })
    lote.set(doc(db, 'campanhasApagadas', 'camp1'), { gmUid: 'mestre' })
    for (const id of ['publica', 'privada']) lote.update(doc(db, 'agentes', id), { campaignId: null })
    await assertSucceeds(lote.commit())
    await assertFails(getDoc(doc(db, 'agentes', 'publica')))
  })

  it('campanha apagada não volta: quem refizesse uma com o mesmo id leria as fichas ainda ligadas a ela', async () => {
    const db = como('mestre')
    await deleteDoc(doc(db, 'campanhas', 'camp1', 'privado', 'convite'))
    const apagar = (marcar: boolean) => {
      const lote = writeBatch(db)
      lote.delete(doc(db, 'campanhas', 'camp1'))
      lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'dono'))
      lote.set(doc(db, 'mestres', 'mestre'), { campanhas: [], alterada: 'camp1' })
      if (marcar) lote.set(doc(db, 'campanhasApagadas', 'camp1'), { gmUid: 'mestre' })
      return lote.commit()
    }
    // Sem a marca, não apaga; e ninguém marca uma campanha viva, nem a dos outros.
    await assertFails(apagar(false))
    await assertFails(setDoc(doc(db, 'campanhasApagadas', 'camp1'), { gmUid: 'mestre' }))
    await assertFails(setDoc(doc(como('jogador'), 'campanhasApagadas', 'outra'), { gmUid: 'jogador' }))
    await assertSucceeds(apagar(true))
    await assertFails(criarCampanha(como('jogador'), 'jogador', 'camp1', null))
    await assertFails(getDoc(doc(como('jogador'), 'agentes', 'publica')))
    await assertFails(deleteDoc(doc(db, 'campanhasApagadas', 'camp1')))
    await assertSucceeds(criarCampanha(como('jogador'), 'jogador', 'nova', null))
  })

  it('tirar da campanha: o mestre desliga a ficha e troca o convite, e o antigo não vale mais', async () => {
    const db = como('mestre')
    // Só desligar, e só a ficha da campanha dele.
    await assertFails(updateDoc(doc(db, 'agentes', 'publica'), { campaignId: null, gmCanEdit: false }))
    await assertFails(updateDoc(doc(db, 'agentes', 'publica'), { campaignId: 'outra' }))
    await assertFails(updateDoc(doc(como('jogador'), 'agentes', 'publica'), { campaignId: null }))
    const lote = writeBatch(db)
    lote.update(doc(db, 'campanhas', 'camp1'), { members: [] })
    lote.delete(doc(db, 'campanhas', 'camp1', 'membros', 'dono'))
    for (const id of ['publica', 'privada']) lote.update(doc(db, 'agentes', id), { campaignId: null })
    lote.set(doc(db, 'campanhas', 'camp1', 'privado', 'convite'), { codigo: `novo-${CODIGO}` })
    await assertSucceeds(lote.commit())
    await assertFails(getDoc(doc(db, 'agentes', 'publica')))
    await assertFails(entrar(como('dono'), 'dono', 'camp1', []))
    await assertSucceeds(entrar(como('dono'), 'dono', 'camp1', [], `novo-${CODIGO}`))
  })

  it('descrições do catálogo: o grupo lê; cada gravação muda uma descrição só; ninguém apaga', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'descricoes', 'base'), { textos: { a: 'texto a', b: 'texto b' }, alterada: '', atualizada: AGORA })
    })
    const ref = (uid: keyof typeof EMAILS) => doc(como(uid), 'descricoes', 'base')
    await assertSucceeds(getDoc(ref('jogador')))
    await assertSucceeds(getDocs(collection(como('jogador'), 'descricoes')))
    await assertFails(getDoc(ref('estranho')))
    // Muda uma descrição, marcada em `alterada`.
    await assertSucceeds(updateDoc(ref('jogador'), { 'textos.a': 'novo', alterada: 'a', atualizada: AGORA }))
    await assertSucceeds(updateDoc(ref('jogador'), { 'textos.c': 'nova entrada', alterada: 'c', atualizada: AGORA }))
    // Duas de uma vez, a marcada errada, apagar uma entrada ou texto grande demais: não.
    await assertFails(updateDoc(ref('jogador'), { 'textos.a': 'x', 'textos.b': 'y', alterada: 'a', atualizada: AGORA }))
    await assertFails(updateDoc(ref('jogador'), { 'textos.b': 'y', alterada: 'a', atualizada: AGORA }))
    await assertFails(setDoc(ref('jogador'), { textos: { a: 'novo', c: 'nova entrada' }, alterada: 'b', atualizada: AGORA }))
    await assertFails(updateDoc(ref('jogador'), { 'textos.a': 'x'.repeat(20001), alterada: 'a', atualizada: AGORA }))
    await assertFails(updateDoc(ref('estranho'), { 'textos.a': 'x', alterada: 'a', atualizada: AGORA }))
    // Criar o documento de um livro com a primeira descrição.
    await assertSucceeds(setDoc(doc(como('jogador'), 'descricoes', 'sah'), { textos: { z: 'z' }, alterada: 'z', atualizada: AGORA }))
    await assertFails(setDoc(doc(como('jogador'), 'descricoes', 'as01'), { textos: { y: 'y', z: 'z' }, alterada: 'z', atualizada: AGORA }))
    await assertFails(deleteDoc(ref('jogador')))
  })

  describe('mesa virtual', () => {
    const MESA = 'mesa-secreta-0123456789'
    const ENTRADA = 'entrada-secreta-0123456789'
    const semLogin = () => env.unauthenticatedContext().firestore() as unknown as Firestore
    const mesaDoc = (m: Record<string, unknown> = {}) => ({ name: 'Campanha', gmUid: 'mestre', campaignId: 'camp1', aberta: 's1', ...m })
    const minhaMesa = (uid: keyof typeof EMAILS) => query(collection(como(uid), 'mesas'), where('campaignId', '==', 'camp1'), limit(1))

    beforeEach(async () => {
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'mesas', MESA), mesaDoc())
        await setDoc(doc(ctx.firestore(), 'mesas', MESA, 'entradas', ENTRADA), { sessao: 's1', oferta: 'o' })
      })
    })

    it('só o mestre da campanha cria, abre e apaga; ninguém muda o dono', async () => {
      const nova = 'mesa-nova-0123456789012'
      await assertSucceeds(setDoc(doc(como('mestre'), 'mesas', nova), mesaDoc({ aberta: null })))
      await assertFails(setDoc(doc(como('mestre'), 'mesas', 'curto'), mesaDoc()))
      await assertFails(setDoc(doc(como('dono'), 'mesas', 'mesa-outra-0123456789012'), mesaDoc({ gmUid: 'dono' })))
      await assertFails(setDoc(doc(semLogin(), 'mesas', 'mesa-outra-0123456789012'), mesaDoc()))
      await assertSucceeds(updateDoc(doc(como('mestre'), 'mesas', MESA), { aberta: 's2' }))
      await assertFails(updateDoc(doc(como('mestre'), 'mesas', MESA), { gmUid: 'dono' }))
      await assertFails(updateDoc(doc(como('dono'), 'mesas', MESA), { aberta: 's2' }))
      await assertFails(updateDoc(doc(semLogin(), 'mesas', MESA), { aberta: 's2' }))
      await assertFails(deleteDoc(doc(semLogin(), 'mesas', MESA)))
      await assertSucceeds(deleteDoc(doc(como('mestre'), 'mesas', MESA)))
    })

    it('com o link se abre a mesa sem login; listar, só quem é da campanha', async () => {
      await assertSucceeds(getDoc(doc(semLogin(), 'mesas', MESA)))
      await assertFails(getDocs(collection(semLogin(), 'mesas')))
      await assertFails(getDocs(collection(como('mestre'), 'mesas')))
      await assertSucceeds(getDocs(minhaMesa('mestre')))
      await assertSucceeds(getDocs(minhaMesa('dono')))
      await assertFails(getDocs(minhaMesa('jogador')))
    })

    it('pedir entrada: sem login, só na sessão aberta e sem campos a mais', async () => {
      const nova = (id: string) => doc(semLogin(), 'mesas', MESA, 'entradas', id)
      await assertSucceeds(setDoc(nova('pedido-0123456789012345'), { sessao: 's1', oferta: 'o' }))
      await assertFails(setDoc(nova('pedido-1123456789012345'), { sessao: 'velha', oferta: 'o' }))
      await assertFails(setDoc(nova('pedido-2123456789012345'), { sessao: 's1', oferta: 'o', resposta: 'r' }))
      await assertFails(setDoc(nova('pedido-3123456789012345'), { sessao: 's1', oferta: 'x'.repeat(20001) }))
      await assertFails(setDoc(nova(ENTRADA), { sessao: 's1', oferta: 'trocada' }))
      // A conta no pedido é sempre a de quem está logado.
      await assertFails(setDoc(nova('pedido-6123456789012345'), { sessao: 's1', oferta: 'o', uid: 'mestre' }))
      const doJogador = (id: string) => doc(como('jogador'), 'mesas', MESA, 'entradas', id)
      await assertFails(setDoc(doJogador('pedido-7123456789012345'), { sessao: 's1', oferta: 'o', uid: 'dono' }))
      await assertSucceeds(setDoc(doJogador('pedido-8123456789012345'), { sessao: 's1', oferta: 'o', uid: 'jogador' }))
      await updateDoc(doc(como('mestre'), 'mesas', MESA), { aberta: null })
      await assertFails(setDoc(nova('pedido-4123456789012345'), { sessao: 's1', oferta: 'o' }))
      await assertFails(setDoc(nova('pedido-5123456789012345'), { sessao: null, oferta: 'o' }))
    })

    it('responder, listar e apagar pedidos: só o mestre da mesa', async () => {
      const ref = (db: Firestore) => doc(db, 'mesas', MESA, 'entradas', ENTRADA)
      await assertSucceeds(getDoc(ref(semLogin())))
      for (const db of [semLogin(), como('dono')]) {
        await assertFails(getDocs(collection(db, 'mesas', MESA, 'entradas')))
        await assertFails(updateDoc(ref(db), { resposta: 'r' }))
        await assertFails(deleteDoc(ref(db)))
      }
      await assertSucceeds(getDocs(query(collection(como('mestre'), 'mesas', MESA, 'entradas'), where('sessao', '==', 's1'))))
      await assertFails(updateDoc(ref(como('mestre')), { oferta: 'x' }))
      await assertSucceeds(updateDoc(ref(como('mestre')), { resposta: 'r' }))
      await assertSucceeds(deleteDoc(ref(como('mestre'))))
    })
  })
})
