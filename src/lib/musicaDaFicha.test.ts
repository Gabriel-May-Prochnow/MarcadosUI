import { describe, expect, it } from 'vitest'
import { agenteSchema } from './esquema'
import { lerSpotify, paraDados, somDaFicha } from './musicaDaFicha'
import { agenteParaDocumento, documentoParaAgente, referenciaDoTema } from './nuvemMapeamento'

describe('som da ficha', () => {
  it('vai e volta igual', async () => {
    const bytes = Uint8Array.from({ length: 20_000 }, (_, i) => i % 256)
    const volta = somDaFicha(await paraDados(new Blob([bytes], { type: 'audio/webm;codecs=opus' })))!
    expect(volta.type).toBe('audio/webm')
    expect(new Uint8Array(await volta.arrayBuffer())).toEqual(bytes)
  })
  it('só aceita som', () => {
    for (const d of ['', 'https://site.com/a.mp3', 'data:text/html;base64,PGI+', 'data:audio/mp4,abc']) expect(somDaFicha(d)).toBeNull()
  })
  it('na conta, fica fora do documento da ficha', async () => {
    const clip = 'data:audio/mp4;base64,' + 'A'.repeat(2000)
    const agente = agenteSchema.parse({ music: { name: 'Tema', clip } })
    const { doc, imagens } = await agenteParaDocumento(agente)
    const ref = referenciaDoTema(doc.json)!
    expect(doc.json).not.toContain('AAAA')
    expect(imagens.get(ref)).toBe(clip)
    expect((await documentoParaAgente(doc, imagens)).music.clip).toBe(clip)
    // Sem internet, a mesa guarda só a referência.
    expect((await documentoParaAgente(doc, new Map([[ref, `nuvem-imagem:${ref}`]]))).music.clip).toBe(`nuvem-imagem:${ref}`)
    expect(referenciaDoTema((await agenteParaDocumento(agenteSchema.parse({}))).doc.json)).toBeNull()
  })
  it('endereço de fora nunca entra: mostraria a quem abre a ficha', () => {
    const m = agenteSchema.parse({ music: { clip: 'https://site.com/a.mp3', spotify: 'https://mau.site/x', youtube: 'https://mau.site/x' } }).music
    expect(m).toEqual({ name: '', clip: '', spotify: '', youtube: '' })
    expect(agenteSchema.parse({ music: 3 }).music.clip).toBe('')
  })
})

it('links do Spotify', () => {
  expect(lerSpotify('https://open.spotify.com/intl-pt/track/abc123?si=quem-copiou')).toBe('https://open.spotify.com/intl-pt/track/abc123')
  expect(lerSpotify('open.spotify.com/playlist/xyz')).toBe('https://open.spotify.com/playlist/xyz')
  for (const l of ['', 'https://open.spotify.com/', 'https://open.spotify.com.mau.site/track/1', 'javascript:alert(1)']) expect(lerSpotify(l)).toBeNull()
})
