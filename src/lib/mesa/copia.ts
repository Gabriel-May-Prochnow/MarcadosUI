// Cópia de segurança da mesa num arquivo só: um índice em JSON e, depois dele, os bytes das imagens.
//   "MARCADOS-MESA-1\n" | tamanho do índice (4 bytes) | índice | imagens em sequência

import { z } from 'zod'
import type { ImagemSalva } from './armazenamentoMesa'
import { cenaSchema, imagensDaCena, LIMITE_MODELOS, tokenSchema, type Cena, type Token } from './cena'
import { LETRAS_DIARIO, LIMITE_VIDEO, TIPOS_IMAGEM, TIPOS_VIDEO } from './protocolo'

const MARCA = 'MARCADOS-MESA-1\n'

const indice = z.object({
  diario: z.string().max(LETRAS_DIARIO).default(''),
  notas: z.string().max(LETRAS_DIARIO).default(''),
  modelos: z.array(tokenSchema).max(LIMITE_MODELOS).default([]),
  cenas: z.array(z.object({ /** Para os pinos que levam a outra cena. */ id: z.string().max(40).optional(), nome: z.string().max(80), cena: cenaSchema })).max(200),
  imagens: z
    .array(
      z.object({
        hash: z.string().regex(/^[0-9a-f]{64}$/),
        nome: z.string().max(80),
        tipo: z.enum(['mapa', 'token', 'imagem']),
        video: z.boolean().optional(),
        largura: z.number().int().min(1),
        altura: z.number().int().min(1),
        formato: z.enum([...TIPOS_IMAGEM, ...TIPOS_VIDEO]),
        tamanho: z.number().int().min(1).max(LIMITE_VIDEO),
      }),
    )
    .max(5000),
})

export interface ConteudoCopia {
  diario?: string
  notas?: string
  modelos?: Token[]
  cenas: { id?: string; nome: string; cena: Cena }[]
  imagens: ImagemSalva[]
}

export function montarCopia({ cenas, imagens, diario = '', notas = '', modelos = [] }: ConteudoCopia): Blob {
  const dados = {
    diario,
    notas,
    modelos,
    cenas,
    imagens: imagens.map(({ blob, ...i }) => ({ ...i, formato: blob.type, tamanho: blob.size })),
  }
  const texto = new TextEncoder().encode(JSON.stringify(dados))
  const tamanho = new DataView(new ArrayBuffer(4))
  tamanho.setUint32(0, texto.byteLength)
  return new Blob([MARCA, tamanho.buffer, texto, ...imagens.map((i) => i.blob)], { type: 'application/octet-stream' })
}

export async function lerCopia(arquivo: Blob): Promise<ConteudoCopia> {
  const invalido = () => new Error('Este arquivo não é uma cópia da mesa ou está incompleto.')
  const inicio = MARCA.length + 4
  const cabeca = await arquivo.slice(0, inicio).arrayBuffer()
  if (cabeca.byteLength < inicio || new TextDecoder().decode(cabeca.slice(0, MARCA.length)) !== MARCA) throw invalido()
  let posicao = inicio + new DataView(cabeca).getUint32(MARCA.length)
  let lido
  try {
    lido = indice.parse(JSON.parse(await arquivo.slice(inicio, posicao).text()))
  } catch {
    throw invalido()
  }
  const imagens = lido.imagens.map(({ formato, tamanho, ...i }) => {
    const blob = arquivo.slice(posicao, posicao + tamanho, formato)
    posicao += tamanho
    return { ...i, blob }
  })
  const tem = new Set(imagens.map((i) => i.hash))
  if (posicao !== arquivo.size || [...lido.cenas.flatMap((c) => imagensDaCena(c.cena)), ...lido.modelos.flatMap((t) => t.imagem ?? [])].some((h) => !tem.has(h))) throw invalido()
  return { cenas: lido.cenas, imagens, diario: lido.diario, notas: lido.notas, modelos: lido.modelos }
}
