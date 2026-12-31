// Música tema da ficha: o trecho que vai com ela e os links. Puro, testado no Vitest.

import type { Agente } from './esquema'

export type MusicaDaFicha = Agente['music']

/** O trecho vai com a ficha para a conta, num documento de no máximo 900 mil letras. */
export const SEGUNDOS_TRECHO = 60
export const LIMITE_TRECHO = 670_000
export const LETRAS_MUSICA = 80

const TIPOS = ['audio/mp4', 'audio/webm', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/aac']

/** O som guardado na ficha, pronto para tocar; null = não é um som. */
export function somDaFicha(dados: string): Blob | null {
  const m = dados.match(/^data:([\w/+.-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=]+)$/)
  if (!m || !TIPOS.includes(m[1])) return null
  try {
    return new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] })
  } catch {
    return null
  }
}

export async function paraDados(som: Blob): Promise<string> {
  const bytes = new Uint8Array(await som.arrayBuffer())
  let texto = ''
  for (let i = 0; i < bytes.length; i += 8192) texto += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return `data:${som.type.split(';')[0]};base64,${btoa(texto)}`
}

/** Link do Spotify, sem o que identifica quem copiou; null = não é do Spotify. */
export function lerSpotify(link: string): string | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`)
  } catch {
    return null
  }
  if (url.pathname.length < 2 || !['open.spotify.com', 'spotify.link', 'spotify.app.link'].includes(url.hostname)) return null
  return `https://${url.hostname}${url.pathname}`
}

export const temTema = (m: MusicaDaFicha) => !!(m.clip || m.youtube || m.spotify)

export const minutos = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
