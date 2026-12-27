// Névoa automática: lê o desenho do mapa e propõe as paredes e as passagens. Tudo no aparelho do mestre.
// A conta é de `reconhecer.ts` (o que é parede) e `tracar.ts` (os riscos); aqui fica só a ligação com o navegador.

import type { Parede } from './cena'
import enderecoNumeros from './reconhecedor.bin?url'
import type { Achado } from './reconhecer'
import { tracar, type Risco } from './tracar'

/** Lado maior da imagem na conta: foi com mapas deste tamanho que o reconhecedor aprendeu. */
const LADO = 1280

/** Mapas já lidos: dá para pedir mais ou menos paredes sem ler de novo. */
export interface Leitura {
  /** Lugar dos mapas na hora da leitura (`arrumacao`); se mudar, ela não vale mais. */
  arrumacao: string
  /** Os mapas lidos. */
  mapas: string[]
  /** Riscos nos pontos da mesa. `sensibilidade` de 0 a 1. */
  riscos: (sensibilidade: number) => Risco[]
}

/** O que fazer com os vãos e portas que ele achou. */
export type Passagens = 'fechada' | 'aberta' | 'vao'

export const paredesDosRiscos = (riscos: Risco[], passagens: Passagens, novoId: () => string): Parede[] =>
  riscos.filter((r) => !r.passagem || passagens !== 'vao').map(({ passagem, ...s }) => ({ id: novoId(), ...s, porta: passagem && passagens !== 'vao' ? passagens : null }))

/** Primeiro quadro do vídeo. */
async function quadroDoVideo(blob: Blob): Promise<ImageBitmap> {
  const video = document.createElement('video')
  video.muted = video.playsInline = true
  const url = URL.createObjectURL(blob)
  try {
    await new Promise<void>((ok, erro) => {
      video.onloadeddata = () => ok()
      video.onerror = () => erro(new Error('Este navegador não consegue abrir o vídeo.'))
      video.src = url
      video.load()
    })
    return await createImageBitmap(video)
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

/** `giro` = quartos de volta com que o mapa está na mesa. */
function pontos(bitmap: ImageBitmap, giro: number): { rgba: Uint8ClampedArray; largura: number; altura: number } {
  const f = Math.min(1, LADO / Math.max(bitmap.width, bitmap.height))
  const [largura, altura] = (giro % 2 ? [bitmap.height, bitmap.width] : [bitmap.width, bitmap.height]).map((n) => Math.max(1, Math.round(n * f)))
  const canvas = Object.assign(document.createElement('canvas'), { width: largura, height: altura })
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  // O fundo transparente aparece preto na mesa.
  g.fillStyle = '#000'
  g.fillRect(0, 0, largura, altura)
  g.imageSmoothingQuality = 'high'
  const [l, a] = giro % 2 ? [altura, largura] : [largura, altura]
  g.translate(largura / 2, altura / 2)
  g.rotate((giro * Math.PI) / 2)
  g.drawImage(bitmap, -l / 2, -a / 2, l, a)
  bitmap.close()
  return { rgba: g.getImageData(0, 0, largura, altura).data, largura, altura }
}

/** Lê o mapa e devolve os riscos nos pontos dele. `quadrado` = lado da grade, em pixels da mesa. */
export async function lerMapa(blob: Blob, mapa: { largura: number; altura: number; giro: number; video: boolean }, quadrado: number, andamento?: (n: number) => void): Promise<(sensibilidade: number) => Risco[]> {
  const { rgba, largura, altura } = pontos(await (mapa.video ? quadroDoVideo(blob) : createImageBitmap(blob)), mapa.giro)
  const trabalhador = new Worker(new URL('./reconhecer.worker.ts', import.meta.url), { type: 'module' })
  try {
    const achado = await new Promise<Achado>((ok, erro) => {
      trabalhador.onmessage = ({ data }) => {
        if (data.achado) ok(data.achado)
        else if (data.erro) erro(new Error(data.erro))
        else andamento?.(data.andamento)
      }
      trabalhador.onerror = () => erro(new Error('Este navegador não conseguiu ler o mapa.'))
      trabalhador.postMessage({ rgba, largura, altura, quadrado: (quadrado * largura) / mapa.largura, numeros: new URL(enderecoNumeros, location.href).href }, [rgba.buffer])
    })
    const [ex, ey] = [mapa.largura / largura, mapa.altura / altura]
    return (sensibilidade) => tracar(achado, largura, altura, { sensibilidade, quadrado: quadrado / ex }).map((r) => ({ ...r, x1: r.x1 * ex, y1: r.y1 * ey, x2: r.x2 * ex, y2: r.y2 * ey }))
  } finally {
    trabalhador.terminate()
  }
}
