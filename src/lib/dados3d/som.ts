// Som dos dados, inventado na hora: cada tipo de dado é uma batida com notas próprias, somadas ao baque na
// mesa. Nenhum arquivo é baixado. As contas são puras, testadas no Vitest; só `tocar` usa o aparelho.

import type { Timbre } from './peles'
import { ondaDoCritico, type Animacao } from './criticos'
import { lerWav, SEGUNDOS_BATIDA } from './arquivos'

/** Um dado batendo na mesa ou em outro dado. */
export interface Batida {
  /** Segundos desde o começo da jogada. */
  quando: number
  /** 0 a 1. */
  forca: number
  /** Lugar na tela, da esquerda (-1) para a direita (1). */
  lado: number
}

interface Receita {
  /** Notas em Hz, quanto cada uma soa, em quantos segundos quase some e por quanto a altura dela muda até lá. */
  notas: [hz: number, forca: number, dura: number, muda?: number][]
  /** Estalo seco do começo e baque da mesa, de 0 a 1. */
  estalo: number
  baque: number
  /** Ruído que fica depois do estalo: força, duração e de quão abafado a quão agudo (0 a 1). */
  ruido?: [forca: number, dura: number, de: number, ate: number]
  /** Notas ásperas, como corrente elétrica. */
  aspera?: boolean
}

const RECEITAS: Record<Timbre, Receita> = {
  liso: { notas: [[1750, 0.5, 0.035], [2900, 0.35, 0.025], [4700, 0.2, 0.016]], estalo: 0.6, baque: 0.5 },
  marmore: { notas: [[2350, 0.55, 0.06], [3900, 0.35, 0.045], [1250, 0.3, 0.04]], estalo: 0.5, baque: 0.5 },
  fosco: { notas: [[330, 0.6, 0.045], [610, 0.45, 0.03]], estalo: 0.8, baque: 0.8, ruido: [0.5, 0.1, 0.35, 0.12] },
  // Notas que não combinam entre si e demoram a sumir: é o que faz o ouvido dizer "metal".
  metal: { notas: [[1870, 0.34, 0.34], [2945, 0.3, 0.42], [4410, 0.26, 0.28], [6330, 0.2, 0.2], [8720, 0.12, 0.12]], estalo: 0.5, baque: 0.4 },
  // Fina e aguda, com duas notas quase iguais que tremem juntas.
  moedas: { notas: [[4180, 0.4, 0.4], [4260, 0.36, 0.44], [6750, 0.28, 0.3], [9900, 0.16, 0.16]], estalo: 0.35, baque: 0.12 },
  cristal: { notas: [[3150, 0.42, 0.15], [5480, 0.28, 0.1], [8350, 0.14, 0.06]], estalo: 0.35, baque: 0.3 },
  // Zumbido de letreiro com um estalo de faísca.
  neon: { notas: [[120, 0.5, 0.2], [240, 0.3, 0.16], [1900, 0.3, 0.09, 0.35]], estalo: 0.7, baque: 0.15, ruido: [0.3, 0.05, 0.95, 0.6], aspera: true },
  // Oco e seco, sem nada que continue soando.
  osso: { notas: [[1040, 0.7, 0.05], [1690, 0.45, 0.032], [2480, 0.2, 0.018]], estalo: 0.45, baque: 0.2 },
  madeira: { notas: [[430, 0.7, 0.075], [905, 0.4, 0.045], [1480, 0.15, 0.025]], estalo: 0.4, baque: 0.6 },
  // Molhado: um baque mole e o respingo que vem depois.
  sangue: { notas: [[210, 0.8, 0.13, 0.4], [480, 0.4, 0.07, 0.4], [340, 0.3, 0.18, 1.9]], estalo: 0.03, baque: 0.4, ruido: [0.7, 0.2, 0.2, 0.05] },
  // Gota: a altura sobe depressa.
  agua: { notas: [[620, 0.7, 0.11, 2.4], [1150, 0.3, 0.07, 2], [390, 0.3, 0.16, 1.8]], estalo: 0.1, baque: 0.15, ruido: [0.25, 0.12, 0.5, 0.2] },
  acido: { notas: [[300, 0.6, 0.07, 2.8], [460, 0.45, 0.13, 2.4], [240, 0.35, 0.18, 3]], estalo: 0.1, baque: 0.2, ruido: [0.4, 0.3, 0.9, 0.8] },
  // Sino antigo, grave e longo.
  sino: { notas: [[523, 0.5, 0.5], [628, 0.28, 0.42], [1046, 0.3, 0.3], [1570, 0.16, 0.2], [2620, 0.1, 0.1]], estalo: 0.3, baque: 0.25 },
  // Terra sobre pedra, abafada, com um fundo grave.
  tumba: { notas: [[92, 0.9, 0.38, 0.8], [138, 0.45, 0.26, 0.85], [310, 0.2, 0.06]], estalo: 0.25, baque: 0.9, ruido: [0.4, 0.22, 0.12, 0.03] },
  // Sopro com duas notas que quase batem uma na outra e descem.
  sussurro: { notas: [[1480, 0.22, 0.4, 0.82], [1565, 0.22, 0.4, 0.8], [740, 0.16, 0.34, 0.85]], estalo: 0.15, baque: 0.25, ruido: [0.6, 0.36, 0.2, 0.75] },
}

