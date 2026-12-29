// Biblioteca do Owlbear Rodeo: o arquivo .ob2 que ele exporta em "Manage Storage". É um ZIP com `manifest.json`
// (imagens e cenas), as imagens e um JSON por cena. O formato foi lido do conversor oficial (1to2.owlbear.app)
// e dos tipos do SDK deles. Puro, testado no Vitest.

import { z } from 'zod'
import { cenaVazia, consertar, LADO_MAXIMO, limitar, LIMITE_MAPAS, LIMITE_TOKENS, METROS_POR_QUADRADO, proximaCor, TOKEN_MAX, TOKEN_MIN, tokenSchema, type Cena, type MapaNaCena } from './cena'
import { losangoDe } from './chao'
import { cabem, guardarMapas } from './mapas'
import { LIMITE_VIDEO } from './protocolo'
import { abrirZip, type ItemZip } from './zip'

/** Pasta em que mapas e cenas entram; as dos tokens começam com este nome. */
export const PASTA_OWLBEAR = 'Owlbear'
/** Não vêm no arquivo, só pelo endereço: o que o próprio Owlbear oferece e o que uma cena usa mas já saiu da biblioteca de lá. */
const SITE_IMAGENS = 'https://images.owlbear.rodeo/'
const LIMITE_JSON = 100 * 1024 * 1024
/** Lado do maior mapa da cena, em pixels: o mesmo a que as imagens são reduzidas. */
const LADO_NA_CENA = 4096

/** Uma imagem que vem de fora para a biblioteca. */
export interface ItemDeFora {
  /** Como a cena a chama. */
  id: string
  nome: string
  tipo: 'mapa' | 'token'
  pasta: string
  /** Tamanho com que o token entra no mapa, em quadrados. */
  lado?: number
  abrir: () => Promise<Blob>
}

export interface CenaDeFora {
  nome: string
  /** Imagens que ela usa, pelo `id`. */
  imagens: string[]
  /** `hashes`: como cada imagem ficou na nossa biblioteca. As que faltam ficam de fora. */
  montar: (hashes: Map<string, ImagemPosta>, novoId: () => string) => Cena
}

export interface ImagemPosta {
  hash: string
  video?: boolean
  animada?: boolean
  transparente?: boolean
}

export interface BibliotecaOwlbear {
  itens: ItemDeFora[]
  cenas: CenaDeFora[]
  /** Nomes do que não deu para ler. */
  comDefeito: string[]
}

const numero = z.number().finite()
const ponto = z.object({ x: numero, y: numero })
const imagem = z.object({ url: z.string().min(1).max(2000), mime: z.string().max(100).catch(''), width: numero.positive(), height: numero.positive() })
const gradeImagem = z.object({ dpi: numero.positive(), offset: ponto })

const itemImagem = z.object({
  name: z.string().catch(''),
  path: z.string().catch(''),
  type: z.string().catch(''),
  metadata: z.object({ image: imagem, grid: gradeImagem.optional().catch(undefined), scale: ponto.catch({ x: 1, y: 1 }), type: z.string().optional().catch(undefined) }),
})
const itemCena = z.object({ name: z.string().catch(''), metadata: z.object({ doc: z.string().min(1) }) })

const pecaDaCena = z.object({
  id: z.string(),
  type: z.literal('IMAGE'),
  layer: z.string(),
  name: z.string().catch(''),
  image: imagem,
  grid: gradeImagem,
  position: ponto,
  rotation: numero.catch(0),
  scale: ponto.catch({ x: 1, y: 1 }),
  visible: z.boolean().catch(true),
  locked: z.boolean().catch(false),
  zIndex: numero.catch(0),
  attachedTo: z.string().optional().catch(undefined),
  text: z.object({ plainText: z.string().catch('') }).optional().catch(undefined),
})
type Peca = z.infer<typeof pecaDaCena>

const documento = z.object({
  grid: z.object({ dpi: numero.positive().catch(150), type: z.string().catch('SQUARE'), scale: z.string().catch('') }).catch({ dpi: 150, type: 'SQUARE', scale: '' }),
  items: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]).catch({}),
  fog: z.object({ filled: z.boolean().catch(false) }).catch({ filled: false }),
})

