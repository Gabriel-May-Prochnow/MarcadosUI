// O lugar onde os dados 3D aparecem: uma tela transparente por cima da página, que não segura cliques.
// Este arquivo (com tudo que ele usa) só é baixado por quem liga os dados 3D.

import { duracaoDe, FRASES, type Animacao, type Lance } from './criticos'
import { coresDaPele, prepararCritico } from './criticosDesenho'
import { Desenhista, type DadoNaTela } from './desenho'
import { jogar, QUADROS, type Jogada, type Obstaculo } from './fisica'
import { abrirFiguras, mostrarPrevia, PREVIA } from './figuras'
import type { Pele } from './peles'
import { deFrente, olhar, type ModoDaImagem } from './recorte'
import type { Batida } from './som'
import { giro, multiplicar, NUMERACOES, solido, type Numeracao, type Peca } from './solidos'

/** Milissegundos com o resultado à vista e para sumir. */
const PARADO = 1700
const SUMIR = 350
const REALCE = 250
/** Jogadas ao mesmo tempo; as que passarem disso mostram só o resultado. */
const MAX_JOGADAS = 5

export interface DoLance {
  lance: Lance
  animacao: Animacao
}

interface NoAr {
  pecas: Peca[]
  pele: Pele
  jogada: Jogada
  inicio: number
  /** Quando começa a sumir. */
  some: number
  /** Animação do d20, que começa quando os dados param. */
  critico: (DoLance & { pintar?: (t: number) => void }) | null
}

/** A letra dos números precisa ter chegado antes de desenhá-los; sem ela em pouco tempo, vai a do aparelho. */
const letra = Promise.race([document.fonts.load('800 80px "Archivo Variable"', '0123456789').catch(() => {}), new Promise((ok) => setTimeout(ok, 800))])

let desenhista: Desenhista | null = null
let noAr: NoAr[] = []
let quadro = 0
let nitidez = 2

/** Tela das animações do 20 e do 1, logo abaixo da dos dados. */
let festa: CanvasRenderingContext2D | null = null

function preparar(): Desenhista {
  if (desenhista && !desenhista.perdido) return desenhista
  desenhista?.tela.remove()
  return (desenhista = new Desenhista(novaTela()))
}

function novaTela(): HTMLCanvasElement {
  const tela = document.createElement('canvas')
  tela.className = 'dados-3d'
  tela.setAttribute('aria-hidden', 'true')
  tela.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;pointer-events:none;z-index:45;'
  // Por cima até de uma janela aberta.
  if ('popover' in tela) tela.popover = 'manual'
  document.body.append(tela)
  return tela
}

function mostrarTela(tela: HTMLCanvasElement, sim: boolean) {
  tela.style.display = sim ? 'block' : 'none'
  if (!tela.popover) return
  if (tela.matches(':popover-open')) tela.hidePopover()
  if (sim) tela.showPopover()
}

/** Medidas da tela em raios de dado: ele fica grande no celular sem tomar o computador inteiro. */
function medidas(quantos: number) {
  const [l, a] = [innerWidth, innerHeight]
  const raio = Math.max(26, Math.min(46, Math.min(l, a) * 0.078)) * Math.min(1, Math.sqrt(14 / quantos))
  return { raio, x: l / 2 / raio, y: a / 2 / raio }
}
let camera = { raio: 40, x: 10, y: 10, longe: 20 }

const proximo = (j: NoAr, agora: number) => Math.max(0, Math.min(j.jogada.duracao * QUADROS, ((agora - j.inicio) / 1000) * QUADROS))

