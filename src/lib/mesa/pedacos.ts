// Pedaços do mapa: o mestre corta e comprime só as células que o jogador pode ver (`recorte.ts`); o
// jogador junta tudo em telas (canvas) de até 1024 px, criadas só onde há mapa.

import { z } from 'zod'
import { AMOSTRAS, LADO_PEDACO, type Pedaco } from './recorte'
import { TIPOS_IMAGEM } from './protocolo'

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

type Pincel = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function recortarCelulas(g: Pincel, p: Pedaco, folga: number, x: number, y: number) {
  g.beginPath()
  for (const r of retangulosDoPedaco(p, folga)) g.rect(r.x - x, r.y - y, r.l, r.a)
  g.clip()
}

// ---------- Mestre ----------

/** Corta o mapa. Um pedaço por vez, na ordem em que é pedido. */
export class Cortador {
  private mapa: { imagem: string; bitmap: Promise<ImageBitmap | null> } | null = null
  private prontos = new Map<string, Promise<Blob | null>>()
  private fila: Promise<unknown> = Promise.resolve()
  private tipo: 'image/webp' | 'image/jpeg' = 'image/webp'

  /** `ler` busca o arquivo do mapa; só é chamada quando ele muda. */
  usar(imagem: string, ler: () => Promise<Blob | null | undefined>): Promise<{ largura: number; altura: number } | null> {
    if (this.mapa?.imagem !== imagem) {
      this.soltar()
      this.mapa = {
        imagem,
        bitmap: ler()
          .then((b) => (b ? createImageBitmap(b) : null))
          .catch(() => null),
      }
    }
    return this.mapa!.bitmap.then((b) => b && { largura: b.width, altura: b.height })
  }

  soltar() {
    this.mapa?.bitmap.then((b) => b?.close())
    this.mapa = null
    this.prontos.clear()
  }

  cortar(p: Pedaco): Promise<Blob | null> {
    const chave = `${p.coluna},${p.linha},${p.colunas},${p.celulas}`
    let pronto = this.prontos.get(chave)
    if (!pronto) {
      const { mapa } = this
      pronto = this.fila.then(async () => {
        const bitmap = mapa === this.mapa ? await mapa?.bitmap : null
        return bitmap ? this.comprimir(bitmap, p) : null
      })
      this.fila = pronto.catch(() => {})
      this.prontos.set(chave, pronto)
      if (this.prontos.size > PRONTOS) this.prontos.delete(this.prontos.keys().next().value!)
    }
    return pronto
  }

  private async comprimir(bitmap: ImageBitmap, p: Pedaco): Promise<Blob> {
    const { x, y, l, a } = lugarDoPedaco(p)
    const [canvas, g] = telaDeCorte(l, a)
    if (this.tipo === 'image/jpeg') {
      // JPEG não tem transparência: a cor do fundo da mesa.
      g.fillStyle = '#0e1013'
      g.fillRect(0, 0, l, a)
    }
    recortarCelulas(g, p, margemDe(p.celula), x, y)
    g.drawImage(bitmap, x, y, l, a, 0, 0, l, a)
    const blob = await paraBlob(canvas, this.tipo)
    if (blob.type === this.tipo) return blob
    // Sem WebP (Safari) viria PNG, várias vezes maior.
    this.tipo = 'image/jpeg'
    return this.comprimir(bitmap, p)
  }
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

interface Leva {
  largura: number
  altura: number
  mapa: HTMLDivElement
  /** Tapa o que ainda não chegou, por cima da grade e dos desenhos. */
  tampa: HTMLCanvasElement
  blocos: Map<string, CanvasRenderingContext2D>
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
      const tampa = Object.assign(document.createElement('canvas'), { width: Math.ceil(p.largura / amostra), height: Math.ceil(p.altura / amostra) })
      const g = tampa.getContext('2d')!
      g.fillStyle = '#0e1013'
      g.fillRect(0, 0, tampa.width, tampa.height)
      const inteiro = 'position:absolute;inset:0;width:100%;height:100%'
      tampa.style.cssText = `${inteiro};width:${((tampa.width * amostra) / p.largura) * 100}%;height:${((tampa.height * amostra) / p.altura) * 100}%;image-rendering:pixelated`
      const mapa = document.createElement('div')
      mapa.style.cssText = inteiro
      leva = { largura: p.largura, altura: p.altura, mapa, tampa, blocos: new Map() }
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
        const g = this.bloco(leva, i, j)
        g.save()
        recortarCelulas(g, p, sobraDe(p.celula), i * LADO_BLOCO, j * LADO_BLOCO)
        g.drawImage(bitmap, x - i * LADO_BLOCO, y - j * LADO_BLOCO)
        g.restore()
      }
    }
    const g = leva.tampa.getContext('2d')!
    const amostra = sobraDe(p.celula) * 2
    const n = p.celula / amostra
    // Tira a tampa das células e de meia amostra em volta, como no mapa.
    for (const r of retangulosDoPedaco(p, 0)) g.clearRect(r.x / amostra - 0.5, r.y / amostra - 0.5, r.l / amostra + 1, n + 1)
  }

  private bloco(leva: Leva, i: number, j: number): CanvasRenderingContext2D {
    let g = leva.blocos.get(`${i},${j}`)
    if (!g) {
      const [x, y] = [i * LADO_BLOCO, j * LADO_BLOCO]
      const c = Object.assign(document.createElement('canvas'), { width: Math.min(LADO_BLOCO + EMENDA, leva.largura - x), height: Math.min(LADO_BLOCO + EMENDA, leva.altura - y) })
      const parte = (v: number, de: number) => `${(v / de) * 100}%`
      c.style.cssText = `position:absolute;left:${parte(x, leva.largura)};top:${parte(y, leva.altura)};width:${parte(c.width, leva.largura)};height:${parte(c.height, leva.altura)}`
      leva.mapa.append(c)
      g = c.getContext('2d')!
      leva.blocos.set(`${i},${j}`, g)
    }
    return g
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
