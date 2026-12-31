// Cenas e biblioteca de imagens da mesa, guardadas só no aparelho do mestre. Banco próprio
// (separado do das fichas). As imagens são guardadas pelo hash: a mesma imagem nunca se repete.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { semPastas, type Pastas } from './biblioteca'
import { imagensDaCena, lerCena, type Cena, type Modelo, type TipoLuz } from './cena'
import type { Lugar } from './divisao'
import type { JogoGuardado } from './jogo.svelte'
import { lerListas, type ListaMusica } from './musica'
import type { PedidoPresenca } from './presenca'

export interface CenaSalva {
  id: string
  campanhaId: string
  nome: string
  criadaEm: string
  /** Grupo em que o mestre a guardou, e o lugar na lista. */
  pasta?: string
  ordem?: number
  /** Lista de músicas que toca nela. */
  musica?: string
  cena: Cena
  /** A cena como estava guardada, quando só deu para ler uma parte dela. */
  original?: unknown
  /** O mestre já foi avisado do defeito. */
  avisada?: boolean
}

type TipoImagem = 'mapa' | 'token' | 'imagem' | 'som'

export interface ItemBiblioteca {
  hash: string
  nome: string
  /** `imagem` = pista, foto ou documento para mostrar a todos; `som` = música, ambiente ou efeito. */
  tipo: TipoImagem
  /** Outras listas em que a mesma imagem também aparece. */
  tambem?: TipoImagem[]
  largura: number
  altura: number
  /** Mapa animado em vídeo. */
  video?: boolean
  /** Mapa animado em GIF, WebP ou PNG. */
  animada?: boolean
  /** Do som, em segundos. */
  duracao?: number
  /** Pasta em cada lista em que aparece. */
  pastas?: { mapa?: string; token?: string; imagem?: string }
  /** Tamanho com que o token entra no mapa, em quadrados; sem isso, 1. */
  lado?: number
}

export interface ImagemSalva extends ItemBiblioteca {
  blob: Blob
}

/** Como fica no banco: onde o Safari não guarda Blob (janela privada), vão os bytes e o tipo. */
type ImagemGuardada = ItemBiblioteca & ({ blob: Blob } | { blob?: undefined; bytes: ArrayBuffer; formato: string })

/** Quando quiserem, só na vez de cada um ou nunca. */
export type Movimento = 'livre' | 'vez' | 'parado'

export interface OpcoesMesa {
  campanhaId: string
  /** Cena que os jogadores veem. */
  cenaId: string
  /** Com o grupo dividido, quem está em outra cena. */
  lugares?: Lugar[]
  /** Os jogadores veem os PV dos tokens. */
  mostrarPv: boolean
  /** Os jogadores veem quem está com metade dos PV ou menos. */
  mostrarMachucado?: boolean
  jogadoresDesenham?: boolean
  /** Quando os jogadores movem os tokens. */
  movimento?: Movimento
  /** Falso = os jogadores só recebem a imagem parada dos mapas animados. */
  animacoes?: boolean
  /** Continua pausada se o mestre recarregar a página. */
  pausada?: boolean
  jogadoresTrocamFigura?: boolean
  /** Diário que o grupo lê e anotações só do mestre. */
  diario?: string
  notas?: string
  /** Imagens que os jogadores podem rever. */
  pistas?: string[]
  /** Tokens guardados para usar de novo. */
  modelos?: Modelo[]
  /** Tipos de luz; sem isto, os prontos (`luzes.ts`). */
  tiposDeLuz?: TipoLuz[]
  /** Pastas criadas, para as vazias não sumirem. */
  pastas?: Partial<Pastas>
  /** Testes de Presença Perturbadora pedidos, e as criaturas (cena e token) para as quais o mestre já foi avisado. */
  presencas?: PedidoPresenca[]
  presencasVistas?: string[]
  /** Testes pedidos, investigação, contadores e quadros dos casos. */
  jogo?: JogoGuardado
  /** Listas de músicas (no registro à parte, de todas as campanhas). */
  listas?: ListaMusica[]
  /** Lista do combate, volume da música e tema do personagem no acerto crítico. */
  musicaCombate?: string
  musicaVolume?: number
  temaNoCritico?: boolean
  /** Última cópia de segurança e última vez que o mestre deixou para depois. */
  copiaEm?: string
  copiaAdiadaEm?: string
}

