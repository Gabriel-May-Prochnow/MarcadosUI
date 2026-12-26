// O lugar onde os dados 3D aparecem: uma tela transparente por cima da página, que não segura cliques.
// Este arquivo (com tudo que ele usa) só é baixado por quem liga os dados 3D.

import { Desenhista, type DadoNaTela } from './desenho'
import { jogar, QUADROS, type Jogada, type Obstaculo } from './fisica'
import type { Pele } from './peles'
import type { Batida } from './som'
import { giro, multiplicar, NUMERACOES, solido, trocarFace, type Matriz, type Peca } from './solidos'

/** Milissegundos com o resultado à vista e para sumir. */
const PARADO = 1700
const SUMIR = 350
const REALCE = 250
/** Jogadas ao mesmo tempo; as que passarem disso mostram só o resultado. */
const MAX_JOGADAS = 5

interface NoAr {
  pecas: Peca[]
  pele: Pele
  jogada: Jogada
  inicio: number
  /** Quando começa a sumir. */
  some: number
}

/** A letra dos números precisa ter chegado antes de desenhá-los; sem ela em pouco tempo, vai a do aparelho. */
const letra = Promise.race([document.fonts.load('800 80px "Archivo Variable"', '0123456789').catch(() => {}), new Promise((ok) => setTimeout(ok, 800))])

let desenhista: Desenhista | null = null
let noAr: NoAr[] = []
let quadro = 0
let nitidez = 2

function preparar(): Desenhista {
  if (desenhista && !desenhista.perdido) return desenhista
  desenhista?.tela.remove()
  const tela = document.createElement('canvas')
  tela.className = 'dados-3d'
  tela.setAttribute('aria-hidden', 'true')
  tela.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;pointer-events:none;z-index:45;'
  // Por cima até de uma janela aberta.
  if ('popover' in tela) tela.popover = 'manual'
  document.body.append(tela)
  return (desenhista = new Desenhista(tela))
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
  quadro = requestAnimationFrame(pintar)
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

/** Joga as peças; termina quando elas param. `ouvir` recebe as batidas na hora em que os dados aparecem. */
export async function jogarPecas(pecas: Peca[], pele: Pele, ouvir?: (batidas: Batida[]) => void): Promise<void> {
  await letra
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
  noAr.push({ pecas, pele, jogada, inicio, some: inicio + jogada.duracao * 1000 + PARADO })
  mostrarTela(tela, true)
  ouvir?.(jogada.batidas)
  if (!quadro) {
    quadro = requestAnimationFrame(pintar)
    medirRitmo()
  }
  // Pelo relógio, e não pelos quadros: com a página escondida os quadros param, e o resultado não pode esperar.
  await new Promise((ok) => setTimeout(ok, jogada.duracao * 1000 + REALCE / 2))
}

// ---------- Retratos para a janela de escolha ----------

const face20 = (): Matriz => trocarFace(solido('d20'), 19, 0)
/** Giro que deixa a face 0 do d20 de frente para quem olha. */
function deFrente(): Matriz {
  const f = solido('d20').faces[0]
  const alto = f.altos[0]
  const direita = [alto[1] * f.normal[2] - alto[2] * f.normal[1], alto[2] * f.normal[0] - alto[0] * f.normal[2], alto[0] * f.normal[1] - alto[1] * f.normal[0]] as Matriz[0]
  return [direita, alto, f.normal]
}

/** Desenha aparências em telas comuns, com uma só placa de vídeo para todas. */
export class Retratista {
  private d = new Desenhista(document.createElement('canvas'))

  static async abrir() {
    await letra
    return new Retratista()
  }

  /** `tempo` em segundos balança o dado; 0 = parado. */
  retratar(destino: HTMLCanvasElement, pele: Pele, tempo = 0) {
    const g = destino.getContext('2d')
    if (!g) return
    const lado = Math.round(destino.clientWidth * Math.min(devicePixelRatio || 1, 2)) || 120
    if (destino.width !== lado) destino.width = destino.height = lado
    if (this.d.tela.width !== lado) this.d.tela.width = this.d.tela.height = lado
    const balanco = multiplicar(giro([1, 0, 0], -0.22 + 0.3 * Math.sin(tempo * 0.9)), giro([0, 1, 0], 0.2 + 0.55 * Math.sin(tempo * 0.6)))
    this.d.desenhar([{ numeracao: 'd20', lugar: [0, 0.04, 0], giro: multiplicar(balanco, multiplicar(deFrente(), face20())), pele, alfa: 1, apagado: 0, brilho: 0 }], { x: 1.3, y: 1.3, longe: 7 })
    g.clearRect(0, 0, lado, lado)
    g.drawImage(this.d.tela, 0, 0)
  }

  fechar() {
    this.d.fechar()
  }
}