/** O que cada lista do Owlbear é aqui. */
const PASTAS: Record<string, string> = {
  CHARACTER: `${PASTA_OWLBEAR}: personagens`,
  PROP: `${PASTA_OWLBEAR}: objetos`,
  MOUNT: `${PASTA_OWLBEAR}: montarias`,
  ATTACHMENT: `${PASTA_OWLBEAR}: acessórios`,
  NOTE: `${PASTA_OWLBEAR}: notas`,
}

function listaDe({ path, type, metadata }: z.infer<typeof itemImagem>): string {
  for (const texto of [path.match(/images\/([a-z]+)/i)?.[1], metadata.type, type]) {
    const lista = texto?.toUpperCase().replace(/S$/, '')
    if (lista && (lista === 'MAP' || lista in PASTAS)) return lista
  }
  return 'CHARACTER'
}

/** Quadrados que o lado maior da imagem ocupa. */
function quadrados(img: { width: number; height: number }, dpi: number, escala: { x: number; y: number }): number {
  const lado = Math.max(img.width * Math.abs(escala.x), img.height * Math.abs(escala.y)) / dpi
  return limitar(Math.round(lado * 100) / 100 || 1, TOKEN_MIN, TOKEN_MAX)
}

export async function lerOwlbear(arquivo: Blob): Promise<BibliotecaOwlbear> {
  const zip = await abrirZip(arquivo)
  const manifesto = zip?.get('manifest.json')
  if (!zip || !manifesto) throw new Error('Este arquivo não é uma biblioteca do Owlbear. Use o arquivo que termina em .ob2.')
  let bruto: unknown
  try {
    bruto = JSON.parse(new TextDecoder().decode(await manifesto.ler(LIMITE_JSON)))
  } catch {
    throw new Error('A lista dentro deste arquivo está estragada. Exporte de novo no Owlbear.')
  }
  const assets = (bruto as { assets?: unknown } | null)?.assets
  if (typeof assets !== 'object' || !assets) throw new Error('Este arquivo do Owlbear está num formato que o site ainda não conhece.')

  const r: BibliotecaOwlbear = { itens: [], cenas: [], comDefeito: [] }
  const vistos = new Set<string>()
  /** Como as cenas acham a imagem: a mesma pode estar em mais de uma lista. */
  const porEndereco = new Map<string, string>()
  const entra = (nome: string, img: z.infer<typeof imagem>, lista: string, lado: number) => {
    const id = `${lista === 'MAP' ? 'mapa' : 'token'}:${img.url}`
    if (!vistos.has(id)) {
      vistos.add(id)
      r.itens.push({
        id,
        nome,
        tipo: lista === 'MAP' ? 'mapa' : 'token',
        pasta: lista === 'MAP' ? PASTA_OWLBEAR : PASTAS[lista],
        ...(lista !== 'MAP' && lado !== 1 ? { lado } : {}),
        abrir: () => abrirImagem(zip, img.url, img.mime),
      })
    }
    if (!porEndereco.has(img.url)) porEndereco.set(img.url, id)
  }

  const documentos: { nome: string; doc: string }[] = []
  for (const a of Object.values(assets)) {
    const img = itemImagem.safeParse(a)
    if (img.success) {
      const { name, metadata: m } = img.data
      entra(name, m.image, listaDe(img.data), quadrados(m.image, m.grid?.dpi ?? Math.max(m.image.width, m.image.height), m.scale))
      continue
    }
    const cena = itemCena.safeParse(a)
    if (cena.success) documentos.push({ nome: cena.data.name || 'Cena do Owlbear', doc: cena.data.metadata.doc })
    else r.comDefeito.push(String((a as { name?: unknown } | null)?.name || 'Sem nome').slice(0, 80))
  }

  for (const { nome, doc } of documentos) {
    try {
      const item = zip.get(doc)
      if (!item) throw new Error('A cena não está no arquivo.')
      const d = documento.parse(JSON.parse(new TextDecoder().decode(await item.ler(LIMITE_JSON))))
      const itens = Object.values(d.items)
      const pecas = itens.flatMap((i) => {
        const p = pecaDaCena.safeParse(i)
        return p.success && (p.data.layer === 'MAP' || p.data.layer in PASTAS) ? [p.data] : []
      })
      // A cena pode usar uma imagem que já saiu da biblioteca de lá.
      for (const p of pecas) if (!porEndereco.has(p.image.url)) entra(p.name || nome, p.image, p.layer, quadrados(p.image, p.grid.dpi, { x: 1, y: 1 }))
      const comNevoa = d.fog.filled || itens.some((i) => (i as { layer?: unknown } | null)?.layer === 'FOG')
      const chave = (p: Peca) => porEndereco.get(p.image.url)!
      r.cenas.push({ nome, imagens: [...new Set(pecas.map(chave))], montar: (hashes, novoId) => montarCena(pecas, d.grid, comNevoa, (p) => hashes.get(chave(p)), novoId) })
    } catch (e) {
      console.warn('Cena do Owlbear', nome, e)
      r.comDefeito.push(nome)
    }
  }
  return r
}