interface Esquema extends DBSchema {
  cenas: { key: string; value: CenaSalva; indexes: { porCampanha: string } }
  imagens: { key: string; value: ImagemGuardada }
  /** Última cena usada e escolhas do mestre em cada campanha. */
  opcoes: { key: string; value: OpcoesMesa }
}

let conexao: Promise<IDBPDatabase<Esquema>> | null = null
let aberto: IDBPDatabase<Esquema> | null = null

function banco() {
  conexao ??= openDB<Esquema>('marcados-mesa', 1, {
    upgrade(db) {
      db.createObjectStore('cenas', { keyPath: 'id' }).createIndex('porCampanha', 'campanhaId')
      db.createObjectStore('imagens', { keyPath: 'hash' })
      db.createObjectStore('opcoes', { keyPath: 'campanhaId' })
    },
    // O navegador fechou o banco por conta própria: abre de novo na próxima vez.
    terminated: () => (aberto = conexao = null),
  }).then((db) => (aberto = db), (e) => {
    // Sem isto, uma falha passageira valeria até recarregar a página.
    conexao = null
    throw e
  })
  return conexao
}

/** Grava sem esperar nada antes: com a página fechando, o que ficasse para depois se perderia. */
async function gravarJa<N extends 'cenas' | 'opcoes'>(nome: N, valor: Esquema[N]['value']) {
  const tx = (aberto ?? (await banco())).transaction(nome, 'readwrite')
  const gravado = tx.store.put(valor)
  tx.commit()
  await Promise.all([gravado, tx.done])
}

/** Cenas da campanha, da mais antiga para a mais nova. A que tiver defeito vem com o que deu para ler. */
export async function listarCenas(campanhaId: string): Promise<CenaSalva[]> {
  const lista = await (await banco()).getAllFromIndex('cenas', 'porCampanha', campanhaId)
  return lista
    .map((c) => {
      const { cena, inteira } = lerCena(c.cena)
      return inteira ? { ...c, cena } : { ...c, cena, original: c.original ?? c.cena }
    })
    .sort((a, b) => (a.ordem ?? Infinity) - (b.ordem ?? Infinity) || a.criadaEm.localeCompare(b.criadaEm))
}

export function salvarCena(c: CenaSalva) {
  return gravarJa('cenas', c)
}

export async function apagarCena(id: string) {
  await (await banco()).delete('cenas', id)
}

export async function lerOpcoes(campanhaId: string): Promise<OpcoesMesa | null> {
  return (await (await banco()).get('opcoes', campanhaId)) ?? null
}

export function salvarOpcoes(opcoes: OpcoesMesa) {
  return gravarJa('opcoes', opcoes)
}

const { compare } = new Intl.Collator('pt-BR', { numeric: true })
const porNome = (a: ItemBiblioteca, b: ItemBiblioteca) => compare(a.nome, b.nome)

/** A lista com mais um item, no lugar em que `listarBiblioteca` o poria; o que tiver o mesmo hash sai. */
export function comItem(lista: ItemBiblioteca[], item: ItemBiblioteca): ItemBiblioteca[] {
  const nova = lista.filter((b) => b.hash !== item.hash)
  const antes = nova.findIndex((b) => porNome(b, item) > 0 || (porNome(b, item) === 0 && b.hash > item.hash))
  nova.splice(antes < 0 ? nova.length : antes, 0, item)
  return nova
}

export async function listarBiblioteca(): Promise<ItemBiblioteca[]> {
  const todas = await (await banco()).getAll('imagens')
  return todas
    .map(({ hash, nome, tipo, tambem, largura, altura, video, animada, duracao, pastas, lado }) => ({ hash, nome, tipo, largura, altura, ...(tambem ? { tambem } : {}), ...(video ? { video } : {}), ...(animada ? { animada } : {}), ...(duracao ? { duracao } : {}), ...(pastas ? { pastas } : {}), ...(lado ? { lado } : {}) }))
    .sort(porNome)
}

