// Cópia de segurança da mesa num arquivo só: um índice em JSON e, depois dele, os bytes das imagens.
//   "MARCADOS-MESA-1\n" | tamanho do índice (4 bytes) | índice | imagens em sequência

import { z } from 'zod'
import type { ImagemSalva } from './armazenamentoMesa'
import { semPastas, type Pastas } from './biblioteca'
import { casoSchema, type Caso } from './casos'
import { consertar, LETRAS_PASTA_TIPO, lerCena, modeloSchema, TOKEN_MAX, TOKEN_MIN, type Cena, type Modelo, type TipoLuz } from './cena'
import { lerTipos } from './luzes'
import { lerListas, type ListaMusica } from './musica'
import { LETRAS_DIARIO, LIMITE_PISTAS, LIMITE_VIDEO, TIPO_GIF, TIPOS_IMAGEM, TIPOS_SOM, TIPOS_VIDEO } from './protocolo'

const MARCA = 'MARCADOS-MESA-1\n'

const nomePasta = z.string().max(LETRAS_PASTA_TIPO)
const nomesPastas = z.array(nomePasta).max(5000).default([])

const indice = z.object({
  pastas: z.object({ cena: nomesPastas, mapa: nomesPastas, token: nomesPastas, imagem: nomesPastas }).default(semPastas),
  diario: z.string().max(LETRAS_DIARIO).default(''),
  notas: z.string().max(LETRAS_DIARIO).default(''),
  pistas: z.array(z.string().regex(/^[0-9a-f]{64}$/)).max(LIMITE_PISTAS).default([]),
  modelos: z.array(z.unknown()).default([]),
  casos: z.array(z.unknown()).default([]),
  tiposDeLuz: z.array(z.unknown()).optional(),
  cenas: z.array(z.object({ /** Para os pinos que levam a outra cena. */ id: z.string().max(40).optional(), nome: z.string().max(80), pasta: z.string().max(60).optional(), musica: z.string().max(40).optional(), cena: z.unknown() })).max(5000),
  listas: z.array(z.unknown()).default([]),
  musicaCombate: z.string().max(40).optional(),
  imagens: z
    .array(
      z.object({
        hash: z.string().regex(/^[0-9a-f]{64}$/),
        nome: z.string().max(80),
        tipo: z.enum(['mapa', 'token', 'imagem', 'som']),
        tambem: z.array(z.enum(['mapa', 'token', 'imagem', 'som'])).max(3).optional(),
        video: z.boolean().optional(),
        animada: z.boolean().optional(),
        duracao: z.number().min(0).optional(),
        pastas: z.object({ mapa: nomePasta.optional(), token: nomePasta.optional(), imagem: nomePasta.optional() }).optional(),
        lado: z.number().min(TOKEN_MIN).max(TOKEN_MAX).optional(),
        largura: z.number().int().min(1),
        altura: z.number().int().min(1),
        formato: z.enum([...TIPOS_IMAGEM, TIPO_GIF, ...TIPOS_VIDEO, ...TIPOS_SOM]),
        tamanho: z.number().int().min(1).max(LIMITE_VIDEO),
      }),
    )
    .max(5000),
})

export interface ConteudoCopia {
  diario?: string
  notas?: string
  /** Imagens que os jogadores podem rever. */
  pistas?: string[]
  modelos?: Modelo[]
  /** Quadros dos casos. */
  casos?: Caso[]
  /** Tipos de luz que o mestre mudou; sem isto, os prontos. */
  tiposDeLuz?: TipoLuz[]
  pastas?: Pastas
  /** Listas de músicas e a do combate. */
  listas?: ListaMusica[]
  musicaCombate?: string
  cenas: { id?: string; nome: string; pasta?: string; musica?: string; cena: Cena }[]
  imagens: ImagemSalva[]
}

export function montarCopia({ cenas, imagens, diario = '', notas = '', pistas = [], modelos = [], casos = [], tiposDeLuz, pastas = semPastas(), listas = [], musicaCombate }: ConteudoCopia): Blob {
  const dados = {
    pastas,
    diario,
    notas,
    pistas,
    modelos,
    casos,
    tiposDeLuz,
    listas,
    musicaCombate,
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
  // Imagem que já faltava quando a cópia foi feita não impede de abrir o resto.
  if (posicao !== arquivo.size) throw invalido()
  const cenas = lido.cenas.map((c) => ({ ...c, cena: lerCena(c.cena).cena }))
  return { cenas, imagens, diario: lido.diario, notas: lido.notas, pistas: lido.pistas, pastas: lido.pastas, modelos: lido.modelos.flatMap((t) => consertar(modeloSchema, t) ?? []), casos: lido.casos.flatMap((c) => casoSchema.safeParse(c).data ?? []), tiposDeLuz: lido.tiposDeLuz && lerTipos(lido.tiposDeLuz), listas: lerListas(lido.listas), musicaCombate: lido.musicaCombate }
}

const DIA = 86_400_000

/** Hora de lembrar o mestre de guardar uma cópia? `desde` = quando a mesa ganhou a primeira cena. */
export function precisaDeCopia({ desde, copiaEm, adiadaEm }: { desde: string; copiaEm?: string; adiadaEm?: string }, agora = new Date()): boolean {
  const dias = (quando: string) => (agora.getTime() - Date.parse(quando)) / DIA
  if (adiadaEm && dias(adiadaEm) < 2) return false
  return copiaEm ? dias(copiaEm) >= 5 : dias(desde) >= 1
}