/** O tipo escrito no arquivo pode estar errado, e os jogadores só aceitam os que o site conhece. */
function tipoDosBytes(b: Uint8Array, escrito: string): string {
  const texto = (de: number, ate: number) => String.fromCharCode(...b.subarray(de, ate))
  if (texto(1, 4) === 'PNG') return 'image/png'
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  if (texto(0, 4) === 'GIF8') return 'image/gif'
  if (texto(0, 4) === 'RIFF' && texto(8, 12) === 'WEBP') return 'image/webp'
  if (texto(4, 8) === 'ftyp' && texto(8, 11) !== 'avi') return 'video/mp4'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm'
  return escrito
}

async function abrirImagem(zip: Map<string, ItemZip>, url: string, mime: string): Promise<Blob> {
  const item = zip.get(url.split('?')[0]) ?? zip.get(url)
  let bytes: Uint8Array<ArrayBuffer>
  if (item) bytes = await item.ler(LIMITE_VIDEO)
  else {
    // Só o endereço das imagens do próprio Owlbear: o arquivo não pode mandar o navegador para outro lugar.
    if (!url.startsWith(SITE_IMAGENS)) throw new Error('A imagem não veio no arquivo.')
    const resposta = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => null)
    if (!resposta) throw new Error('Não veio no arquivo, e não deu para buscar no site do Owlbear. Confira a internet, apague as cenas incompletas e importe de novo.')
    if (!resposta.ok) throw new Error('Não veio no arquivo e não está mais no site do Owlbear.')
    bytes = new Uint8Array(await resposta.arrayBuffer())
  }
  return new Blob([bytes], { type: tipoDosBytes(bytes, mime) })
}

const TIPOS_GRADE: Record<string, Cena['grade']['tipo']> = { HEX_VERTICAL: 'hexagonal', HEX_HORIZONTAL: 'hexagonal', ISOMETRIC: 'isometrica', DIMETRIC: 'dimetrica' }
const EM_METROS: Record<string, number> = { ft: 0.3, feet: 0.3, "'": 0.3, m: 1, km: 1000, cm: 0.01 }

