import type { Area, MapaNaCena } from '../lib/mesa/cena'
import { imagemDaTela } from '../lib/mesa/pedacos'
import { partesDoTraco } from '../lib/mesa/pincel'
import { contornoDoAlcance, type Vista } from '../lib/mesa/visao'

// Névoa e visão pintadas numa tela fora da página e mostradas como imagem: mover um token ou o mapa não refaz
// a conta de centenas de áreas. Imagem, e não a própria tela, porque sem placa de vídeo ela pesa a cada quadro.

/** Quanto passa da beirada do mapa: sem isso, um fio dele aparece no arredondamento do zoom. */
export const SOBRA = 4
/** Teto da tela, em pixels: o celular recusa telas maiores que isto por perto de 16 milhões. */
const PIXELS = 2048 * 2048

/** Espera pela imagem, em milissegundos, antes de mostrar a própria tela. */
const DEMORA = 150

type Pincel = CanvasRenderingContext2D

/** Uma figura por cima do mapa, que muda de vez em quando. */
export class Camada {
  private readonly tela = document.createElement('canvas')
  g!: Pincel
  private fazendo = false
  private deNovo = false
  private vez = 0
  private demora: ReturnType<typeof setTimeout> | undefined

  /** `lugar` fica todo coberto (`:empty`) enquanto a primeira imagem não sai. */
  constructor(private lugar: HTMLElement) {}

  /** Mapa ou tamanho novo: nada da figura antiga serve. */
  recomecar(largura: number, altura: number) {
    this.vez++
    this.lugar.replaceChildren()
    this.g = preparar(this.tela, largura, altura)
    this.cobrir()
  }

  /** Cobre tudo com a cor do fundo da mesa. */
  cobrir() {
    const { g } = this
    g.save()
    g.resetTransform()
    g.globalCompositeOperation = 'copy'
    g.fillStyle = getComputedStyle(this.lugar).color
    g.fillRect(0, 0, this.tela.width, this.tela.height)
    g.restore()
  }

  /**
   * Troca a imagem da página pela figura de agora. Com o aparelho ocupado, o navegador leva segundos para
   * fazer a imagem: se ela demora, a própria tela aparece até lá, para ninguém ver de onde o token já saiu.
   */
  async mostrar() {
    this.deNovo = true
    this.demora ??= setTimeout(() => {
      this.demora = undefined
      this.lugar.replaceChildren(this.tela)
    }, DEMORA)
    if (this.fazendo) return
    this.fazendo = true
    while (this.deNovo) {
      this.deNovo = false
      const { vez } = this
      const figura = await imagemDaTela(this.tela).catch(() => this.tela)
      if (vez !== this.vez) continue
      if (!this.deNovo) {
        clearTimeout(this.demora)
        this.demora = undefined
      } else if (this.lugar.contains(this.tela)) continue
      this.lugar.replaceChildren(figura)
    }
    this.fazendo = false
  }
}

/** Deixa a tela do tamanho do mapa (mais fina nos pequenos) e apagada; dali em diante valem os pixels do mapa. */
function preparar(tela: HTMLCanvasElement, largura: number, altura: number): Pincel {
  const [l, a] = [largura + SOBRA * 2, altura + SOBRA * 2]
  const f = Math.min(2, Math.sqrt(PIXELS / (l * a)))
  tela.width = Math.max(1, Math.round(l * f))
  tela.height = Math.max(1, Math.round(a * f))
  const g = tela.getContext('2d')!
  g.setTransform(tela.width / l, 0, 0, tela.height / a, (SOBRA * tela.width) / l, (SOBRA * tela.height) / a)
  g.lineCap = g.lineJoin = 'round'
  return g
}

