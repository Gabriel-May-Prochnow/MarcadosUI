// Corta o trecho da música tema no aparelho de quem escolhe. Só é baixado por quem adiciona uma música.

import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, EncodedAudioPacketSource, EncodedPacketSink, getFirstEncodableAudioCodec, Input, Mp3OutputFormat, Mp4OutputFormat, Output, WebMOutputFormat, type InputAudioTrack } from 'mediabunny'
import { LIMITE_TRECHO, SEGUNDOS_TRECHO } from './musicaDaFicha'

/** Do melhor para o mais leve, até caber. */
const TAXAS = [80_000, 64_000, 48_000]
/** O que o arquivo gasta além da música. */
const SOBRA = 30_000

/** O AAC toca em todo aparelho; o Opus, onde o navegador não faz AAC. */
async function recomprimir(input: Input, faixa: InputAudioTrack, inicio: number, fim: number): Promise<Blob | null> {
  if (typeof AudioEncoder === 'undefined' || !(await faixa.canDecode())) return null
  const canais = Math.min(2, faixa.numberOfChannels)
  for (const bitrate of TAXAS) {
    const codec = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: canais, sampleRate: 48_000, bitrate })
    if (!codec) continue
    const alvo = new BufferTarget()
    const mp4 = codec === 'aac'
    const conversao = await Conversion.init({
      input,
      output: new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: alvo }),
      trim: { start: inicio, end: fim },
      video: { discard: true },
      audio: (t) => (t.number === faixa.number ? { codec, bitrate, numberOfChannels: canais, sampleRate: 48_000, forceTranscode: true } : { discard: true }),
      // Capa, letra e nome de quem comprou não vão junto.
      tags: {},
      showWarnings: false,
    })
    if (!conversao.isValid) return null
    await conversao.execute()
    if (alvo.buffer!.byteLength <= LIMITE_TRECHO) return new Blob([alvo.buffer!], { type: mp4 ? 'audio/mp4' : 'audio/webm' })
  }
  return null
}

/** Navegador que não comprime som: os pedaços do próprio arquivo, até onde couber. */
async function copiar(faixa: InputAudioTrack, inicio: number, fim: number): Promise<Blob | null> {
  const mp3 = faixa.codec === 'mp3'
  if (!mp3 && faixa.codec !== 'aac') return null
  const alvo = new BufferTarget()
  const saida = new Output({ format: mp3 ? new Mp3OutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' }), target: alvo })
  const fonte = new EncodedAudioPacketSource(faixa.codec)
  saida.addAudioTrack(fonte)
  await saida.start()
  const leitor = new EncodedPacketSink(faixa)
  const decoderConfig = (await faixa.getDecoderConfig()) ?? undefined
  let pacote = (await leitor.getPacket(inicio)) ?? (await leitor.getFirstPacket())
  const zero = pacote?.timestamp ?? 0
  let bytes = 0
  while (pacote && pacote.timestamp < fim && bytes + pacote.byteLength < LIMITE_TRECHO - SOBRA) {
    bytes += pacote.byteLength
    await fonte.add(pacote.clone({ timestamp: pacote.timestamp - zero }), { decoderConfig })
    pacote = await leitor.getNextPacket(pacote)
  }
  await saida.finalize()
  return bytes && alvo.buffer!.byteLength <= LIMITE_TRECHO ? new Blob([alvo.buffer!], { type: mp3 ? 'audio/mpeg' : 'audio/mp4' }) : null
}

/** Até um minuto da música, a partir de `inicio`, pequeno o bastante para ir com a ficha. */
export async function fazerTrecho(arquivo: Blob, inicio: number): Promise<Blob> {
  using input = new Input({ source: new BlobSource(arquivo), formats: ALL_FORMATS })
  const faixa = await input.getPrimaryAudioTrack().catch(() => null)
  if (!faixa) throw new Error('Este arquivo não tem música que o site consiga ler. Tente em MP3.')
  const fim = Math.min(await faixa.computeDuration(), inicio + SEGUNDOS_TRECHO)
  const trecho = (await recomprimir(input, faixa, inicio, fim).catch((e) => (console.warn('Este navegador não comprimiu a música', e), null))) ?? (await copiar(faixa, inicio, fim))
  if (!trecho) throw new Error('Este navegador não consegue preparar esta música. Tente em MP3 ou em outro aparelho.')
  return trecho
}
