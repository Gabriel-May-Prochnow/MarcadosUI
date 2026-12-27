// Pedaços do mapa: o mestre corta e comprime só as células que o jogador pode ver (`recorte.ts`); o
// jogador junta tudo em telas (canvas) de até 1024 px, criadas só onde há mapa.

import { z } from 'zod'
import { AMOSTRAS, LADO_PEDACO, type Pedaco } from './recorte'
import { TIPOS_IMAGEM } from './protocolo'
import { vaiInteiro, type MapaNaCena } from './cena'
import { animadoEmbaixo } from './mapas'

const LADO_BLOCO = 1024
/** Os blocos se sobrepõem um pouco, para não aparecer um risco entre eles com zoom. */
const EMENDA = 2
const QUALIDADE = 0.9
const LADO_IMAGEM = 16_384
/** Pedaços prontos guardados para outros jogadores que vejam o mesmo. */
const PRONTOS = 200

/** Quanto cada célula é pintada além da borda dela; cobre a distância até a primeira amostra. */
export const sobraDe = (celula: number) => Math.ceil(celula / AMOSTRAS / 2)
/** Margem com mapa de verdade em volta das células: o defeito da compressão fica fora do que se pinta. */
const margemDe = (celula: number) => sobraDe(celula) + 4

const inteiro = z.number().int().min(0).max(LADO_IMAGEM)
export const cabecalhoPedaco = z
  .object({
    /** Leva a que pertence: a do último mapa recebido, ou de um que ainda vai chegar. */
    serie: z.number().int().min(1),
    tipo: z.enum(TIPOS_IMAGEM),
    tamanho: z.number().int().min(1).max(8 * 1024 * 1024),
    pedaco: z.object({
      largura: inteiro.min(1),
      altura: inteiro.min(1),
      celula: inteiro.min(1).max(1024),
      coluna: inteiro,
      linha: inteiro,
      colunas: z.number().int().min(1).max(LADO_PEDACO),
      linhas: z.number().int().min(1).max(LADO_PEDACO),
      celulas: z.string().regex(/^[01]+$/).max(LADO_PEDACO * LADO_PEDACO),
    }),
  })
  .refine(({ pedaco: p }) => p.celulas.length === p.colunas * p.linhas && (p.coluna + p.colunas - 1) * p.celula < p.largura && (p.linha + p.linhas - 1) * p.celula < p.altura)
export type CabecalhoPedaco = z.infer<typeof cabecalhoPedaco>

/** Lugar da imagem do pedaço dentro do mapa, com a margem. */
export function lugarDoPedaco(p: Pedaco): { x: number; y: number; l: number; a: number } {
  const m = margemDe(p.celula)
  const [x, y] = [Math.max(0, p.coluna * p.celula - m), Math.max(0, p.linha * p.celula - m)]
  return { x, y, l: Math.min(p.largura, (p.coluna + p.colunas) * p.celula + m) - x, a: Math.min(p.altura, (p.linha + p.linhas) * p.celula + m) - y }
}

/** Retângulos das células que valem, `folga` pixels maiores para cada lado; as vizinhas vão juntas. */
export function retangulosDoPedaco(p: Pedaco, folga: number): { x: number; y: number; l: number; a: number }[] {
  const r = []
  for (let j = 0; j < p.linhas; j++) {
    for (let i = 0; i < p.colunas; i++) {
      if (p.celulas[j * p.colunas + i] !== '1') continue
      const inicio = i
      while (i + 1 < p.colunas && p.celulas[j * p.colunas + i + 1] === '1') i++
      r.push({ x: (p.coluna + inicio) * p.celula - folga, y: (p.linha + j) * p.celula - folga, l: (i + 1 - inicio) * p.celula + folga * 2, a: p.celula + folga * 2 })
    }
  }
  return r
}

type Tamanho = { largura: number; altura: number }
type Pincel = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function recortarCelulas(g: Pincel, p: Pedaco, folga: number, x: number, y: number) {
  g.beginPath()
  for (const r of retangulosDoPedaco(p, folga)) g.rect(r.x - x, r.y - y, r.l, r.a)
  g.clip()
}

// ---------- Mestre ----------

/** Corta o mapa. Um pedaço por vez, na ordem em que é pedido. */
export class Cortador {
  private mapa: { chave: string; mapas: MapaNaCena[]; conjunto: Tamanho } | null = null
  /** Os arquivos já abertos, pelo hash. */
  private bitmaps = new Map<string, Promise<ImageBitmap | null>>()
  private prontos = new Map<string, Promise<Blob | null>>()
  private fila: Promise<unknown> = Promise.resolve()
  private tipo: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp'

