// Campanhas no Firestore (carregado sob demanda, como o resto do Firebase). Estrutura e regras em
// `firestore.rules`:
//   campanhas/{id}                 { name, gmUid, gmName, members, createdAt, theme?, photo?, photoFocus?, ritualTest? }
//   campanhas/{id}/privado/convite { codigo }        (só o mestre lê)
//   campanhas/{id}/membros/{uid}   { name, convite, joinedAt }
//   campanhas/{id}/rolagens/{id}   log compartilhado (as LIMITE_LOG = 30 mais recentes)
//   campanhas/{id}/secretas/{id}   rolagens secretas do mestre
//   mestres/{uid}                  { campanhas: [ids], alterada }  (limite de 3)

import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { LIMITE_CAMPANHAS, LIMITE_LOG } from './acesso'
import type { Rolagem } from './armazenamento'
import { ErroSemInternet } from './internet.svelte'
import {
  documentoParaCampanha,
  documentoParaRolagem,
  gerarCodigo,
  rolagemParaDocumento,
  type Campanha,
  type DocumentoRolagem,
  type Membro,
} from './campanhaMapeamento'
import { apagarMesa, mesaDaCampanha, trocarLinkDaMesa } from './mesa/sinal'
import type { DocumentoFicha } from './nuvemMapeamento'

export type MudancaCampanha = Partial<Pick<Campanha, 'theme' | 'photo' | 'photoFocus' | 'ritualTest'>>

export interface QuemSou {
  uid: string
  nome: string
}

/** Erro de quem tenta passar do limite de campanhas. */
export class ErroLimiteCampanhas extends Error {
  constructor() {
    super(`Você já mestra ${LIMITE_CAMPANHAS} campanhas, que é o máximo por pessoa. Apague uma delas para criar outra.`)
    this.name = 'ErroLimiteCampanhas'
  }
}

const deDocumento = (s: { id: string; data(): unknown }): Campanha =>
  documentoParaCampanha(s.id, s.data() as Partial<Omit<Campanha, 'id'>>)

