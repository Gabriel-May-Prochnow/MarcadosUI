// Fichas no Firestore. Estrutura:
//   agentes/{id}                  DocumentoFicha (JSON do agente + campos de controle)
//   agentes/{id}/imagens/{hash}   { dados: data URL }
//   campanhas/...                 campanhas, convite e log (ver `campanhas.ts`)
//   permitidos/{email}            lista de e-mails do grupo (editada só pelo console do Firebase)

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import type { Agente } from './esquema'
import { LIMITE_FICHAS, type MetaFicha } from './acesso'
import type { ArmazenamentoAgentes } from './armazenamento'
import {
  agenteParaDocumento,
  documentoParaAgente,
  imagensReferenciadas,
  type DocumentoFicha,
} from './nuvemMapeamento'
import { reduzirImagem } from './imagens'
import { LIMITE_IMAGEM, ehImagemEmbutida } from './nuvemMapeamento'

interface Existente {
  ownerName: string
  meta: MetaFicha
}

export interface UsuarioNuvem {
  uid: string
  nome: string
}

/** Reduz imagens grandes demais para caber num documento (fichas antigas do backup do C.R.I.S.). */
async function reduzirImagensGrandes(agente: Agente): Promise<Agente> {
  const copia = structuredClone(agente)
  const reduzir = async (url: string, lado: number) =>
    ehImagemEmbutida(url) && url.length > LIMITE_IMAGEM ? reduzirImagem(url, lado) : url
  copia.info.photoUrl = await reduzir(copia.info.photoUrl, 320)
  for (const h of copia.abilities) h.image = await reduzir(h.image, 160)
  for (const i of copia.inventory.items) i.image = await reduzir(i.image, 160)
  return copia
}

/** Erro de quem tenta passar do limite de fichas na conta online. */
export class ErroLimiteFichas extends Error {
  constructor() {
    super(
      `Você já tem ${LIMITE_FICHAS} fichas na sua conta online, que é o máximo por pessoa. Apague uma delas para poder criar outra.`,
    )
    this.name = 'ErroLimiteFichas'
  }
}