/** A onda de uma batida, com o ponto mais alto em 1. */
export function onda(timbre: Timbre, taxa: number, ao: () => number = Math.random): Float32Array<ArrayBuffer> {
  const { notas, estalo, baque, ruido, aspera } = RECEITAS[timbre]
  const dura = Math.max(0.12, ruido?.[1] ?? 0, ...notas.map((n) => n[2])) * 1.6
  const saida = new Float32Array(Math.ceil(dura * taxa))
  const voltas = notas.map(() => 0)
  let [abafado, sopro] = [0, 0]
  let maior = 0
  for (let i = 0; i < saida.length; i++) {
    const t = i / taxa
    abafado += (ao() * 2 - 1 - abafado) * 0.55
    let v = abafado * estalo * Math.exp(-t / 0.004)
    v += Math.sin(2 * Math.PI * 170 * t) * baque * Math.exp(-t / 0.022)
    if (ruido) {
      const [forca, some, de, ate] = ruido
      const corte = de + (ate - de) * Math.min(1, t / some)
      sopro += (ao() * 2 - 1 - sopro) * corte
      // Abafar tira força: devolve, para `forca` valer igual em todos.
      v += (sopro / Math.sqrt(corte)) * forca * Math.min(1, t / 0.005) * Math.exp((-4.6 * t) / some)
    }
    // Em `dura` segundos a nota cai a um centésimo.
    notas.forEach(([hz, forca, some, muda = 1], n) => {
      voltas[n] += (2 * Math.PI * hz * muda ** Math.min(1, t / some)) / taxa
      const s = Math.sin(voltas[n])
      v += (aspera ? Math.tanh(s * 4) : s) * forca * Math.exp((-4.6 * t) / some)
    })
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
let descansa = 0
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
  // Um som mais comprido já marcado não pode ser cortado por outro mais curto.
  descansa = Math.max(descansa, performance.now() + segundos * 1000)
  clearTimeout(parar)
  parar = window.setTimeout(() => c.suspend().catch(() => {}), descansa - performance.now())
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

/** O som pronto para tocar, ou null se o navegador ainda não deixa. */
async function pronto(): Promise<AudioContext | null> {
  const c = abrir()
  if (c.state !== 'running') await Promise.race([c.resume(), new Promise((ok) => setTimeout(ok, 250))]).catch(() => {})
  return c.state === 'running' ? c : null
}

/** Som de um lance do d20, o da animação ou o da pessoa, daqui a `espera` segundos. */
export async function tocarLance(qual: Animacao | Omit<SomDeAlguem, 'uma'>, espera: number, volume: number): Promise<boolean> {
  const pedido = performance.now()
  const c = await pronto()
  if (!c || volume <= 0) return false
  const amostra = typeof qual === 'string' ? amostraDe(c, `critico-${qual}`, () => ({ onda: ondaDoCritico(qual, c.sampleRate), taxa: c.sampleRate })) : amostraDe(c, qual.id, () => lerWav(qual.bytes))
  if (!amostra) return false
  const fonte = c.createBufferSource()
  fonte.buffer = amostra
  const ganho = c.createGain()
  ganho.gain.value = volume * 0.5
  fonte.connect(ganho).connect(saida!)
  fonte.start(c.currentTime + Math.max(0, espera - (performance.now() - pedido) / 1000))
  descansarDepois(c, espera + amostra.duration + 1)
  return true
}

/** Toca as batidas com o som próprio ou, sem ele, com o do dado. Sem permissão do navegador, fica quieto em vez de tocar tudo atrasado. */
export async function tocar(batidas: Batida[], timbre: Timbre, volume: number, proprio?: SomDeAlguem): Promise<boolean> {
  if (!batidas.length || volume <= 0) return false
  const pedido = performance.now()
  const c = await pronto()
  if (!c) return false
  const deAlguem = proprio && amostraDe(c, proprio.id, () => lerWav(proprio.bytes))
  const amostra = deAlguem ?? amostraDe(c, timbre, () => ({ onda: onda(timbre, c.sampleRate), taxa: c.sampleRate }))!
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