export function pintarArea(g: Pincel, a: Area) {
  g.globalCompositeOperation = a.modo === 'revelar' ? 'destination-out' : 'source-over'
  g.fillStyle = g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg')
  if (!('pontos' in a)) return g.fillRect(a.x, a.y, a.l, a.a)
  const { pontos: p, largura } = a
  const partes = partesDoTraco(a)
  g.beginPath()
  if (partes) {
    for (const parte of partes) {
      g.moveTo(parte[0], parte[1])
      for (let i = 2; i < parte.length; i += 2) g.lineTo(parte[i], parte[i + 1])
      g.closePath()
    }
    return g.fill()
  }
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
  if (!largura) return g.fill()
  g.lineWidth = largura
  g.stroke()
  // Um clique só é um traço sem comprimento, que nem todo navegador pinta.
  g.beginPath()
  g.arc(p[0], p[1], largura / 2, 0, 7)
  g.fill()
}

/** Pinta a parte do mapa que se enxerga: a área dela e, se depende de uma luz, só onde a luz alcança. */
export function pintarVista(g: Pincel, v: Vista) {
  const area = (w: Vista) => {
    g.beginPath()
    for (const p of w.area) g.lineTo(p.x, p.y)
  }
  g.save()
  for (const w of v.luz ? [v, v.luz] : [v]) {
    if (w.raio === null) continue
    g.clip(new Path2D(contornoDoAlcance(w, w.raio)))
  }
  if (v.luz) {
    area(v.luz)
    g.clip()
  }
  area(v)
  g.fill()
  g.restore()
}

const mesmaVista = (a: Vista, b: Vista): boolean =>
  a.d === b.d && a.raio === b.raio && a.de.x === b.de.x && a.de.y === b.de.y && a.cone?.rumo === b.cone?.rumo && a.cone?.abertura === b.cone?.abertura && a.cone?.perto === b.cone?.perto && (a.luz && b.luz ? mesmaVista(a.luz, b.luz) : a.luz === b.luz)
export const mesmasVistas = (a: Vista[] | undefined, b: Vista[]) => a?.length === b.length && b.every((v, i) => mesmaVista(a[i], v))

/** Lugares já vistos neste mapa, enquanto a mesa está aberta. */
export class Lembranca {
  readonly tela = document.createElement('canvas')
  private g: Pincel | null = null
  private mapa = ''
  private mapas: MapaNaCena[] = []

  /** Outro mapa (ou outro tamanho) começa do zero; quando a cena ganha, perde ou muda mapas de lugar, o que já foi visto acompanha cada um. */
  usar(mapa: string, largura: number, altura: number, mapas: MapaNaCena[]) {
    if (mapa === this.mapa) return
    const ficaram = Math.max(mapas.length, this.mapas.length) > 1 ? mapas.map((m) => ({ m, velho: this.mapas.find((o) => o.id === m.id && o.imagem === m.imagem) })) : []
    const copia = ficaram.some((f) => f.velho) && this.g ? { tela: Object.assign(document.createElement('canvas'), { width: this.tela.width, height: this.tela.height }), matriz: this.g.getTransform() } : null
    copia?.tela.getContext('2d')!.drawImage(this.tela, 0, 0)
    this.mapa = mapa
    this.mapas = mapas
    const g = (this.g = preparar(this.tela, largura, altura))
    if (!copia) return
    for (const { m, velho } of ficaram) {
      // O que se via do mapa de baixo não conta para o que ficou por cima dele.
      g.clearRect(m.x, m.y, m.largura, m.altura)
      if (!velho) continue
      const [l, a] = (m.giro - velho.giro) % 2 ? [m.altura, m.largura] : [m.largura, m.altura]
      const { a: ex, d: ey, e, f } = copia.matriz
      g.save()
      g.translate(m.x + m.largura / 2, m.y + m.altura / 2)
      g.rotate(((m.giro - velho.giro) * Math.PI) / 2)
      g.drawImage(copia.tela, velho.x * ex + e, velho.y * ey + f, velho.largura * ex, velho.altura * ey, -l / 2, -a / 2, l, a)
      g.restore()
    }
  }

  guardar(vistas: Vista[]) {
    for (const v of vistas) pintarVista(this.g!, v)
  }
}