function pintar(agora: number) {
  noAr = noAr.filter((j) => agora < j.some + SUMIR)
  const d = desenhista
  if (!d || !noAr.length) {
    quadro = 0
    if (d) mostrarTela(d.tela, false)
    if (festa) mostrarTela(festa.canvas, false)
    return
  }
  const [l, a] = [innerWidth, innerHeight].map((n) => Math.round(n * Math.min(devicePixelRatio || 1, nitidez)))
  if (d.tela.width !== l || d.tela.height !== a) [d.tela.width, d.tela.height] = [l, a]
  // Virar o aparelho no meio da jogada muda o que cabe, sem esticar os dados.
  camera = { ...camera, x: innerWidth / 2 / camera.raio, y: innerHeight / 2 / camera.raio }
  const dados = noAr.flatMap((j): DadoNaTela[] => {
    const onde = proximo(j, agora)
    const i = Math.floor(onde)
    const parou = Math.max(0, Math.min(1, (agora - j.inicio - j.jogada.duracao * 1000) / REALCE))
    const varios = j.pecas.some((p) => !p.mantido)
    return j.pecas.map((p, n) => {
      const q = j.jogada.quadros[n]
      const [de, ate] = [q[i], q[Math.min(i + 1, q.length - 1)]]
      const lugar = de.lugar.map((v, e) => v + (ate.lugar[e] - v) * (onde - i)) as typeof de.lugar
      return { numeracao: p.numeracao, lugar, giro: de.giro, pele: j.pele, alfa: Math.min(1, 1 - (agora - j.some) / SUMIR), apagado: p.mantido ? 0 : parou, brilho: varios && p.mantido ? parou : 0, so: p.numeracao === 'd4' ? { face: p.face, quanto: parou } : undefined }
    })
  })
  d.desenhar(dados, camera)
  pintarCriticos(agora)
  quadro = requestAnimationFrame(pintar)
}

function pintarCriticos(agora: number) {
  if (!festa || !noAr.some((j) => j.critico)) return
  const n = Math.min(devicePixelRatio || 1, 1.5, nitidez)
  const [l, a] = [Math.round(innerWidth * n), Math.round(innerHeight * n)]
  if (festa.canvas.width !== l || festa.canvas.height !== a) [festa.canvas.width, festa.canvas.height] = [l, a]
  festa.setTransform(1, 0, 0, 1, 0, 0)
  festa.clearRect(0, 0, l, a)
  festa.setTransform(n, 0, 0, n, 0, 0)
  for (const { critico, pecas, pele, jogada, inicio } of noAr) {
    const t = (agora - inicio) / 1000 - jogada.duracao
    if (!critico || t < 0 || t >= duracaoDe(critico.animacao)) continue
    if (!critico.pintar) {
      const { lugar } = jogada.quadros[pecas.findIndex((p) => p.mantido && p.numeracao === 'd20')].at(-1)!
      // Acima de todos os dados ou, sem lugar ali, abaixo.
      const alturas = jogada.quadros.map((q) => innerHeight / 2 - q.at(-1)!.lugar[1] * camera.raio)
      const acima = Math.min(...alturas) - camera.raio * 2.3
      const fraseY = acima > innerHeight * 0.1 ? acima : Math.min(innerHeight * 0.92, Math.max(...alturas) + camera.raio * 2.3)
      critico.pintar = prepararCritico(critico.animacao, critico.lance === 'falha', { g: festa, frase: FRASES[critico.lance], fraseY, l: innerWidth, a: innerHeight, x: innerWidth / 2 + lugar[0] * camera.raio, y: innerHeight / 2 - lugar[1] * camera.raio, r: camera.raio, ...coresDaPele(pele) })
    }
    critico.pintar(t)
  }
}

/** Num aparelho lento, os dados ficam menos nítidos em vez de travar a página. */
function medirRitmo() {
  let antes = performance.now()
  let [lentos, vistos] = [0, 0]
  const ver = (agora: number) => {
    if (agora - antes > 34) lentos++
    antes = agora
    if (++vistos < 20 && noAr.length) requestAnimationFrame(ver)
    else if (lentos > vistos / 2 && nitidez > 0.6) nitidez = nitidez > 1 ? 1 : 0.6
  }
  requestAnimationFrame(ver)
}

