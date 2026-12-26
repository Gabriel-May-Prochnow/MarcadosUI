// Som dos dados, inventado na hora: cada material é uma batida com notas próprias, somadas ao baque na
// mesa. Nenhum arquivo é baixado. As contas são puras, testadas no Vitest; só `tocar` usa o aparelho.

import type { Acabamento } from './peles'
import { lerWav, SEGUNDOS_BATIDA } from './somProprio'

/** Um dado batendo na mesa ou em outro dado. */
export interface Batida {
  /** Segundos desde o começo da jogada. */
  quando: number
  /** 0 a 1. */
  forca: number
  /** Lugar na tela, da esquerda (-1) para a direita (1). */
  lado: number
}

interface Timbre {
  /** Notas em Hz, quanto cada uma soa e em quantos segundos quase some. */
  notas: [hz: number, forca: number, dura: number][]
  /** Estalo seco do começo e baque da mesa, de 0 a 1. */
  estalo: number
  baque: number
}

const TIMBRES: Record<Acabamento, Timbre> = {
  liso: { notas: [[1750, 0.5, 0.035], [2900, 0.35, 0.025], [4700, 0.2, 0.016]], estalo: 0.6, baque: 0.5 },
  marmore: { notas: [[1250, 0.5, 0.045], [2350, 0.4, 0.03], [3900, 0.2, 0.02]], estalo: 0.5, baque: 0.65 },
  // Notas que não combinam entre si e demoram a sumir: é o que faz o ouvido dizer "metal".
  metal: { notas: [[1870, 0.34, 0.34], [2945, 0.3, 0.42], [4410, 0.26, 0.28], [6330, 0.2, 0.2], [8720, 0.12, 0.12]], estalo: 0.5, baque: 0.4 },
  cristal: { notas: [[3150, 0.42, 0.15], [5480, 0.28, 0.1], [8350, 0.14, 0.06]], estalo: 0.35, baque: 0.3 },
  neon: { notas: [[1180, 0.45, 0.09], [2360, 0.3, 0.07], [3540, 0.16, 0.05]], estalo: 0.4, baque: 0.4 },
  fosco: { notas: [[820, 0.5, 0.03], [1640, 0.35, 0.022], [2700, 0.2, 0.014]], estalo: 0.75, baque: 0.8 },
}

/** A onda de uma batida, com o ponto mais alto em 1. */
export function onda(material: Acabamento, taxa: number, ao: () => number = Math.random): Float32Array<ArrayBuffer> {
  const { notas, estalo, baque } = TIMBRES[material]
  const dura = Math.max(0.12, ...notas.map((n) => n[2])) * 1.6
  const saida = new Float32Array(Math.ceil(dura * taxa))
  let abafado = 0
  let maior = 0
  for (let i = 0; i < saida.length; i++) {
    const t = i / taxa
    abafado += (ao() * 2 - 1 - abafado) * 0.55
    let v = abafado * estalo * Math.exp(-t / 0.004)
    v += Math.sin(2 * Math.PI * 170 * t) * baque * Math.exp(-t / 0.022)
    // Em `dura` segundos a nota cai a um centésimo.
    for (const [hz, forca, some] of notas) v += Math.sin(2 * Math.PI * hz * t) * forca * Math.exp((-4.6 * t) / some)
    // Começo e fim sem degrau, que soaria como um clique a mais.
    v *= Math.min(1, t / 0.0006, (dura - t) / 0.01)
    saida[i] = v
    maior = Math.max(maior, Math.abs(v))
  }
  return saida.map((v) => v / maior)
}

/** Batidas de uma jogada que não se vê: dados caindo e parando em menos de meio segundo. */
export function batidasSimples(dados: number, ao: () => number = Math.random): Batida[] {
  const saida: Batida[] = []
  for (let d = 0; d < Math.max(1, Math.min(dados, 5)); d++) {
    let quando = ao() * 0.07
    let espera = 0.1 + ao() * 0.05
    for (let forca = 0.75 + ao() * 0.25; forca > 0.12; forca *= 0.55) {
      saida.push({ quando, forca, lado: ao() * 0.6 - 0.3 })
      quando += espera
      espera *= 0.72
    }
  }
  return saida.sort((a, b) => a.quando - b.quando)
}

// ---------- No aparelho ----------