  /** Mapas da cena e o tamanho do conjunto, em pixels dela. `ler` busca um arquivo; só é chamada para os que ainda não estão abertos. */
  usar(mapas: MapaNaCena[], { largura, altura }: Tamanho, ler: (hash: string) => Promise<Blob | null | undefined>) {
    const chave = JSON.stringify([largura, altura, mapas])
    if (this.mapa?.chave === chave) return
    this.mapa = { chave, mapas, conjunto: { largura, altura } }
    this.tipo = 'image/webp'
    this.prontos.clear()
    const usados = new Set(mapas.filter((m) => !vaiInteiro(m)).map((m) => m.imagem))
    for (const hash of this.bitmaps.keys()) if (!usados.has(hash)) this.fechar(hash)
    for (const hash of usados) {
      if (this.bitmaps.has(hash)) continue
      const abrir = async () => {
        const b = await ler(hash)
        return b ? createImageBitmap(b) : null
      }
      this.bitmaps.set(hash, abrir().catch(() => null))
    }
  }

  private fechar(hash: string) {
    this.bitmaps.get(hash)?.then((b) => b?.close())
    this.bitmaps.delete(hash)
  }

  soltar() {
    for (const hash of [...this.bitmaps.keys()]) this.fechar(hash)
    this.mapa = null
    this.prontos.clear()
  }

  cortar(p: Pedaco): Promise<Blob | null> {
    const chave = `${p.coluna},${p.linha},${p.colunas},${p.celulas}`
    let pronto = this.prontos.get(chave)
    if (!pronto) {
      const { mapa } = this
      pronto = this.fila.then(async () => {
        if (!mapa || mapa !== this.mapa) return null
        const partes = await Promise.all(mapa.mapas.map(async (m) => ({ m, bitmap: (await this.bitmaps.get(m.imagem)) ?? null })))
        return partes.some((x) => x.bitmap) ? this.comprimir(partes, mapa.conjunto, p) : null
      })
      this.fila = pronto.catch(() => {})
      this.prontos.set(chave, pronto)
      if (this.prontos.size > PRONTOS) this.prontos.delete(this.prontos.keys().next().value!)
    }
    return pronto
  }

  private async comprimir(partes: { m: MapaNaCena; bitmap: ImageBitmap | null }[], conjunto: Tamanho, p: Pedaco): Promise<Blob> {
    const { x, y, l, a } = lugarDoPedaco(p)
    const [canvas, g] = telaDeCorte(l, a)
    if (this.tipo === 'image/jpeg') {
      // JPEG não tem transparência: a cor do fundo da mesa.
      g.fillStyle = '#0e1013'
      g.fillRect(0, 0, l, a)
    }
    recortarCelulas(g, p, margemDe(p.celula), x, y)
    const mapas = partes.map(({ m }) => m)
    const furo = (m: MapaNaCena) => animadoEmbaixo(mapas, m)
    for (const { m, bitmap } of partes) if (!vaiInteiro(m) || furo(m)) pintarMapa(g, m, bitmap, p.largura / conjunto.largura, p.altura / conjunto.altura, x, y)
    const blob = await paraBlob(canvas, this.tipo)
    if (blob.type === this.tipo) return blob
    // Sem WebP (Safari) viria PNG, várias vezes maior; só serve ele quando um mapa animado aparece pelos furos.
    this.tipo = mapas.some(furo) ? 'image/png' : 'image/jpeg'
    return this.comprimir(partes, conjunto, p)
  }
}

/** Pinta um mapa no lugar dele; `fx` e `fy` = pixels da imagem do conjunto por pixel da cena. Onde há um animado fica um furo: ele aparece por baixo. */
function pintarMapa(g: Pincel, m: MapaNaCena, bitmap: ImageBitmap | null, fx: number, fy: number, x: number, y: number) {
  const [ml, ma] = [m.largura * fx, m.altura * fy]
  if (vaiInteiro(m)) return g.clearRect(m.x * fx - x, m.y * fy - y, ml, ma)
  if (!bitmap) return
  const [l, a] = m.giro % 2 ? [ma, ml] : [ml, ma]
  g.save()
  g.imageSmoothingQuality = 'high'
  g.translate(m.x * fx + ml / 2 - x, m.y * fy + ma / 2 - y)
  g.rotate((m.giro * Math.PI) / 2)
  g.drawImage(bitmap, -l / 2, -a / 2, l, a)
  g.restore()
}

