// Mensagens trocadas direto entre o navegador do mestre e o de cada jogador. Tudo que chega é
// conferido aqui: quem tem o link pode mandar qualquer coisa. Puro, testado no Vitest.

import { z } from 'zod'
import { cenaSchema } from './cena'

const id = z.string().min(1).max(40)
const posicao = z.number().min(-100_000).max(100_000)
const hash = z.string().regex(/^[0-9a-f]{64}$/)
const mover = z.object({ t: z.literal('mover'), id, x: posicao, y: posicao })

const doJogador = z.discriminatedUnion('t', [
  z.object({ t: z.literal('ola'), nome: z.string().trim().min(1).max(40) }),
  mover,
  z.object({ t: z.literal('pedir'), imagem: hash }),
])

const doMestre = z.discriminatedUnion('t', [
  z.object({ t: z.literal('cena'), cena: cenaSchema }),
  mover,
  z.object({ t: z.literal('pessoas'), nomes: z.array(z.string().max(40)).max(50) }),
])

export type MensagemJogador = z.infer<typeof doJogador>
export type MensagemMestre = z.infer<typeof doMestre>

function ler<T>(esquema: z.ZodType<T>, texto: unknown): T | null {
  if (typeof texto !== 'string') return null
  try {
    const r = esquema.safeParse(JSON.parse(texto))
    return r.success ? r.data : null
  } catch {
    return null
  }
}

/** Mensagem vinda de um jogador, ou null se não for válida. */
export const lerDoJogador = (texto: unknown): MensagemJogador | null => ler(doJogador, texto)
/** Mensagem vinda do mestre, ou null se não for válida. */
export const lerDoMestre = (texto: unknown): MensagemMestre | null => ler(doMestre, texto)

// ---------- Imagens em pedaços ----------

/** Pedaço que todos os navegadores aceitam num canal de dados. */
export const TAMANHO_PEDACO = 16 * 1024
export const LIMITE_IMAGEM = 25 * 1024 * 1024
/** Só formatos de foto: nada que possa levar código (SVG, HTML). */
export const TIPOS_IMAGEM = ['image/webp', 'image/png', 'image/jpeg'] as const

const cabecalho = z.object({
  imagem: hash,
  tipo: z.enum(TIPOS_IMAGEM),
  tamanho: z.number().int().min(1).max(LIMITE_IMAGEM),
})
export type Cabecalho = z.infer<typeof cabecalho>

/** Junta os pedaços de cada imagem: um cabeçalho em texto e depois os bytes, uma imagem por vez. */
export class ReceptorImagens {
  private atual: Cabecalho | null = null
  private pedacos: ArrayBuffer[] = []
  private recebido = 0

  constructor(private aoCompletar: (c: Cabecalho, bytes: ArrayBuffer[]) => void) {}

  receber(dado: unknown) {
    if (typeof dado === 'string') {
      this.atual = ler(cabecalho, dado)
      this.pedacos = []
      this.recebido = 0
      return
    }
    if (!(dado instanceof ArrayBuffer) || !this.atual) return
    this.recebido += dado.byteLength
    if (this.recebido > this.atual.tamanho) {
      this.atual = null
      this.pedacos = []
      return
    }
    this.pedacos.push(dado)
    if (this.recebido === this.atual.tamanho) {
      const [c, bytes] = [this.atual, this.pedacos]
      this.atual = null
      this.pedacos = []
      this.aoCompletar(c, bytes)
    }
  }
}
