// O quadro do caso: notas, fotos, pessoas e perguntas presas por fios, como a parede de um investigador. Fica
// no aparelho do mestre; os jogadores recebem só o que está à vista. Puro, testado no Vitest.

import { z } from 'zod'

export const LARGURA_QUADRO = 3200
export const ALTURA_QUADRO = 2000
export const LIMITE_CASOS = 30
export const LIMITE_CARTOES = 200
export const LIMITE_FIOS = 400
export const LETRAS_CARTAO = 600
export const LETRAS_FIO = 60
export const LETRAS_CASO = 80

/** `pergunta` = o que a Ordem quer saber; `resposta` só vale nela. */
export const TIPOS_CARTAO = [
  { chave: 'nota', nome: 'Pista' },
  { chave: 'pessoa', nome: 'Pessoa' },
  { chave: 'lugar', nome: 'Lugar' },
  { chave: 'pergunta', nome: 'Pergunta' },
] as const
export type TipoCartao = (typeof TIPOS_CARTAO)[number]['chave']

const id = z.string().min(1).max(40)
const x = z.number().min(0).max(LARGURA_QUADRO)
const y = z.number().min(0).max(ALTURA_QUADRO)
const tipo = z.enum(TIPOS_CARTAO.map((t) => t.chave) as [TipoCartao, ...TipoCartao[]])
const texto = z.string().max(LETRAS_CARTAO)

const cartao = z.object({
  id,
  tipo,
  titulo: z.string().max(LETRAS_CASO).default(''),
  texto: texto.default(''),
  /** Hash na biblioteca do mestre. */
  imagem: z.string().regex(/^[0-9a-f]{64}$/).nullable().default(null),
  x,
  y,
  /** Só o mestre vê. */
  oculto: z.boolean().default(false),
  /** Pergunta já respondida ou pista já resolvida. */
  feito: z.boolean().default(false),
  /** Quem escreveu; '' = mestre. */
  autor: z.string().max(40).default(''),
})
const fio = z.object({ id, de: id, ate: id, texto: z.string().max(LETRAS_FIO).default('') })

export const casoSchema = z.object({
  id,
  nome: z.string().max(LETRAS_CASO).default('Caso'),
  cartoes: z.array(cartao).max(LIMITE_CARTOES).default([]),
  fios: z.array(fio).max(LIMITE_FIOS).default([]),
})
export type Cartao = z.infer<typeof cartao>
export type Fio = z.infer<typeof fio>
export type Caso = z.infer<typeof casoSchema>

/** Uma mudança no quadro. É também o que o jogador manda ao mestre. */
export const mudancaSchema = z.discriminatedUnion('como', [
  z.object({ como: z.literal('criar'), id, tipo, titulo: z.string().max(LETRAS_CASO), texto, x, y }),
  z.object({ como: z.literal('mover'), id, x, y }),
  z.object({ como: z.literal('escrever'), id, tipo, titulo: z.string().max(LETRAS_CASO), texto }),
  z.object({ como: z.literal('marcar'), id, feito: z.boolean() }),
  z.object({ como: z.literal('apagar'), id }),
  z.object({ como: z.literal('ligar'), id, de: id, ate: id }),
  z.object({ como: z.literal('escreverFio'), id, texto: z.string().max(LETRAS_FIO) }),
  z.object({ como: z.literal('cortar'), id }),
])
export type MudancaQuadro = z.infer<typeof mudancaSchema>

export const novoCaso = (id: string, nome: string): Caso => ({ id, nome: nome.trim().slice(0, LETRAS_CASO) || 'Caso', cartoes: [], fios: [] })

/**
 * Aplica a mudança e devolve o quadro novo, ou null se ela não vale. `quem` = nome do jogador (null = mestre):
 * ele não vê os escondidos, e só apaga o que ele mesmo escreveu.
 */