function telaDeCorte(l: number, a: number): [OffscreenCanvas | HTMLCanvasElement, Pincel] {
  // `willReadFrequently`: o corte fica na memória comum e comprimir não espera a placa de vídeo.
  const opcoes = { willReadFrequently: true }
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(l, a)
    const g = c.getContext('2d', opcoes) as OffscreenCanvasRenderingContext2D | null
    if (g) return [c, g]
  }
  const c = Object.assign(document.createElement('canvas'), { width: l, height: a })
  return [c, c.getContext('2d', opcoes) as CanvasRenderingContext2D]
}

async function paraBlob(c: OffscreenCanvas | HTMLCanvasElement, type: string): Promise<Blob> {
  if ('convertToBlob' in c) return c.convertToBlob({ type, quality: QUALIDADE })
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, type, QUALIDADE))
  if (!blob) throw new Error('Não foi possível cortar o mapa.')
  return blob
}

// ---------- Jogador ----------

/** A tela como imagem já lida: entra no lugar da outra sem piscar. */
export async function imagemDaTela(tela: HTMLCanvasElement): Promise<HTMLImageElement> {
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok))
  if (!blob) throw new Error('Tela sem imagem')
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  await img.decode().finally(() => URL.revokeObjectURL(url))
  return img
}

/** Sem pedaço novo por este tempo, a tela vira imagem. */
const SOSSEGO = 600

/** Sem placa de vídeo, uma tela pesa a cada quadro e uma imagem não: fica a imagem enquanto nada muda. */
class Quadro {
  private espera: ReturnType<typeof setTimeout> | undefined
  private img: HTMLImageElement | null = null
  private vez = 0

  constructor(readonly tela: HTMLCanvasElement) {}

  /** Vai pintar: a tela volta para a página. */
  pintar(): CanvasRenderingContext2D {
    this.vez++
    this.img?.replaceWith(this.tela)
    this.img = null
    clearTimeout(this.espera)
    this.espera = setTimeout(() => this.descansar(), SOSSEGO)
    return this.tela.getContext('2d')!
  }

  private async descansar() {
    const { vez } = this
    const img = await imagemDaTela(this.tela).catch(() => null)
    if (!img || vez !== this.vez) return
    img.style.cssText = this.tela.style.cssText
    this.tela.replaceWith(img)
    this.img = img
  }
}

interface Leva {
  largura: number
  altura: number
  mapa: HTMLDivElement
  /** Tapa o que ainda não chegou, por cima da grade e dos desenhos. */
  tampa: HTMLDivElement
  furos: Quadro
  blocos: Map<string, Quadro>
}

/** Mapa que vai se formando com os pedaços recebidos. Cada leva é um mapa; só a da cena aparece. */
export class MapaEmPedacos {
  private levas = new Map<number, Leva>()
  private serie = 0
  private fila: Promise<unknown> = Promise.resolve()
  private lugar: { mapa: HTMLElement; tampa: HTMLElement } | null = null

  /** Chegou uma cena: `serie` é a leva do mapa dela, 0 = mapa inteiro. */
  usar(serie: number) {
    for (const s of this.levas.keys()) if (s < serie || (!serie && s <= this.serie)) this.levas.delete(s)
    if (serie) this.serie = serie
    this.atual = serie
    this.mostrar()
  }
  private atual = 0

  limpar() {
    this.levas.clear()
    this.serie = this.atual = 0
    this.mostrar()
  }

  receber(c: CabecalhoPedaco, blob: Blob) {
    this.fila = this.fila
      .then(async () => {
        if (c.serie < this.serie) return
        const bitmap = await createImageBitmap(blob)
        if (c.serie >= this.serie) this.pintar(this.leva(c), c.pedaco, bitmap)
        bitmap.close()
      })
      .catch((e) => console.error('Pedaço do mapa ilegível', e))
  }

  /** Põe o mapa na página. Devolve como tirar. */
  ligar(mapa: HTMLElement, tampa: HTMLElement): () => void {
    this.lugar = { mapa, tampa }
    this.mostrar()
    return () => (this.lugar = null)
  }

  private mostrar() {
    const leva = this.levas.get(this.atual)
    this.lugar?.mapa.replaceChildren(...(leva ? [leva.mapa] : []))
    this.lugar?.tampa.replaceChildren(...(leva ? [leva.tampa] : []))
  }

