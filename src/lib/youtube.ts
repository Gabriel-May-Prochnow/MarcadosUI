// Links do YouTube e a conversa com o vídeo na página. Puro, testado no Vitest.
// O vídeo toca num quadro do próprio YouTube, sempre à vista: as regras deles não deixam tocar só o som.

export interface VideoYouTube {
  /** '' = começa pelo primeiro da lista. */
  video: string
  /** '' = um vídeo só. */
  lista: string
}

export const ORIGEM_YOUTUBE = 'https://www.youtube-nocookie.com'
/** O menor tamanho que as regras deles aceitam. */
export const LADO_VIDEO = 200

const SITES = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']
const VIDEO = /^[\w-]{11}$/
/** Listas montadas na hora para cada pessoa (RD) e as particulares (WL, LL) não abrem fora do YouTube. */
const LISTA = /^(?!RD|WL$|LL$)[\w-]{10,60}$/

export function lerYouTube(link: string): VideoYouTube | null {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`)
  } catch {
    return null
  }
  const partes = url.pathname.split('/').filter(Boolean)
  const curto = url.hostname === 'youtu.be'
  if (!curto && !SITES.includes(url.hostname)) return null
  const achado = curto ? partes[0] : ['embed', 'shorts', 'live', 'v'].includes(partes[0]) ? partes[1] : url.searchParams.get('v')
  const video = achado && VIDEO.test(achado) ? achado : ''
  const daLista = url.searchParams.get('list') ?? ''
  const lista = LISTA.test(daLista) ? daLista : ''
  return video || lista ? { video, lista } : null
}

/** O link limpo, que é o que fica guardado. */
export function linkDoYouTube({ video, lista }: VideoYouTube): string {
  const p = new URLSearchParams({ ...(video ? { v: video } : {}), ...(lista ? { list: lista } : {}) })
  return `https://www.youtube.com/${video ? 'watch' : 'playlist'}?${p}`
}

/** Endereço do quadro. Um vídeo só recomeça sozinho; a lista também. */
export function enderecoDoQuadro({ video, lista }: VideoYouTube, { origem, segundos = 0, indice = 0 }: { origem: string; segundos?: number; indice?: number }): string {
  const p = new URLSearchParams({ enablejsapi: '1', origin: origem, autoplay: '1', playsinline: '1', rel: '0', loop: '1' })
  if (lista) {
    p.set('listType', 'playlist')
    p.set('list', lista)
    if (indice) p.set('index', String(indice))
  } else p.set('playlist', video)
  if (segundos >= 1) p.set('start', String(Math.floor(segundos)))
  // Com a lista já em outra faixa, o vídeo do link levaria de volta à dele.
  return `${ORIGEM_YOUTUBE}/embed/${video && !(lista && indice) ? video : lista ? 'videoseries' : ''}?${p}`
}

export const TOCANDO = 1
export const PAUSADO = 2

/** O que o quadro conta sobre si. */
export interface NoticiaYouTube {
  estado?: number
  segundos?: number
  indice?: number
  total?: number
  erro?: number
}

export function lerNoticia(dados: unknown): NoticiaYouTube | null {
  let m: { event?: unknown; info?: unknown }
  try {
    m = typeof dados === 'string' ? JSON.parse(dados) : {}
  } catch {
    return null
  }
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  if (m?.event === 'onError') return { erro: n(m.info) ?? 0 }
  if (m?.event === 'onStateChange') return { estado: n(m.info) }
  if ((m?.event !== 'infoDelivery' && m?.event !== 'initialDelivery') || !m.info || typeof m.info !== 'object') return null
  const i = m.info as Record<string, unknown>
  return { estado: n(i.playerState), segundos: n(i.currentTime), indice: n(i.playlistIndex), total: Array.isArray(i.playlist) ? i.playlist.length : undefined }
}

/** Por que o vídeo não toca, em palavras de gente. */
export function motivoDoErro(erro: number): string {
  if (erro === 100) return 'Este vídeo não existe mais ou é particular.'
  if (erro === 101 || erro === 150) return 'O dono deste vídeo não deixa tocar fora do YouTube.'
  return 'O YouTube não conseguiu tocar este vídeo aqui.'
}
