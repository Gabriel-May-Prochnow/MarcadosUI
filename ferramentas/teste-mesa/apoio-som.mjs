// O que os testes de música têm em comum: sons inventados e um YouTube de mentira, que fala como o de verdade.

/** WAV com um tom, de tantos segundos. */
export function wav(segundos, tom = 220) {
  const taxa = 8000
  const n = taxa * segundos
  const b = Buffer.alloc(44 + n)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + n, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(taxa, 24)
  b.writeUInt32LE(taxa, 28)
  b.writeUInt16LE(1, 32)
  b.writeUInt16LE(8, 34)
  b.write('data', 36)
  b.writeUInt32LE(n, 40)
  for (let i = 0; i < n; i++) b[44 + i] = 128 + 60 * Math.sin((i / taxa) * tom * 6.283)
  return b
}
export const som = (nome, segundos, tom) => ({ name: `${nome}.wav`, mimeType: 'audio/wav', buffer: wav(segundos, tom) })

/** Guarda cada som criado na página, para poder olhar. Antes de abrir a página, com `addInitScript`. */
export function espiarSons() {
  window.sons = []
  const Som = window.Audio
  window.Audio = class extends Som {
    constructor(url) {
      super(url)
      if (url) window.sons.push(this)
    }
  }
}

const PAGINA = `<!doctype html><body style="color:#fff;background:#222;font:14px sans-serif">Vídeo de teste<script>
  const p = new URLSearchParams(location.search)
  const e = { playerState: 1, currentTime: Number(p.get('start') ?? 0), playlistIndex: Number(p.get('index') ?? 0), playlist: ['a','b','c'], volume: 100 }
  let ouvem = false
  const contar = (event = 'infoDelivery') => ouvem && parent.postMessage(JSON.stringify({ event, info: { ...e } }), '*')
  setInterval(() => { if (e.playerState === 1) e.currentTime += 0.25; contar() }, 250)
  addEventListener('message', (m) => {
    const c = JSON.parse(m.data)
    if (c.event === 'listening') { ouvem = true; return contar('initialDelivery') }
    const [a] = c.args ?? []
    if (c.func === 'pauseVideo') e.playerState = 2
    if (c.func === 'playVideo') e.playerState = 1
    if (c.func === 'seekTo') e.currentTime = a
    if (c.func === 'setVolume') e.volume = a
    if (c.func === 'playVideoAt') Object.assign(e, { playlistIndex: a, currentTime: 0, playerState: 1 })
    contar()
  })
  window.video = e
</script>`

/** Nada vai ao YouTube de verdade. */
export const youtubeDeMentira = (onde) => onde.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGINA }))
export const quadroDe = (p) => p.frames().find((f) => f.url().startsWith('https://www.youtube-nocookie.com'))