  private leva({ serie, pedaco: p }: CabecalhoPedaco): Leva {
    let leva = this.levas.get(serie)
    if (!leva) {
      const amostra = sobraDe(p.celula) * 2
      const tela = Object.assign(document.createElement('canvas'), { width: Math.ceil(p.largura / amostra), height: Math.ceil(p.altura / amostra) })
      const g = tela.getContext('2d')!
      g.fillStyle = '#0e1013'
      g.fillRect(0, 0, tela.width, tela.height)
      const inteiro = 'position:absolute;inset:0;width:100%;height:100%'
      tela.style.cssText = `${inteiro};max-width:none;width:${((tela.width * amostra) / p.largura) * 100}%;height:${((tela.height * amostra) / p.altura) * 100}%;image-rendering:pixelated`
      const [mapa, tampa] = [document.createElement('div'), document.createElement('div')]
      mapa.style.cssText = tampa.style.cssText = inteiro
      tampa.append(tela)
      leva = { largura: p.largura, altura: p.altura, mapa, tampa, furos: new Quadro(tela), blocos: new Map() }
      this.levas.set(serie, leva)
      if (serie === this.atual) this.mostrar()
    }
    return leva
  }

  private pintar(leva: Leva, p: Pedaco, bitmap: ImageBitmap) {
    if (p.largura !== leva.largura || p.altura !== leva.altura) return
    const { x, y, l, a } = lugarDoPedaco(p)
    if (bitmap.width !== l || bitmap.height !== a) return
    for (let j = Math.max(0, Math.floor((y - EMENDA) / LADO_BLOCO)); j * LADO_BLOCO < y + a; j++) {
      for (let i = Math.max(0, Math.floor((x - EMENDA) / LADO_BLOCO)); i * LADO_BLOCO < x + l; i++) {
        const g = this.bloco(leva, i, j).pintar()
        g.save()
        recortarCelulas(g, p, sobraDe(p.celula), i * LADO_BLOCO, j * LADO_BLOCO)
        g.drawImage(bitmap, x - i * LADO_BLOCO, y - j * LADO_BLOCO)
        g.restore()
      }
    }
    const g = leva.furos.pintar()
    const amostra = sobraDe(p.celula) * 2
    const n = p.celula / amostra
    // Tira a tampa das células e de meia amostra em volta, como no mapa.
    for (const r of retangulosDoPedaco(p, 0)) g.clearRect(r.x / amostra - 0.5, r.y / amostra - 0.5, r.l / amostra + 1, n + 1)
  }

  private bloco(leva: Leva, i: number, j: number): Quadro {
    let quadro = leva.blocos.get(`${i},${j}`)
    if (!quadro) {
      const [x, y] = [i * LADO_BLOCO, j * LADO_BLOCO]
      const c = Object.assign(document.createElement('canvas'), { width: Math.min(LADO_BLOCO + EMENDA, leva.largura - x), height: Math.min(LADO_BLOCO + EMENDA, leva.altura - y) })
      const parte = (v: number, de: number) => `${(v / de) * 100}%`
      c.style.cssText = `position:absolute;max-width:none;left:${parte(x, leva.largura)};top:${parte(y, leva.altura)};width:${parte(c.width, leva.largura)};height:${parte(c.height, leva.altura)}`
      leva.mapa.append(c)
      quadro = new Quadro(c)
      leva.blocos.set(`${i},${j}`, quadro)
    }
    return quadro
  }
}

/** Separa os pedaços do mapa das outras imagens, que seguem para `outras`. */
export class ReceptorPedacos {
  private atual: CabecalhoPedaco | null = null
  private bytes: ArrayBuffer[] = []
  private falta = 0

  constructor(
    private aoCompletar: (c: CabecalhoPedaco, blob: Blob) => void,
    private outras: { receber(dado: unknown): void },
  ) {}

  receber(dado: unknown) {
    if (typeof dado === 'string') {
      this.atual = lerCabecalho(dado)
      this.bytes = []
      this.falta = this.atual?.tamanho ?? 0
    }
    if (!this.atual) return this.outras.receber(dado)
    if (!(dado instanceof ArrayBuffer)) return
    this.bytes.push(dado)
    this.falta -= dado.byteLength
    if (this.falta > 0) return
    if (!this.falta) this.aoCompletar(this.atual, new Blob(this.bytes, { type: this.atual.tipo }))
    this.atual = null
    this.bytes = []
  }
}

function lerCabecalho(texto: string): CabecalhoPedaco | null {
  try {
    return cabecalhoPedaco.safeParse(JSON.parse(texto)).data ?? null
  } catch {
    return null
  }
}
