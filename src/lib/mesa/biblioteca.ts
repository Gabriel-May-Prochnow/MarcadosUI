// Pastas e tamanhos do que o mestre guarda: cenas, mapas e tokens. Partes puras, testadas no Vitest.

import { TOKEN_MAX, TOKEN_MIN } from './cena'

/** O que se guarda em pastas; cada um tem as suas. */
export type TipoPasta = 'cena' | 'mapa' | 'token'
export type Pastas = Record<TipoPasta, string[]>

export const LETRAS_PASTA = 60
export const semPastas = (): Pastas => ({ cena: [], mapa: [], token: [] })

const comparar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true })

/** Pastas sem repetir e em ordem alfabética; '' não é pasta. */
export function juntarPastas(...listas: (string | undefined)[][]): string[] {
  return [...new Set(listas.flat().filter((p): p is string => !!p))].sort(comparar)
}

/** Nome pronto para guardar. Se já existe uma pasta igual, mudando só maiúsculas ou acentos, é ela que vale. */
export function nomeDePasta(texto: string, existentes: string[]): string {
  const nome = texto.trim().replace(/\s+/g, ' ').slice(0, LETRAS_PASTA)
  return existentes.find((p) => p.localeCompare(nome, 'pt-BR', { sensitivity: 'base' }) === 0) ?? nome
}

/** O que se arrasta da biblioteca para o mapa. */
export const ARRASTO = 'application/x-mesa-token'

/** Tamanhos de token oferecidos na lista, em quadrados. */
export const TAMANHOS = [0.5, 1, 2, 3, 4]

export function nomeDoTamanho(lado: number): string {
  if (lado === 0.5) return '½'
  const n = lado.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return `${n} × ${n}`
}

/** Tamanho digitado ("1,5"), ou null se não servir. */
export function lerTamanho(texto: string): number | null {
  const n = Number(texto.trim().replace(',', '.'))
  return texto.trim() && Number.isFinite(n) && n >= TOKEN_MIN && n <= TOKEN_MAX ? n : null
}