export function criarArmazenamentoNuvem(db: Firestore, usuario: UsuarioNuvem): ArmazenamentoAgentes {
  const colecao = collection(db, 'agentes')
  const refUsuario = doc(db, 'usuarios', usuario.uid)

  /**
   * Ids das fichas de que o usuário é dono (`usuarios/{uid}.fichas`, conferido pelas regras).
   * Na primeira vez, o documento é criado a partir das fichas que a pessoa já tem.
   */
  let minhas: string[] | null = null
  async function fichasMinhas(): Promise<string[]> {
    if (minhas) return minhas
    const s = await getDoc(refUsuario)
    if (s.exists()) {
      minhas = (s.get('fichas') as string[]) ?? []
    } else {
      const donas = await getDocs(query(colecao, where('ownerId', '==', usuario.uid)))
      minhas = donas.docs.map((d) => d.id)
      await setDoc(refUsuario, { fichas: minhas, alterada: '' })
    }
    return minhas
  }
  /**
   * Fichas que já existem na nuvem → dono e campos de controle gravados. Ao atualizar, o dono é
   * sempre o gravado, e quem não é dono não mexe nos campos de controle (as regras recusariam).
   */
  const existentes = new Map<string, Existente>()
  const lembrar = (id: string, d: DocumentoFicha) =>
    existentes.set(id, {
      ownerName: d.ownerName,
      meta: {
        ownerId: d.ownerId,
        campaignId: d.campaignId,
        private: d.private,
        gmCanEdit: d.gmCanEdit,
        anyoneCanEdit: d.anyoneCanEdit,
      },
    })
  /** Imagens já gravadas de cada ficha (para gravar só as novas e apagar as que saíram). */
  const imagensGravadas = new Map<string, Set<string>>()
  /** Imagens já baixadas de cada ficha (para acompanhar ao vivo sem baixar tudo de novo). */
  const imagensBaixadas = new Map<string, Map<string, string>>()
  /** Fichas da última lista: voltar para ela mostra estas na hora, enquanto a conta responde. */
  let naLista: Map<string, Agente> | null = null
  const lembrarNaLista = (a: Agente) => {
    if (a.ownerId === usuario.uid) naLista?.set(a.id, a)
  }

  async function baixarImagens(id: string, hashes: Iterable<string>): Promise<Map<string, string>> {
    const mapa = new Map<string, string>()
    await Promise.all(
      [...hashes].map(async (hash) => {
        const s = await getDoc(doc(db, 'agentes', id, 'imagens', hash))
        if (s.exists()) mapa.set(hash, s.get('dados') as string)
      }),
    )
    return mapa
  }

  async function idsDasImagens(id: string): Promise<Set<string>> {
    const s = await getDocs(collection(db, 'agentes', id, 'imagens'))
    return new Set(s.docs.map((d) => d.id))
  }

  return {
    tipo: 'nuvem',

    /** Só as minhas fichas (as da campanha o mestre vê no Escudo). Só a foto vem junto, sem as outras imagens. */
    async listar() {
      const minhas = await getDocs(query(colecao, where('ownerId', '==', usuario.uid)))
      const docs = new Map<string, DocumentoFicha>()
      for (const s of minhas.docs) docs.set(s.id, s.data() as DocumentoFicha)
      const agentes: Agente[] = []
      for (const [id, d] of docs) {
        lembrar(id, d)
        try {
          const foto = JSON.parse(d.json)?.info?.photoUrl as string | undefined
          const hashes = foto ? imagensReferenciadas(JSON.stringify(foto)) : new Set<string>()
          agentes.push(await documentoParaAgente(d, await baixarImagens(id, hashes)))
        } catch (e) {
          console.error(`Ficha ${id} ilegível na nuvem`, e)
        }
      }
      naLista = new Map(agentes.map((a) => [a.id, a]))
      return agentes
    },

    ultimaLista: () => naLista && [...naLista.values()],

    async obter(id) {
      // As regras recusam ler ficha inexistente ou invisível para você: para o site, as duas "não existem".
      const s = await getDoc(doc(colecao, id)).catch((e: { code?: string }) => {
        if (e.code === 'permission-denied') return null
        throw e
      })
      if (!s?.exists()) return undefined
      const d = s.data() as DocumentoFicha
      lembrar(id, d)
      const hashes = imagensReferenciadas(d.json)
      imagensGravadas.set(id, new Set(hashes))
      const imagens = await baixarImagens(id, hashes)
      imagensBaixadas.set(id, imagens)
      return documentoParaAgente(d, imagens)
    },

    observar(id, aoMudar) {
      return onSnapshot(
        doc(colecao, id),
        async (s) => {
          // Gravações desta aba aparecem primeiro como pendentes: não são novidade.
          if (!s.exists() || s.metadata.hasPendingWrites) return
          const d = s.data() as DocumentoFicha
          lembrar(id, d)
          const hashes = imagensReferenciadas(d.json)
          const conhecidas = imagensBaixadas.get(id) ?? new Map<string, string>()
          const faltam = [...hashes].filter((h) => !conhecidas.has(h))
          if (faltam.length) for (const [h, v] of await baixarImagens(id, faltam)) conhecidas.set(h, v)
          imagensBaixadas.set(id, conhecidas)
          imagensGravadas.set(id, new Set(hashes))
          try {
            const agente = await documentoParaAgente(d, conhecidas)
            lembrarNaLista(agente)
            aoMudar(agente)
          } catch (e) {
            console.error(`Ficha ${id} ilegível na nuvem`, e)
          }
        },
        (e) => console.error('Falha ao acompanhar a ficha', e),
      )
    },

    async salvar(agenteOriginal) {
      let agente = agenteOriginal
      const id = agente.id
      // Antes de qualquer espera: quem volta para a lista já vê o que mudou.
      if (existentes.get(id)?.meta.ownerId === usuario.uid) lembrarNaLista(agente)
      if (!existentes.has(id)) {
        // Pode existir sem estar no cache (ex.: "substituir" na importação): confere uma vez.
        const s = await getDoc(doc(colecao, id)).catch(() => null)
        if (s?.exists()) {
          lembrar(id, s.data() as DocumentoFicha)
          imagensGravadas.set(id, await idsDasImagens(id))
        }
      }
      const gravado = existentes.get(id)
      if (!gravado) {
        agente = { ...agente, ownerId: usuario.uid }
      } else if (gravado.meta.ownerId === usuario.uid) {
        agente = { ...agente, ownerId: usuario.uid }
      } else {
        const m = gravado.meta
        agente = {
          ...agente,
          ownerId: m.ownerId,
          campaignId: m.campaignId,
          sharing: { private: m.private, gmCanEdit: m.gmCanEdit, anyoneCanEdit: m.anyoneCanEdit },
        }
      }
      const criando = !gravado
      agente = await reduzirImagensGrandes(agente)

      const { doc: documento, imagens } = await agenteParaDocumento(
        agente,
        gravado ? gravado.ownerName : usuario.nome,
      )
      const gravadas = imagensGravadas.get(id) ?? new Set<string>()
      const gravarImagens = async () => {
        for (const [hash, dados] of imagens) {
          if (!gravadas.has(hash)) await setDoc(doc(db, 'agentes', id, 'imagens', hash), { dados })
        }
      }
      // As regras das imagens conferem a ficha-mãe: ao criar, ela vem primeiro; ao atualizar, as
      // imagens novas vêm antes, para ninguém ler uma referência sem a imagem.
      if (criando) {
        // A ficha nova e a entrada na lista de fichas da pessoa vão juntas (as regras conferem o limite).
        const atuais = await fichasMinhas()
        if (atuais.length >= LIMITE_FICHAS) throw new ErroLimiteFichas()
        const novas = [...atuais, id]
        const lote = writeBatch(db)
        lote.set(doc(colecao, id), documento)
        lote.set(refUsuario, { fichas: novas, alterada: id })
        await lote.commit()
        minhas = novas
        await gravarImagens()
      } else {
        await gravarImagens()
        await setDoc(doc(colecao, id), documento)
      }
      lembrar(id, documento)
      lembrarNaLista(agente)
      for (const hash of gravadas) {
        if (!imagens.has(hash)) await deleteDoc(doc(db, 'agentes', id, 'imagens', hash))
      }
      imagensGravadas.set(id, new Set(imagens.keys()))
    },

    async apagar(id) {
      for (const hash of await idsDasImagens(id)) await deleteDoc(doc(db, 'agentes', id, 'imagens', hash))
      const atuais = await fichasMinhas()
      const lote = writeBatch(db)
      lote.delete(doc(colecao, id))
      if (atuais.includes(id)) {
        const restantes = atuais.filter((x) => x !== id)
        lote.set(refUsuario, { fichas: restantes, alterada: id })
        minhas = restantes
      }
      await lote.commit()
      existentes.delete(id)
      imagensGravadas.delete(id)
      naLista?.delete(id)
    },

    async versoes() {
      const s = await getDocs(query(colecao, where('ownerId', '==', usuario.uid)))
      return s.docs.map((d) => ({ id: d.id, updatedAt: (d.data() as DocumentoFicha).updatedAt }))
    },

    async cota() {
      return { usadas: (await fichasMinhas()).length, maximo: LIMITE_FICHAS }
    },
  }
}

/** O e-mail está na lista do grupo? (`permitidos/{email}`, editada no console do Firebase.) */
export async function emailPermitido(db: Firestore, email: string): Promise<boolean> {
  try {
    return (await getDoc(doc(db, 'permitidos', email.toLowerCase()))).exists()
  } catch (e) {
    // Sem internet não dá para saber: quem chama decide com a cópia deste aparelho.
    if ((e as { code?: string }).code === 'unavailable') throw e
    return false
  }
}
