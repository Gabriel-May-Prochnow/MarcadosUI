import { describe, expect, it } from 'vitest'
import { enderecoDoQuadro, lerNoticia, lerYouTube, linkDoYouTube } from './youtube'

const v = 'abcdefghi_1'
const l = 'PLabcdefghijkl-123'

describe('links do YouTube', () => {
  it('entende os jeitos de escrever', () => {
    for (const link of [`https://www.youtube.com/watch?v=${v}`, `youtu.be/${v}?si=xyz`, `https://m.youtube.com/shorts/${v}`, `https://music.youtube.com/watch?v=${v}&feature=share`, ` https://www.youtube.com/live/${v} `]) expect(lerYouTube(link)).toEqual({ video: v, lista: '' })
    expect(lerYouTube(`https://www.youtube.com/playlist?list=${l}`)).toEqual({ video: '', lista: l })
    expect(lerYouTube(`https://www.youtube.com/watch?v=${v}&list=${l}&index=3`)).toEqual({ video: v, lista: l })
  })
  it('a mistura feita na hora vira só o vídeo', () => {
    expect(lerYouTube(`https://www.youtube.com/watch?v=${v}&list=RD${v}`)).toEqual({ video: v, lista: '' })
  })
  it('recusa o resto', () => {
    for (const link of ['', 'nada', `https://youtube.com.mau.site/watch?v=${v}`, `javascript:alert(1)//youtu.be/${v}`, 'https://www.youtube.com/@canal', 'https://www.youtube.com/watch?v=<script>']) expect(lerYouTube(link)).toBeNull()
  })
  it('o link guardado volta igual', () => {
    for (const x of [{ video: v, lista: '' }, { video: '', lista: l }, { video: v, lista: l }]) expect(lerYouTube(linkDoYouTube(x))).toEqual(x)
  })
  it('o quadro começa do ponto certo', () => {
    const so = new URL(enderecoDoQuadro({ video: v, lista: '' }, { origem: 'https://x.y', segundos: 61.7 }))
    expect([so.pathname, so.searchParams.get('start'), so.searchParams.get('playlist')]).toEqual([`/embed/${v}`, '61', v])
    const lista = new URL(enderecoDoQuadro({ video: v, lista: l }, { origem: 'https://x.y', indice: 4 }))
    expect([lista.pathname, lista.searchParams.get('index'), lista.searchParams.get('list')]).toEqual(['/embed/videoseries', '4', l])
  })
})

it('entende o que o quadro conta', () => {
  expect(lerNoticia(JSON.stringify({ event: 'infoDelivery', info: { playerState: 1, currentTime: 12.5, playlistIndex: 2, playlist: ['a', 'b', 'c'] } }))).toEqual({ estado: 1, segundos: 12.5, indice: 2, total: 3 })
  expect(lerNoticia(JSON.stringify({ event: 'onError', info: 150 }))).toEqual({ erro: 150 })
  expect(lerNoticia('nada')).toBeNull()
  expect(lerNoticia({ event: 'infoDelivery' })).toBeNull()
})
