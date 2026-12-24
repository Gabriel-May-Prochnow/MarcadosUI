// Mesa virtual: a cena (mapa, grade e tokens). Partes puras, testadas no Vitest.
// A cena fica no aparelho do mestre (`armazenamentoMesa.ts`) e vai direto para os jogadores
// (`conexao.ts`); nada dela passa pelo Firestore. Posições em pixels do mapa, no centro do token.

import { z } from 'zod'

export const LIMITE_TOKENS = 200
/** Tabuleiro usado enquanto não há mapa. */
export const TABULEIRO_VAZIO = { largura: 2100, altura: 1400 }

const hash = z.string().regex(/^[0-9a-f]{64}$/)
const posicao = z.number().min(-100_000).max(100_000)

export const tokenSchema = z.object({
  id: z.string().min(1).max(40),
  nome: z.string().max(60),
  /** Hash da imagem; null = círculo colorido com as iniciais. */
  imagem: hash.nullable(),
  cor: z.string().regex(/^#[0-9a-f]{6}$/i),
  x: posicao,
  y: posicao,
  /** Lado do token, em quadrados da grade. */
  tamanho: z.number().min(0.5).max(10),
  jogadorMove: z.boolean(),
})

export const cenaSchema = z.object({
  mapa: z
    .object({
      imagem: hash,
      largura: z.number().int().min(1).max(20_000),
      altura: z.number().int().min(1).max(20_000),
    })
    .nullable(),
  grade: z.object({
    visivel: z.boolean(),
    encaixar: z.boolean(),
    /** Lado do quadrado, em pixels do mapa. */
    tamanho: z.number().min(10).max(1000),
  }),
  tokens: z.array(tokenSchema).max(LIMITE_TOKENS),
})

export type Token = z.infer<typeof tokenSchema>
export type Cena = z.infer<typeof cenaSchema>

export function cenaVazia(): Cena {
  return { mapa: null, grade: { visivel: true, encaixar: true, tamanho: 70 }, tokens: [] }
}

export function dimensoes(cena: Cena): { largura: number; altura: number } {
  return cena.mapa ?? TABULEIRO_VAZIO
}

/** Hashes de todas as imagens usadas na cena, sem repetir; o mapa vem primeiro. */
export function imagensDaCena(cena: Cena): string[] {
  const lista = [cena.mapa?.imagem, ...cena.tokens.map((t) => t.imagem)]
  return [...new Set(lista.filter((h): h is string => !!h))]
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** Mantém o centro do token dentro do mapa. */
export function dentroDoMapa(cena: Cena, x: number, y: number): { x: number; y: number } {
  const { largura, altura } = dimensoes(cena)
  return { x: limitar(x, 0, largura), y: limitar(y, 0, altura) }
}

/** Encaixa um eixo: tokens de lado ímpar (ou menor que 1) no meio do quadrado, de lado par na linha. */
function encaixarEixo(valor: number, tamanho: number, lado: number, limite: number): number {
  const desvio = Math.max(1, Math.round(lado)) % 2 === 1 ? tamanho / 2 : 0
  let n = Math.round((valor - desvio) / tamanho)
  // Na beirada, volta para o último ponto que ainda cai dentro do mapa.
  while (n * tamanho + desvio > limite && n > 0) n--
  return Math.max(0, n) * tamanho + desvio
}

/** Onde o token fica ao ser solto: dentro do mapa e, se ligado, encaixado na grade. */
export function posicaoFinal(cena: Cena, token: Pick<Token, 'tamanho'>, x: number, y: number): { x: number; y: number } {
  const p = dentroDoMapa(cena, x, y)
  if (!cena.grade.encaixar) return p
  const { largura, altura } = dimensoes(cena)
  return dentroDoMapa(
    cena,
    encaixarEixo(p.x, cena.grade.tamanho, token.tamanho, largura),
    encaixarEixo(p.y, cena.grade.tamanho, token.tamanho, altura),
  )
}

/** Quadrado inicial para um mapa novo: cerca de 30 quadrados no lado maior. */
export function tamanhoGradeInicial(largura: number, altura: number): number {
  return Math.round(limitar(Math.max(largura, altura) / 30, 10, 1000))
}

export function iniciais(nome: string): string {
  const palavras = nome.trim().split(/\s+/).filter(Boolean)
  if (!palavras.length) return '?'
  const letras = palavras.length === 1 ? [palavras[0][0]] : [palavras[0][0], palavras[palavras.length - 1][0]]
  return letras.join('').toUpperCase()
}

const CORES = ['#2fbfa5', '#e5484d', '#f5a524', '#3fa7d6', '#8bc34a', '#d96fb0', '#c98b5a', '#8f9bb3']

/** Cor de um token novo: a menos usada na cena. */
export function proximaCor(cena: Cena): string {
  const usos = (cor: string) => cena.tokens.filter((t) => t.cor === cor).length
  return CORES.reduce((melhor, cor) => (usos(cor) < usos(melhor) ? cor : melhor))
}
