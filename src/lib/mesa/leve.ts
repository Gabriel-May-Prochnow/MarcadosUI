// Versão leve de um mapa animado, feita no navegador do mestre para chegar rápido aos jogadores: o mesmo
// mapa em vídeo, sem som e com menos peso. Só o mestre baixa este arquivo, e só quando precisa. As contas
// ficam em `pesos.ts`.

import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSource, Conversion, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output, WebMOutputFormat, type VideoCodec } from 'mediabunny'
import { temTransparencia } from './imagemMesa'
import { planoLeve, VALE_A_PENA, type PlanoLeve } from './pesos'

/** O H.264 abre em todo celular, com a ajuda da placa de vídeo; os outros, só onde ele não existe. */
const FORMATOS: VideoCodec[] = ['avc', 'vp9', 'vp8']

async function saida({ largura, altura, taxa }: PlanoLeve) {
  const codec = await getFirstEncodableVideoCodec(FORMATOS, { width: largura, height: altura, bitrate: taxa })
  if (!codec) return null
  const alvo = new BufferTarget()
  const mp4 = codec === 'avc'
  return {
    codec,
    output: new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: alvo }),
    pronto: () => new Blob([alvo.buffer!], { type: mp4 ? 'video/mp4' : 'video/webm' }),
  }
}

async function doVideo(blob: Blob, parar: AbortSignal): Promise<Blob | null> {
  using input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS })
  const faixa = await input.getPrimaryVideoTrack()
  if (!faixa) return null
  const { averagePacketRate } = await faixa.computePacketStats(120)
  const plano = planoLeve({ largura: faixa.displayWidth, altura: faixa.displayHeight, duracao: await faixa.computeDuration(), quadrosPorSegundo: averagePacketRate, bytes: blob.size })
  const para = plano && (await saida(plano))
  if (!para) return null
  const conversao = await Conversion.init({
    input,
    output: para.output,
    video: { width: plano.largura, height: plano.altura, fit: 'fill', codec: para.codec, bitrate: plano.taxa, forceTranscode: true, ...(averagePacketRate > 61 ? { frameRate: 60 } : {}) },
    audio: { discard: true },
    showWarnings: false,
  })
  if (!conversao.isValid) return null
  parar.addEventListener('abort', () => void conversao.cancel(), { once: true })
  await conversao.execute()
  return para.pronto()
}

/** GIF, WebP ou PNG animado: quadro por quadro. */
async function daImagem(blob: Blob, parar: AbortSignal): Promise<Blob | null> {
  if (typeof ImageDecoder === 'undefined' || !(await ImageDecoder.isTypeSupported(blob.type))) return null
  // O vídeo não tem partes transparentes: o que aparece embaixo do mapa sumiria.
  if (await temTransparencia(blob)) return null
  const leitor = new ImageDecoder({ data: blob.stream(), type: blob.type })
  try {
    await leitor.completed
    const quadros = leitor.tracks.selectedTrack?.frameCount ?? 0
    if (quadros < 2) return null
    const ler = async (i: number) => (await leitor.decode({ frameIndex: i })).image
    const primeiro = await ler(0)
    // Sem duração marcada, os navegadores mostram cada quadro por um décimo de segundo.
    const tempo = (q: VideoFrame) => (q.duration ? q.duration / 1_000_000 : 0.1)
    const plano = planoLeve({ largura: primeiro.displayWidth, altura: primeiro.displayHeight, duracao: tempo(primeiro) * quadros, quadrosPorSegundo: 1 / tempo(primeiro), bytes: blob.size })
    primeiro.close()
    const para = plano && (await saida(plano))
    if (!para) return null
    const tela = new OffscreenCanvas(plano.largura, plano.altura)
    const g = tela.getContext('2d', { alpha: false })!
    const fonte = new CanvasSource(tela, { codec: para.codec, bitrate: plano.taxa })
    para.output.addVideoTrack(fonte)
    await para.output.start()
    let quando = 0
    for (let i = 0; i < quadros; i++) {
      parar.throwIfAborted()
      const quadro = await ler(i)
      g.drawImage(quadro, 0, 0, plano.largura, plano.altura)
      const dura = tempo(quadro)
      quadro.close()
      await fonte.add(quando, dura)
      quando += dura
    }
    await para.output.finalize()
    return para.pronto()
  } finally {
    leitor.close()
  }
}

/** O mapa animado em versão leve; null = o original já é leve ou este navegador não consegue. */
export async function fazerLeve(blob: Blob, parar: AbortSignal): Promise<Blob | null> {
  if (typeof VideoEncoder === 'undefined') return null
  const leve = await (blob.type.startsWith('video/') ? doVideo(blob, parar) : daImagem(blob, parar))
  return leve && leve.size <= blob.size * VALE_A_PENA ? leve : null
}