let contexto: AudioContext | null = null
let saida: AudioNode | null = null
let parar = 0
/** O navegador já deixou tocar uma vez: dali em diante o som volta sem precisar de um toque. */
let liberado = false
const prontas = new Map<string, AudioBuffer>()

function abrir(): AudioContext {
  if (contexto && contexto.state !== 'closed') return contexto
  contexto = new AudioContext({ latencyHint: 'interactive' })
  prontas.clear()
  // Muitos dados juntos não podem estourar o som.
  saida = contexto.createDynamicsCompressor()
  saida.connect(contexto.destination)
  return contexto
}

/** O navegador só deixa tocar depois de um toque na página: chamado neles, prepara o som das próximas. */
export function acordar() {
  // No iPhone, uma ligação interrompe o som até o próximo toque.
  if (liberado && (contexto?.state as string) !== 'interrupted') return
  try {
    const c = abrir()
    c.resume().then(() => (liberado = true), () => {})
    descansarDepois(c, 3)
  } catch {
    // Aparelho sem som: as rolagens continuam sem ele.
  }
}

/** Parado, o som não gasta bateria. */
function descansarDepois(c: AudioContext, segundos: number) {
  clearTimeout(parar)
  parar = window.setTimeout(() => c.suspend().catch(() => {}), segundos * 1000)
}

/** Som próprio de alguém, já conferido, com o nome com que fica pronto. */
export interface SomDeAlguem {
  id: string
  bytes: ArrayBuffer
  uma: boolean
}

/** Batidas que um som próprio toca: uma só ou, se ele for comprido, só as mais fortes, para não virar barulho. */
export function batidasDoProprio(batidas: Batida[], uma: boolean, segundos: number): Batida[] {
  if (uma) return [{ quando: batidas[0].quando, forca: 1, lado: 0 }]
  if (segundos <= SEGUNDOS_BATIDA) return batidas
  return [...batidas].sort((a, b) => b.forca - a.forca).slice(0, 6).sort((a, b) => a.quando - b.quando)
}

function amostraDe(c: AudioContext, chave: string, fazer: () => { onda: Float32Array<ArrayBuffer>; taxa: number } | null): AudioBuffer | null {
  const pronta = prontas.get(chave)
  if (pronta) return pronta
  const som = fazer()
  if (!som) return null
  const amostra = c.createBuffer(1, som.onda.length, som.taxa)
  amostra.copyToChannel(som.onda, 0)
  prontas.set(chave, amostra)
  return amostra
}

/** Toca as batidas com o som próprio ou, sem ele, com o do material. Sem permissão do navegador, fica quieto em vez de tocar tudo atrasado. */
export async function tocar(batidas: Batida[], material: Acabamento, volume: number, proprio?: SomDeAlguem): Promise<boolean> {
  if (!batidas.length || volume <= 0) return false
  const pedido = performance.now()
  const c = abrir()
  if (c.state !== 'running') await Promise.race([c.resume(), new Promise((ok) => setTimeout(ok, 250))]).catch(() => {})
  if (c.state !== 'running') return false
  const deAlguem = proprio && amostraDe(c, proprio.id, () => lerWav(proprio.bytes))
  const amostra = deAlguem ?? amostraDe(c, material, () => ({ onda: onda(material, c.sampleRate), taxa: c.sampleRate }))!
  if (deAlguem) batidas = batidasDoProprio(batidas, proprio.uma, amostra.duration)
  const passou = (performance.now() - pedido) / 1000
  const zero = c.currentTime - passou
  for (const { quando, forca, lado } of batidas) {
    if (quando < passou - 0.05) continue
    const fonte = c.createBufferSource()
    fonte.buffer = amostra
    // Nunca duas batidas iguais; a fraca soa um pouco mais abafada.
    if (!deAlguem || !proprio.uma) fonte.playbackRate.value = 0.88 + Math.random() * 0.2 + forca * 0.06
    const ganho = c.createGain()
    ganho.gain.value = volume * forca ** 1.4 * 0.6
    const lugar = c.createStereoPanner()
    lugar.pan.value = Math.max(-0.7, Math.min(0.7, lado))
    fonte.connect(ganho).connect(lugar).connect(saida!)
    fonte.start(Math.max(c.currentTime, zero + quando))
  }
  descansarDepois(c, batidas[batidas.length - 1].quando + 3)
  return true
}