/** Campanhas em que a pessoa é mestre ou jogadora. */
export async function listarMinhasCampanhas(db: Firestore, uid: string): Promise<Campanha[]> {
  const col = collection(db, 'campanhas')
  const [mestre, jogador] = await Promise.all([
    getDocs(query(col, where('gmUid', '==', uid))),
    getDocs(query(col, where('members', 'array-contains', uid))),
  ])
  // Sem internet o banco responde com o que tem na memória, que pode ser nada.
  if (mestre.metadata.fromCache || jogador.metadata.fromCache) throw new ErroSemInternet()
  const mapa = new Map<string, Campanha>()
  for (const s of [...mestre.docs, ...jogador.docs]) mapa.set(s.id, deDocumento(s))
  return [...mapa.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

export async function obterCampanha(db: Firestore, id: string): Promise<Campanha | null> {
  const s = await getDoc(doc(db, 'campanhas', id)).catch((e: { code?: string }) => {
    if (e.code === 'permission-denied') return null
    throw e
  })
  return s?.exists() ? deDocumento(s) : null
}

export function observarCampanha(db: Firestore, id: string, aoMudar: (c: Campanha | null) => void, aoFalhar: (e: unknown) => void) {
  return onSnapshot(
    doc(db, 'campanhas', id),
    { includeMetadataChanges: true },
    // Sem internet, "não existe" só quer dizer que ela não está na memória.
    (s) => (s.exists() || !s.metadata.fromCache) && aoMudar(s.exists() ? deDocumento(s) : null),
    aoFalhar,
  )
}

/** Cria a campanha, com o código do convite e a entrada na lista de campanhas do mestre, num lote só. */
export async function criarCampanha(db: Firestore, eu: QuemSou, nome: string): Promise<Campanha> {
  const refMestre = doc(db, 'mestres', eu.uid)
  const s = await getDoc(refMestre)
  const atuais = s.exists() ? ((s.get('campanhas') as string[]) ?? []) : []
  if (atuais.length >= LIMITE_CAMPANHAS) throw new ErroLimiteCampanhas()
  const ref = doc(collection(db, 'campanhas'))
  const campanha: Campanha = {
    id: ref.id,
    name: nome.trim().slice(0, 80),
    gmUid: eu.uid,
    gmName: eu.nome.slice(0, 120),
    members: [],
    createdAt: new Date().toISOString(),
    theme: '',
    photo: '',
    photoFocus: null,
    ritualTest: false,
  }
  const { id: _id, ...dados } = campanha
  const lote = writeBatch(db)
  lote.set(ref, dados)
  lote.set(doc(db, 'campanhas', ref.id, 'privado', 'convite'), { codigo: gerarCodigo() })
  lote.set(refMestre, { campanhas: [...atuais, ref.id], alterada: ref.id })
  await lote.commit()
  return campanha
}

export async function renomearCampanha(db: Firestore, id: string, nome: string) {
  await updateDoc(doc(db, 'campanhas', id), { name: nome.trim().slice(0, 80) })
}

/** Tema, imagem e regras opcionais da campanha (só o mestre muda; todos da campanha veem). */
export async function mudarCampanha(db: Firestore, id: string, mudanca: MudancaCampanha) {
  await updateDoc(doc(db, 'campanhas', id), mudanca)
}

/** Código do convite (só o mestre consegue ler). */
export async function codigoConvite(db: Firestore, id: string): Promise<string> {
  const s = await getDoc(doc(db, 'campanhas', id, 'privado', 'convite'))
  return (s.get('codigo') as string) ?? ''
}

/** Troca o código: o link antigo para de funcionar (quem já entrou continua). */
export async function trocarConvite(db: Firestore, id: string): Promise<string> {
  const codigo = gerarCodigo()
  await setDoc(doc(db, 'campanhas', id, 'privado', 'convite'), { codigo })
  return codigo
}

/**
 * Entra na campanha pelo convite e, se escolhida, vincula a ficha (tudo num lote: as regras conferem
 * o código e que a ficha só entra em campanha de que o dono participa).
 */
export async function entrarNaCampanha(db: Firestore, eu: QuemSou, campanhaId: string, codigo: string, fichaId: string | null) {
  const lote = writeBatch(db)
  lote.update(doc(db, 'campanhas', campanhaId), { members: arrayUnion(eu.uid) })
  lote.set(doc(db, 'campanhas', campanhaId, 'membros', eu.uid), {
    name: eu.nome.slice(0, 120),
    convite: codigo,
    joinedAt: new Date().toISOString(),
  })
  if (fichaId) lote.update(doc(db, 'agentes', fichaId), { campaignId: campanhaId })
  await lote.commit()
}

/** Liga a ficha à campanha e desliga as outras fichas da pessoa que estavam nela. */
export async function vincularFicha(db: Firestore, campanhaId: string, fichaId: string | null, desvincular: string[]) {
  const lote = writeBatch(db)
  for (const id of desvincular) if (id !== fichaId) lote.update(doc(db, 'agentes', id), { campaignId: null })
  if (fichaId) lote.update(doc(db, 'agentes', fichaId), { campaignId: campanhaId })
  await lote.commit()
}

const fichasDaCampanha = async (db: Firestore, campanhaId: string) =>
  (await getDocs(query(collection(db, 'agentes'), where('campaignId', '==', campanhaId)))).docs

/**
 * Troca o link da mesa de quem saiu. Com a mesa aberta não troca, para não derrubar o jogo: devolve
 * `aberta`, e quem chama avisa o mestre.
 */
export async function trocarMesaDaCampanha(db: Firestore, campanhaId: string): Promise<'trocada' | 'aberta' | 'nenhuma'> {
  const mesa = await mesaDaCampanha(db, campanhaId)
  if (!mesa) return 'nenhuma'
  if (mesa.aberta) return 'aberta'
  await trocarLinkDaMesa(db, mesa)
  return 'trocada'
}

/** Tira alguém da campanha (a própria pessoa saindo, ou o mestre retirando). */
export async function retirarDaCampanha(db: Firestore, campanhaId: string, uid: string, eu: string) {
  const lote = writeBatch(db)
  if (uid !== eu) {
    // O mestre tirou: a ficha sai junto e o convite que a pessoa tem deixa de valer.
    for (const f of await fichasDaCampanha(db, campanhaId)) if (f.get('ownerId') === uid) lote.update(f.ref, { campaignId: null })
    lote.set(doc(db, 'campanhas', campanhaId, 'privado', 'convite'), { codigo: gerarCodigo() })
  }
  lote.update(doc(db, 'campanhas', campanhaId), { members: arrayRemove(uid) })
  lote.delete(doc(db, 'campanhas', campanhaId, 'membros', uid))
  await lote.commit()
}

export async function listarMembros(db: Firestore, campanhaId: string): Promise<Membro[]> {
  const s = await getDocs(collection(db, 'campanhas', campanhaId, 'membros'))
  return s.docs.map((d) => ({ uid: d.id, name: d.get('name') as string, joinedAt: d.get('joinedAt') as string }))
}

async function apagarColecao(db: Firestore, caminho: [string, ...string[]]) {
  for (;;) {
    const s = await getDocs(query(collection(db, ...caminho), limit(400)))
    if (s.empty) return
    const lote = writeBatch(db)
    for (const d of s.docs) lote.delete(d.ref)
    await lote.commit()
  }
}

/**
 * Apaga a campanha inteira (log, convite e jogadores). As fichas continuam com os donos, desligadas dela,
 * e o id fica marcado em `campanhasApagadas`: outra campanha com ele daria acesso a quem ainda o usasse.
 */
export async function apagarCampanha(db: Firestore, eu: QuemSou, campanha: Campanha) {
  await apagarColecao(db, ['campanhas', campanha.id, 'rolagens'])
  await apagarColecao(db, ['campanhas', campanha.id, 'secretas'])
  const mesa = await mesaDaCampanha(db, campanha.id)
  if (mesa) await apagarMesa(db, mesa.id)
  await deleteDoc(doc(db, 'campanhas', campanha.id, 'privado', 'convite'))
  const refMestre = doc(db, 'mestres', eu.uid)
  const atuais = ((await getDoc(refMestre)).get('campanhas') as string[]) ?? []
  const membros = await getDocs(collection(db, 'campanhas', campanha.id, 'membros'))
  const lote = writeBatch(db)
  for (const f of await fichasDaCampanha(db, campanha.id)) lote.update(f.ref, { campaignId: null })
  lote.set(doc(db, 'campanhasApagadas', campanha.id), { gmUid: eu.uid })
  lote.delete(doc(db, 'campanhas', campanha.id))
  for (const m of membros.docs) lote.delete(m.ref)
  lote.set(refMestre, { campanhas: atuais.filter((x) => x !== campanha.id), alterada: campanha.id })
  await lote.commit()
}

// ---------- Log de rolagens ----------

/** Com o mesmo `id`, a segunda gravação é recusada: a rolagem nunca aparece repetida. */
export async function registrarNoLog(db: Firestore, campanhaId: string, r: Rolagem, eu: QuemSou, secreta: boolean, id = gerarCodigo(20)) {
  await setDoc(doc(db, 'campanhas', campanhaId, secreta ? 'secretas' : 'rolagens', id), rolagemParaDocumento(r, eu.uid, eu.nome))
}

export interface MudancaLog {
  rolagens: Rolagem[]
  /** Rolagens que chegaram agora (vazio na primeira leitura). */
  novas: Rolagem[]
}

/**
 * Acompanha o log ao vivo (as `LIMITE_LOG` mais recentes). Com `podar`, quem chama é o mestre e
 * as rolagens além do limite são apagadas de vez em quando.
 */
export function observarLog(
  db: Firestore,
  campanhaId: string,
  secretas: boolean,
  podar: boolean,
  aoMudar: (m: MudancaLog) => void,
  aoFalhar: (e: unknown) => void,
) {
  const col = collection(db, 'campanhas', campanhaId, secretas ? 'secretas' : 'rolagens')
  let primeira = true
  let ultimaPoda = 0
  return onSnapshot(
    query(col, orderBy('createdAt', 'desc'), limit(LIMITE_LOG)),
    (s) => {
      const rolagens = s.docs.map((d) => documentoParaRolagem(d.id, d.data() as DocumentoRolagem, secretas)).reverse()
      const novas = primeira
        ? []
        : s
            .docChanges()
            .filter((c) => c.type === 'added' && !c.doc.metadata.hasPendingWrites)
            .map((c) => documentoParaRolagem(c.doc.id, c.doc.data() as DocumentoRolagem, secretas))
      primeira = false
      aoMudar({ rolagens, novas })
      if (podar && s.size >= LIMITE_LOG && Date.now() - ultimaPoda > 5 * 60_000) {
        ultimaPoda = Date.now()
        podarLog(db, campanhaId, secretas, s.docs[s.docs.length - 1]).catch((e) => console.error('Falha ao limpar o log', e))
      }
    },
    aoFalhar,
  )
}

/** Apaga as rolagens mais antigas que a última que cabe no limite. */
async function podarLog(db: Firestore, campanhaId: string, secretas: boolean, ultimaQueFica: QueryDocumentSnapshot) {
  const col = collection(db, 'campanhas', campanhaId, secretas ? 'secretas' : 'rolagens')
  const s = await getDocs(query(col, orderBy('createdAt', 'desc'), startAfter(ultimaQueFica), limit(400)))
  if (s.empty) return
  const lote = writeBatch(db)
  for (const d of s.docs) lote.delete(d.ref)
  await lote.commit()
}

/** Apaga todo o log (só o mestre). */
export async function limparLog(db: Firestore, campanhaId: string) {
  await apagarColecao(db, ['campanhas', campanhaId, 'rolagens'])
  await apagarColecao(db, ['campanhas', campanhaId, 'secretas'])
}

// ---------- Escudo do Mestre ----------

/** Fichas da campanha ao vivo (o mestre vê todas). */
export function observarFichasDaCampanha(
  db: Firestore,
  campanhaId: string,
  aoMudar: (fichas: { id: string; doc: DocumentoFicha }[]) => void,
  aoFalhar: (e: unknown) => void,
) {
  return onSnapshot(
    query(collection(db, 'agentes'), where('campaignId', '==', campanhaId)),
    { includeMetadataChanges: true },
    // Sem internet a lista vem só com o que está na memória, e faltariam fichas.
    (s) => !s.metadata.fromCache && aoMudar(s.docs.map((d) => ({ id: d.id, doc: d.data() as DocumentoFicha }))),
    aoFalhar,
  )
}

/**
 * Altera o JSON guardado de uma ficha numa transação (lê a versão mais nova antes de gravar).
 * Mexe direto no JSON do documento, então as referências às imagens ficam como estão.
 */
export async function alterarFicha(db: Firestore, fichaId: string, alterar: (agente: Record<string, any>) => void) {
  const ref = doc(db, 'agentes', fichaId)
  await runTransaction(db, async (t) => {
    const s = await t.get(ref)
    if (!s.exists()) throw new Error('A ficha não existe mais.')
    const bruto = JSON.parse(s.get('json') as string) as Record<string, any>
    alterar(bruto)
    const updatedAt = new Date().toISOString()
    bruto.updatedAt = updatedAt
    t.update(ref, { json: JSON.stringify(bruto), updatedAt })
  })
}

/** Uma imagem ou som da ficha, que fica à parte do documento dela. */
export async function lerArquivoDaFicha(db: Firestore, fichaId: string, hash: string): Promise<string | null> {
  const s = await getDoc(doc(db, 'agentes', fichaId, 'imagens', hash))
  if (!s.exists() && s.metadata.fromCache) throw new Error('Sem internet para buscar a música.')
  return s.exists() ? String(s.get('dados')) : null
}