export function mudarCaso(c: Caso, m: MudancaQuadro, quem: string | null): Caso | null {
  const achar = (id: string) => c.cartoes.find((k) => k.id === id && (quem === null || !k.oculto))
  const trocar = (id: string, novo: Partial<Cartao>): Caso | null => (achar(id) ? { ...c, cartoes: c.cartoes.map((k) => (k.id === id ? { ...k, ...novo } : k)) } : null)
  const trocarFio = (id: string, fios: (f: Fio) => Fio[]): Caso | null => {
    const f = c.fios.find((f) => f.id === id)
    return f && achar(f.de) && achar(f.ate) ? { ...c, fios: c.fios.flatMap((x) => (x === f ? fios(x) : x)) } : null
  }
  if (m.como === 'criar') {
    if (c.cartoes.length >= LIMITE_CARTOES || c.cartoes.some((k) => k.id === m.id)) return null
    const { como: _, ...novo } = m
    return { ...c, cartoes: [...c.cartoes, { ...novo, imagem: null, oculto: false, feito: false, autor: quem ?? '' }] }
  }
  if (m.como === 'mover') {
    // O que foi mexido por último fica por cima.
    const k = achar(m.id)
    return k ? { ...c, cartoes: [...c.cartoes.filter((o) => o !== k), { ...k, x: m.x, y: m.y }] } : null
  }
  if (m.como === 'escrever') return trocar(m.id, { tipo: m.tipo, titulo: m.titulo, texto: m.texto })
  if (m.como === 'marcar') return trocar(m.id, { feito: m.feito })
  if (m.como === 'apagar') {
    const k = achar(m.id)
    if (!k || (quem !== null && k.autor !== quem)) return null
    return { ...c, cartoes: c.cartoes.filter((o) => o !== k), fios: c.fios.filter((f) => f.de !== k.id && f.ate !== k.id) }
  }
  if (m.como === 'ligar') {
    if (m.de === m.ate || !achar(m.de) || !achar(m.ate) || c.fios.length >= LIMITE_FIOS || c.fios.some((f) => f.id === m.id)) return null
    if (c.fios.some((f) => (f.de === m.de && f.ate === m.ate) || (f.de === m.ate && f.ate === m.de))) return null
    return { ...c, fios: [...c.fios, { id: m.id, de: m.de, ate: m.ate, texto: '' }] }
  }
  return trocarFio(m.id, (f) => (m.como === 'cortar' ? [] : [{ ...f, texto: m.texto }]))
}

/** Como o quadro vai para os jogadores: sem os escondidos nem os fios que levam a eles. */
export function casoParaJogadores(c: Caso): Caso {
  const cartoes = c.cartoes.filter((k) => !k.oculto)
  const tem = new Set(cartoes.map((k) => k.id))
  return { ...c, cartoes, fios: c.fios.filter((f) => tem.has(f.de) && tem.has(f.ate)) }
}

/** Largura de um cartão, e o espaço que cada um ocupa numa fileira. */
export const LARGURA_CARTAO = 220
const VAO = { x: LARGURA_CARTAO + 40, y: 220 }

/** O primeiro lugar livre, em fileiras a partir de `perto`. */
export function lugarLivre(c: Caso, perto = { x: 80, y: 80 }): { x: number; y: number } {
  const livre = (p: { x: number; y: number }) => !c.cartoes.some((k) => Math.abs(k.x - p.x) < VAO.x && Math.abs(k.y - p.y) < VAO.y)
  for (let anel = 0; anel < 14; anel++)
    for (let l = -anel; l <= anel; l++)
      for (let k = -anel; k <= anel; k++) {
        if (Math.max(Math.abs(l), Math.abs(k)) !== anel) continue
        const p = { x: perto.x + k * VAO.x, y: perto.y + l * VAO.y }
        if (p.x >= 0 && p.y >= 0 && p.x <= LARGURA_QUADRO - LARGURA_CARTAO && p.y <= ALTURA_QUADRO - 160 && livre(p)) return p
      }
  return { x: Math.max(0, Math.min(LARGURA_QUADRO - LARGURA_CARTAO, perto.x)), y: Math.max(0, Math.min(ALTURA_QUADRO - 160, perto.y)) }
}