export async function salvarImagem(imagem: ImagemSalva) {
  const db = await banco()
  try {
    await db.put('imagens', imagem)
  } catch (e) {
    if ((e as DOMException).name === 'QuotaExceededError') throw e
    const { blob, ...item } = imagem
    await db.put('imagens', { ...item, bytes: await blob.arrayBuffer(), formato: blob.type })
  }
}

export async function obterImagem(hash: string): Promise<ImagemSalva | null> {
  const g = await (await banco()).get('imagens', hash)
  if (!g || g.blob) return g ?? null
  const { bytes, formato, ...item } = g
  return { ...item, blob: new Blob([bytes], { type: formato }) }
}

/** Muda o que se sabe da imagem sem mexer nela. */
export async function mudarItens(hashes: string[], mudar: (item: ItemBiblioteca) => Partial<Pick<ItemBiblioteca, 'nome' | 'pastas' | 'lado' | 'animada'>>) {
  const tx = (await banco()).transaction('imagens', 'readwrite')
  for (const hash of hashes) {
    const g = await tx.store.get(hash)
    if (g) await tx.store.put({ ...g, ...mudar(g) })
  }
  await tx.done
}

/** A biblioteca é de todas as campanhas, e as pastas dela também: ficam num registro à parte. */
const DA_BIBLIOTECA = '*biblioteca'

export async function lerPastas(campanhaId: string): Promise<Pastas> {
  const [daqui, geral] = [await lerOpcoes(campanhaId), await lerOpcoes(DA_BIBLIOTECA)]
  return { ...semPastas(), ...geral?.pastas, cena: daqui?.pastas?.cena ?? [] }
}

export function salvarPastasDaBiblioteca({ mapa, token, imagem }: Pastas) {
  return salvarOpcoes({ campanhaId: DA_BIBLIOTECA, cenaId: '', mostrarPv: false, pastas: { mapa, token, imagem } })
}

/** As listas de músicas servem em todas as campanhas, como os sons. */
const DAS_MUSICAS = '*musicas'

export async function listarMusicas(): Promise<ListaMusica[]> {
  return lerListas((await lerOpcoes(DAS_MUSICAS))?.listas)
}

export function salvarMusicas(listas: ListaMusica[]) {
  return salvarOpcoes({ campanhaId: DAS_MUSICAS, cenaId: '', mostrarPv: false, listas })
}

/** As criaturas do mestre também servem em todas as campanhas. */
const DAS_CRIATURAS = '*criaturas'

export async function listarCriaturas(): Promise<Modelo[]> {
  return (await lerOpcoes(DAS_CRIATURAS))?.modelos ?? []
}

/** Uma por uma, lendo antes de gravar: a mesa de outra campanha pode estar aberta em outra aba. */
export async function mudarCriaturas(novas: Modelo[], tiradas: string[] = []) {
  const tx = (await banco()).transaction('opcoes', 'readwrite')
  const guardadas = (await tx.store.get(DAS_CRIATURAS))?.modelos ?? []
  const fora = new Set([...novas.map((m) => m.id), ...tiradas])
  await tx.store.put({ campanhaId: DAS_CRIATURAS, cenaId: '', mostrarPv: false, modelos: [...guardadas.filter((m) => !fora.has(m.id)), ...novas] })
  await tx.done
}

/** Nome de uma cena ou de um modelo (de qualquer campanha) que usa a imagem, ou null se ela pode ser apagada. */
export async function quemUsa(hash: string): Promise<string | null> {
  const cenas = await (await banco()).getAll('cenas')
  const opcoes = await (await banco()).getAll('opcoes')
  const modelos = opcoes.flatMap((o) => o.modelos ?? [])
  const casos = opcoes.flatMap((o) => o.jogo?.casos ?? [])
  return cenas.find((c) => imagensDaCena(lerCena(c.cena).cena).includes(hash))?.nome ?? modelos.find((t) => t.imagem === hash)?.nome ?? casos.find((c) => c.cartoes.some((k) => k.imagem === hash))?.nome ?? null
}

export async function apagarImagem(hash: string) {
  await (await banco()).delete('imagens', hash)
}

/** Pede ao navegador para não apagar os mapas sozinho quando faltar espaço. */
export async function pedirPersistencia() {
  await navigator.storage?.persist?.().catch(() => false)
}
