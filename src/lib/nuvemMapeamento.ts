// Conversão agente ↔ documento do Firestore, sem depender do Firebase (testável no Vitest).
//
// O documento guarda o agente como JSON (o mesmo formato do esquema Zod e da exportação), para não
// esbarrar nas limitações de tipo do Firestore (arrays de arrays, chaves com ponto...), mais os campos
// de controle no primeiro nível, que as regras de acesso leem. Esses campos de primeiro nível são a
// verdade: ao ler, eles sobrescrevem os equivalentes do JSON.
//
// Um documento do Firestore tem no máximo 1 MiB, então as imagens embutidas (data URL) vão para
// documentos próprios em `agentes/{id}/imagens/{hash}`; no JSON fica só a referência.

import { agenteSchema, type Agente } from './esquema'
import type { MetaFicha } from './acesso'

export const VERSAO_DOCUMENTO = 1
export const PREFIXO_IMAGEM = 'nuvem-imagem:'
/** A foto do agente fica no próprio documento se for pequena (a lista mostra sem leituras extras). */
export const LIMITE_FOTO_EMBUTIDA = 120_000
/** Teto do JSON no documento principal (o Firestore aceita ~1 MiB no total). */
export const LIMITE_JSON = 900_000
/** Teto de cada imagem (data URL) num documento próprio. */
export const LIMITE_IMAGEM = 900_000

export interface DocumentoFicha extends MetaFicha {
  version: number
  json: string
  name: string
  ownerName: string
  updatedAt: string
}

export interface ResultadoParaDocumento {
  doc: DocumentoFicha
  /** hash → data URL das imagens que ficam fora do documento principal. */
  imagens: Map<string, string>
}

export function ehImagemEmbutida(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.startsWith('data:image/')
}

/** O trecho da música tema também vai num documento próprio, no mesmo lugar das imagens. */
const ehSomEmbutido = (valor: string) => valor.startsWith('data:audio/')

/** O documento com o trecho da música tema, lido do JSON da conta; null = a ficha não tem. */
export function referenciaDoTema(json: string): string | null {
  return json.match(new RegExp(`"clip":"${PREFIXO_IMAGEM}([0-9a-f]+)"`))?.[1] ?? null
}

/** SHA-256 em hexadecimal (32 primeiros caracteres), usado como id do documento da imagem. */
export async function hashTexto(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32)
}

/** Percorre o valor trocando strings por `troca(string, caminho)`; devolve uma cópia. */
async function trocarStrings(
  valor: unknown,
  troca: (s: string, caminho: string) => Promise<string>,
  caminho = '',
): Promise<unknown> {
  if (typeof valor === 'string') return troca(valor, caminho)
  if (Array.isArray(valor)) {
    const saida = []
    for (let i = 0; i < valor.length; i++) saida.push(await trocarStrings(valor[i], troca, `${caminho}[${i}]`))
    return saida
  }
  if (valor && typeof valor === 'object') {
    const saida: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(valor)) saida[k] = await trocarStrings(v, troca, caminho ? `${caminho}.${k}` : k)
    return saida
  }
  return valor
}

/** Campos de controle lidos do agente. */
export function metaDoAgente(agente: Agente): MetaFicha {
  return {
    ownerId: agente.ownerId,
    campaignId: agente.campaignId,
    private: agente.sharing.private,
    gmCanEdit: agente.sharing.gmCanEdit,
    anyoneCanEdit: agente.sharing.anyoneCanEdit,
  }
}

export async function agenteParaDocumento(agente: Agente, ownerName = ''): Promise<ResultadoParaDocumento> {
  const imagens = new Map<string, string>()
  const semImagens = await trocarStrings(agente, async (s, caminho) => {
    if (!ehImagemEmbutida(s) && !ehSomEmbutido(s)) return s
    if (caminho === 'info.photoUrl' && s.length <= LIMITE_FOTO_EMBUTIDA) return s
    const hash = await hashTexto(s)
    imagens.set(hash, s)
    return PREFIXO_IMAGEM + hash
  })
  const json = JSON.stringify(semImagens)
  if (json.length > LIMITE_JSON) {
    throw new Error(
      `A ficha "${agente.info.name || 'sem nome'}" ficou grande demais para a nuvem (${Math.round(json.length / 1024)} KB sem as imagens).`,
    )
  }
  for (const [hash, url] of imagens) {
    if (url.length > LIMITE_IMAGEM) {
      if (ehSomEmbutido(url)) throw new Error(`A música tema da ficha "${agente.info.name || 'sem nome'}" ficou grande demais. Escolha a música de novo.`)
      throw new Error(`Uma imagem da ficha "${agente.info.name || 'sem nome'}" passa de 900 KB (${hash}). Reduza antes de enviar.`)
    }
  }
  return {
    doc: {
      ...metaDoAgente(agente),
      version: VERSAO_DOCUMENTO,
      json,
      name: agente.info.name,
      ownerName,
      updatedAt: agente.updatedAt,
    },
    imagens,
  }
}

/** Hashes das imagens referenciadas no JSON de um documento. */
export function imagensReferenciadas(json: string): Set<string> {
  const achados = new Set<string>()
  const re = new RegExp(`"${PREFIXO_IMAGEM}([0-9a-f]+)"`, 'g')
  for (const m of json.matchAll(re)) achados.add(m[1])
  return achados
}

/**
 * Remonta o agente a partir do documento e das imagens já baixadas.
 * Imagem que não veio vira string vazia (a ficha abre sem ela em vez de quebrar).
 */
export async function documentoParaAgente(doc: DocumentoFicha, imagens: Map<string, string>): Promise<Agente> {
  const bruto = JSON.parse(doc.json) as unknown
  const comImagens = await trocarStrings(bruto, async (s) =>
    s.startsWith(PREFIXO_IMAGEM) ? (imagens.get(s.slice(PREFIXO_IMAGEM.length)) ?? '') : s,
  )
  const agente = agenteSchema.parse(comImagens)
  agente.ownerId = doc.ownerId
  agente.campaignId = doc.campaignId
  agente.sharing = { private: doc.private, gmCanEdit: doc.gmCanEdit, anyoneCanEdit: doc.anyoneCanEdit }
  return agente
}