/** Joga as peças; termina quando elas param. `arquivo` acha as imagens próprias, `doLance` é a animação do d20, e `ouvir` recebe as batidas e em quantos segundos tudo para, na hora em que os dados aparecem. */
export async function jogarPecas(pecas: Peca[], pele: Pele, arquivo: (id: string) => ArrayBuffer | undefined, doLance: DoLance | null, ouvir?: (batidas: Batida[], ate: number) => void): Promise<void> {
  await Promise.all([letra, abrirFiguras(pele, arquivo)])
  const agora = performance.now()
  // O que já parou sai para dar lugar; o que ainda rola fica, e os novos desviam dele.
  for (const j of noAr) if (agora > j.inicio + j.jogada.duracao * 1000) j.some = Math.min(j.some, agora)
  const rolando = noAr.filter((j) => j.some > agora)
  if (rolando.length >= MAX_JOGADAS) return
  const { tela } = preparar()
  if (!rolando.length) {
    const m = medidas(pecas.length)
    camera = { ...m, longe: Math.max(16, Math.max(m.x, m.y) * 1.7) }
    // O que está sumindo foi feito para outra medida de tela.
    noAr = []
  }
  const mesa = { x: Math.max(1.5, Math.min(camera.x - 1.6, 7.5)), y: Math.max(1.5, Math.min(camera.y - 1.6, 5)), telaX: camera.x, telaY: camera.y }
  const ocupados = rolando.flatMap((j) =>
    j.jogada.quadros.map((q, n): Obstaculo => ({ lugar: q[q.length - 1].lugar, raio: solido(NUMERACOES[j.pecas[n].numeracao].forma).raio })),
  )
  const jogada = jogar(pecas, mesa, ocupados)
  const inicio = performance.now()
  const critico = doLance && { ...doLance }
  noAr.push({ pecas, pele, jogada, inicio, some: inicio + jogada.duracao * 1000 + (critico ? Math.max(PARADO, duracaoDe(critico.animacao) * 1000 - SUMIR) : PARADO), critico })
  if (critico) {
    festa ??= novaTela().getContext('2d')
    if (festa) festa.canvas.dataset.critico = 'sim'
    // Mostrada antes da dos dados, fica embaixo dela.
    if (festa) mostrarTela(festa.canvas, true)
  }
  mostrarTela(tela, true)
  ouvir?.(jogada.batidas, jogada.duracao)
  if (!quadro) {
    quadro = requestAnimationFrame(pintar)
    medirRitmo()
  }
  // Pelo relógio, e não pelos quadros: com a página escondida os quadros param, e o resultado não pode esperar.
  await new Promise((ok) => setTimeout(ok, jogada.duracao * 1000 + REALCE / 2))
}

// ---------- Retratos para a janela de escolha ----------

/** Desenha aparências em telas comuns, com uma só placa de vídeo para todas. */
export class Retratista {
  private d = new Desenhista(document.createElement('canvas'))

  static async abrir() {
    await letra
    return new Retratista()
  }

  abrirFiguras = abrirFiguras

  /** A aparência com a imagem que está sendo recortada. */
  comPrevia(pele: Pele, fonte: HTMLCanvasElement, modo: ModoDaImagem): Pele {
    mostrarPrevia(fonte)
    return { ...pele, imagem: { id: PREVIA, modo } }
  }

  /** `tempo` em segundos balança o dado; 0 = parado. `numero`: o que fica de frente, no d20; nos outros dados, o maior. */
  retratar(destino: HTMLCanvasElement, pele: Pele, tempo = 0, numero = 20, numeracao: Numeracao = 'd20') {
    const g = destino.getContext('2d')
    if (!g) return
    const lado = Math.round(destino.clientWidth * Math.min(devicePixelRatio || 1, 2)) || 120
    if (destino.width !== lado) destino.width = destino.height = lado
    if (this.d.tela.width !== lado) this.d.tela.width = this.d.tela.height = lado
    const balanco = multiplicar(giro([1, 0, 0], -0.22 + 0.3 * Math.sin(tempo * 0.9)), giro([0, 1, 0], 0.2 + 0.55 * Math.sin(tempo * 0.6)))
    // No d4 com a imagem inteira, quem fica de frente é a ponta, como numa jogada.
    const base = numeracao === 'd20' ? deFrente(solido('d20').faces[numero - 1]) : numeracao === 'd4' && pele.imagem?.modo !== 'inteiro' ? deFrente(solido('d4').faces[3]) : olhar(numeracao)
    this.d.desenhar([{ numeracao, lugar: [0, 0.04, 0], giro: multiplicar(balanco, base), pele, alfa: 1, apagado: 0, brilho: 0 }], { x: 1.3, y: 1.3, longe: 7 })
    g.clearRect(0, 0, lado, lado)
    g.drawImage(this.d.tela, 0, 0)
  }

  fechar() {
    this.d.fechar()
  }
}