/** "5ft" = 1,5 m, como nas tabelas dos jogos; sem unidade conhecida, a medida da mesa. */
export function metrosDaEscala(escala: string): number {
  const [, n, unidade] = escala.trim().match(/^([\d.,]+)\s*([a-z']*)/i) ?? []
  const metros = Number(n?.replace(',', '.')) * EM_METROS[unidade?.toLowerCase()]
  return metros >= 0.01 && metros <= 100_000 ? Math.round(metros * 1000) / 1000 : METROS_POR_QUADRADO
}

const ORDEM = ['PROP', 'NOTE', 'MOUNT', 'CHARACTER', 'ATTACHMENT']

function montarCena(pecas: Peca[], grade: z.infer<typeof documento>['grid'], comNevoa: boolean, achar: (p: Peca) => ImagemPosta | undefined, novoId: () => string): Cena {
  const cena = cenaVazia()
  /** Leva um ponto da imagem para o lugar dele na cena de lá. */
  const naCena = (p: Peca, x: number, y: number) => {
    const [cx, cy] = [((x - p.grid.offset.x) * p.scale.x * grade.dpi) / p.grid.dpi, ((y - p.grid.offset.y) * p.scale.y * grade.dpi) / p.grid.dpi]
    const giro = (p.rotation * Math.PI) / 180
    return { x: p.position.x + cx * Math.cos(giro) - cy * Math.sin(giro), y: p.position.y + cx * Math.sin(giro) + cy * Math.cos(giro) }
  }
  const comImagem = pecas.flatMap((p) => {
    const posta = achar(p)
    return posta ? [{ p, posta }] : []
  })

  // ---------- Mapas: só quartos de volta, então um giro qualquer vai para o mais perto ----------
  const doMapa = comImagem
    .filter(({ p }) => p.layer === 'MAP')
    .sort((a, b) => a.p.zIndex - b.p.zIndex)
    .map(({ p, posta }) => {
      const giro = ((Math.round(p.rotation / 90) % 4) + 4) % 4
      const reto = { ...p, rotation: giro * 90 }
      const [a, b] = [naCena(reto, 0, 0), naCena(reto, p.image.width, p.image.height)]
      return { posta, giro, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), l: Math.abs(a.x - b.x), a: Math.abs(a.y - b.y), pixels: Math.max(p.image.width, p.image.height) }
    })
    .slice(0, LIMITE_MAPAS)
  const maior = doMapa.reduce<(typeof doMapa)[number] | null>((m, x) => (!m || Math.max(x.l, x.a) > Math.max(m.l, m.a) ? x : m), null)
  // Os pixels da cena passam a ser os do maior mapa, dentro do que a grade daqui aceita.
  const fator = limitar(maior ? Math.min(maior.pixels, LADO_NA_CENA) / Math.max(maior.l, maior.a) : 70 / grade.dpi, 10 / grade.dpi, 1000 / grade.dpi)
  const tipo = TIPOS_GRADE[grade.type] ?? 'quadrada'
  // Nos losangos, a medida de lá é a altura da casa; aqui, o lado dela vista de cima.
  const tamanho = tipo === 'isometrica' || tipo === 'dimetrica' ? (grade.dpi * fator) / losangoDe({ tipo, tamanho: 1 }).altura : grade.dpi * fator
  Object.assign(cena.grade, { tipo, tamanho: limitar(tamanho, 10, 1000), metros: metrosDaEscala(grade.scale) })

  // ---------- Tokens ----------
  const tokens = comImagem.filter(({ p }) => p.layer !== 'MAP').sort((a, b) => ORDEM.indexOf(a.p.layer) - ORDEM.indexOf(b.p.layer) || a.p.zIndex - b.p.zIndex)
  const ids = new Map(tokens.map(({ p }) => [p.id, novoId()]))
  const meios = tokens.map(({ p }) => naCena(p, p.image.width / 2, p.image.height / 2))
  // Sem mapa, o que está na cena começa perto do canto do tabuleiro.
  const canto = doMapa.length ? { x: 0, y: 0 } : { x: Math.min(...meios.map((m) => m.x)) - grade.dpi, y: Math.min(...meios.map((m) => m.y)) - grade.dpi }
  for (const [i, { p, posta }] of tokens.slice(0, LIMITE_TOKENS).entries()) {
    const token = consertar(tokenSchema, {
      id: ids.get(p.id),
      nome: (p.text?.plainText.trim() || p.name).slice(0, 60),
      imagem: posta.hash,
      cor: proximaCor(cena),
      x: (meios[i].x - canto.x) * fator,
      y: (meios[i].y - canto.y) * fator,
      tamanho: quadrados(p.image, p.grid.dpi, p.scale),
      formato: posta.transparente ? 'livre' : 'circulo',
      angulo: ((Math.round(p.rotation) % 360) + 360) % 360,
      viradoH: p.scale.x < 0,
      viradoV: p.scale.y < 0,
      jogadorMove: true,
      fixo: p.locked,
      oculto: !p.visible,
      objeto: p.layer === 'PROP' || p.layer === 'NOTE',
      presoA: (p.attachedTo !== p.id && p.attachedTo && ids.get(p.attachedTo)) || null,
    })
    if (token) cena.tokens.push(token)
  }

  // Quem acompanhava um token que ficou de fora fica solto.
  for (const t of cena.tokens) if (!cena.tokens.some((o) => o.id === t.presoA)) t.presoA = null

  // Por último: junta os mapas no canto e leva a grade e os tokens com eles.
  const mapas: MapaNaCena[] = []
  for (const m of doMapa) {
    const lado = (n: number) => Math.round(limitar(n * fator, 1, LADO_MAXIMO))
    const novo = { id: novoId(), imagem: m.posta.hash, largura: lado(m.l), altura: lado(m.a), x: m.x * fator, y: m.y * fator, giro: m.giro, video: !!m.posta.video, ...(m.posta.animada ? { animada: true } : {}) }
    if (cabem([...mapas, novo])) mapas.push(novo)
  }
  if (mapas.length) {
    guardarMapas(cena, mapas)
    delete cena.origem
  }
  // As formas da névoa de lá não vêm: a cena começa toda coberta, para nada aparecer antes da hora.
  if (comNevoa) cena.nevoa.ligada = true
  return cena
}
