// Encontro entre mestre e jogadores no Firestore. Só serve para os navegadores se acharem: mapa,
// tokens e nomes não passam por aqui.
//   mesas/{codigo}                 { name, gmUid, campaignId, aberta }  (o código é o segredo do link;
//                                  `aberta` = sessão do mestre em andamento, ou null)
//   mesas/{codigo}/entradas/{id}   { sessao, oferta, uid?, resposta? }  (apagada assim que é respondida;
//                                  `uid` = conta de quem pede, conferida pelas regras)

import {
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { gerarCodigo, type Campanha } from '../campanhaMapeamento'
import { ErroSemInternet } from '../internet.svelte'

export interface Mesa {
  id: string
  name: string
  gmUid: string
  campaignId: string
  aberta: string | null
}

const deDocumento = (s: { id: string; data(): unknown }): Mesa => ({ ...(s.data() as Omit<Mesa, 'id'>), id: s.id })

export async function obterMesa(db: Firestore, id: string): Promise<Mesa | null> {
  const s = await getDoc(doc(db, 'mesas', id))
  return s.exists() ? deDocumento(s) : null
}

/** A mesa da campanha (para o mestre e os jogadores dela). */
export async function mesaDaCampanha(db: Firestore, campanhaId: string): Promise<Mesa | null> {
  const s = await getDocs(query(collection(db, 'mesas'), where('campaignId', '==', campanhaId), limit(1)))
  // Sem internet, vazio não quer dizer que não existe: quem chama criaria outra mesa.
  if (s.empty && s.metadata.fromCache) throw new ErroSemInternet()
  return s.empty ? null : deDocumento(s.docs[0])
}

export async function criarMesa(db: Firestore, campanha: Pick<Campanha, 'id' | 'name' | 'gmUid'>): Promise<Mesa> {
  const id = gerarCodigo()
  const dados = { name: campanha.name, gmUid: campanha.gmUid, campaignId: campanha.id, aberta: null }
  await setDoc(doc(db, 'mesas', id), dados)
  return { id, ...dados }
}

export async function apagarMesa(db: Firestore, id: string) {
  await limparEntradas(db, id)
  await deleteDoc(doc(db, 'mesas', id))
}

/** Troca o link: quem tinha o antigo não entra mais. A cena continua, porque é guardada pela campanha. */
export async function trocarLinkDaMesa(db: Firestore, mesa: Mesa): Promise<Mesa> {
  await apagarMesa(db, mesa.id)
  return criarMesa(db, { id: mesa.campaignId, name: mesa.name, gmUid: mesa.gmUid })
}

export async function marcarAberta(db: Firestore, id: string, sessao: string | null) {
  await updateDoc(doc(db, 'mesas', id), { aberta: sessao })
}

export function observarMesa(db: Firestore, id: string, aoMudar: (m: Mesa | null) => void, aoFalhar: (e: unknown) => void) {
  return onSnapshot(
    doc(db, 'mesas', id),
    { includeMetadataChanges: true },
    // Sem internet, "não existe" só quer dizer que ela não está na memória.
    (s) => (s.exists() || !s.metadata.fromCache) && aoMudar(s.exists() ? deDocumento(s) : null),
    aoFalhar,
  )
}

/** A internet voltou: o banco tenta na hora, em vez de esperar a próxima tentativa dele. */
export async function religar(db: Firestore) {
  await disableNetwork(db)
  await enableNetwork(db)
}

/**
 * O mestre troca de sessão quando a internet dele volta, para quem caiu entrar de novo na hora. O começo
 * fica igual: quem continuou ligado a ele (na mesma rede) sabe que não precisa fazer nada.
 */
export const mesmaSessao = (a: string | null, b: string | null) => !!a && !!b && a.split('.')[0] === b.split('.')[0]

// ---------- Entradas ----------

export async function limparEntradas(db: Firestore, mesaId: string) {
  for (;;) {
    const s = await getDocs(query(collection(db, 'mesas', mesaId, 'entradas'), limit(400)))
    if (s.empty) return
    const lote = writeBatch(db)
    for (const d of s.docs) lote.delete(d.ref)
    await lote.commit()
  }
}

/** Mestre: cada pedido de entrada desta sessão. */
export function observarEntradas(
  db: Firestore,
  mesaId: string,
  sessao: string,
  /** `uid`: a conta que as regras conferiram. É a única em que o mestre acredita. */
  aoPedir: (entradaId: string, oferta: string, uid?: string) => void,
  aoFalhar: (e: unknown) => void,
) {
  return onSnapshot(
    query(collection(db, 'mesas', mesaId, 'entradas'), where('sessao', '==', sessao)),
    (s) => {
      for (const c of s.docChanges()) if (c.type === 'added') aoPedir(c.doc.id, c.doc.get('oferta') as string, c.doc.get('uid') as string | undefined)
    },
    aoFalhar,
  )
}

export async function responderEntrada(db: Firestore, mesaId: string, entradaId: string, resposta: string) {
  await updateDoc(doc(db, 'mesas', mesaId, 'entradas', entradaId), { resposta })
}

export async function apagarEntrada(db: Firestore, mesaId: string, entradaId: string) {
  await deleteDoc(doc(db, 'mesas', mesaId, 'entradas', entradaId))
}

/** Jogador: pede para entrar e chama `aoResponder` quando o mestre responde. Devolve como parar de esperar. */
export async function pedirEntrada(
  db: Firestore,
  mesaId: string,
  sessao: string,
  oferta: string,
  /** Conta aberta neste navegador, se houver. */
  uid: string | undefined,
  aoResponder: (resposta: string) => void,
): Promise<() => void> {
  const ref = doc(db, 'mesas', mesaId, 'entradas', gerarCodigo())
  await setDoc(ref, { sessao, oferta, ...(uid ? { uid } : {}) })
  let respondida = false
  return onSnapshot(
    ref,
    (s) => {
      const resposta = s.get('resposta') as string | undefined
      if (!resposta || respondida) return
      respondida = true
      aoResponder(resposta)
    },
    (e) => console.error('Falha ao esperar a resposta da mesa', e),
  )
}
