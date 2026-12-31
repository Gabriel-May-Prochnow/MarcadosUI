// Toca a música tema da ficha aberta. Só começa quando a pessoa toca no botão, e fica quieta com a mesa aberta.
// A música inteira fica no aparelho de quem a escolheu; os outros ouvem o trecho que vai com a ficha.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Agente } from './esquema'
import { somDaFicha } from './musicaDaFicha'
import { hashTexto } from './nuvemMapeamento'
import { lerYouTube, type VideoYouTube } from './youtube'

interface MusicaInteira {
  arquivo: Blob
  /** Onde começa o trecho que foi com a ficha. */
  inicio: number
  /** Trecho a que pertence: se a música da ficha mudar em outro aparelho, esta não vale mais. */
  clip: string
}
interface Banco extends DBSchema {
  temas: { key: string; value: MusicaInteira }
}

let banco: Promise<IDBPDatabase<Banco>> | undefined
const abrir = () => (banco ??= openDB<Banco>('marcados-temas', 1, { upgrade: (db) => void db.createObjectStore('temas') }))

export async function guardarInteira(id: string, clip: string, arquivo: Blob, inicio: number) {
  await (await abrir()).put('temas', { arquivo, inicio, clip: await hashTexto(clip) }, id)
}

export async function lerInteira(id: string, clip: string): Promise<MusicaInteira | null> {
  try {
    const m = await (await abrir()).get('temas', id)
    return m && m.clip === (await hashTexto(clip)) ? m : null
  } catch {
    return null // sem ela, toca o trecho
  }
}

export async function esquecerInteira(id: string) {
  await (await abrir()).delete('temas', id).catch(() => {})
}

const CHAVE_VOLUME = 'ficha-op:tema-volume'
const TRAVA_MESA = 'marcados-mesa-aberta'
const canal = () => new BroadcastChannel('marcados-musica')

/** A mesa chama ao abrir: a música das fichas para, também nas outras abas. Devolve como avisar que saiu. */
export function calarTemas(): () => void {
  temaMusical.parar()
  const c = canal()
  c.postMessage('mesa')
  let soltar = () => {}
  navigator.locks?.request(TRAVA_MESA, { mode: 'shared' }, () => new Promise<void>((pronto) => (soltar = pronto))).catch(() => {})
  return () => (soltar(), c.close())
}

async function comMesaAberta(): Promise<boolean> {
  return !!(await navigator.locks?.query())?.held?.some((t) => t.name === TRAVA_MESA)
}

class TemaMusical {
  /** Ficha cuja música toca agora. */
  ficha = $state('')
  /** Música do YouTube: o quadro fica à vista enquanto toca. */
  video = $state.raw<VideoYouTube | null>(null)
  volume = $state(Math.min(1, Math.max(0, Number(globalThis.localStorage?.getItem(CHAVE_VOLUME) ?? 0.6) || 0)))
  private audio: HTMLAudioElement | null = null
  private vez = 0

  mudarVolume(v: number) {
    this.volume = v
    localStorage.setItem(CHAVE_VOLUME, String(v))
    if (this.audio) {
      this.audio.volume = v
      this.audio.muted = v === 0
    }
  }

  async tocar({ id, music }: Pick<Agente, 'id' | 'music'>) {
    this.parar()
    const vez = ++this.vez
    if (await comMesaAberta()) throw new Error('A mesa está aberta neste aparelho. A música tema volta quando ela fechar.')
    if (vez !== this.vez) return
    if (!music.clip) {
      this.video = lerYouTube(music.youtube)
      if (this.video) this.ficha = id
      return
    }
    const som = (await lerInteira(id, music.clip))?.arquivo ?? somDaFicha(music.clip)
    if (vez !== this.vez) return
    if (!som) throw new Error('A música desta ficha não pôde ser lida.')
    const audio = new Audio(URL.createObjectURL(som))
    audio.loop = true
    this.audio = audio
    this.mudarVolume(this.volume)
    this.ficha = id
    // O bloqueio de tela e os fones também pausam.
    audio.onpause = () => this.audio === audio && this.parar()
    try {
      await audio.play()
    } catch (e) {
      if (this.audio !== audio) return
      this.parar()
      throw new Error('Este aparelho não conseguiu tocar a música.', { cause: e })
    }
  }

  parar() {
    this.vez++
    this.ficha = ''
    this.video = null
    const { audio } = this
    this.audio = null
    if (!audio) return
    audio.pause()
    URL.revokeObjectURL(audio.src)
    audio.removeAttribute('src')
  }
}

export const temaMusical = new TemaMusical()
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) canal().onmessage = () => temaMusical.parar()
