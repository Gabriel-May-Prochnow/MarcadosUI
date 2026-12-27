// Pastas e tamanhos do que o mestre guarda: cenas, mapas, tokens e documentos. Partes puras, testadas no Vitest.

import { LETRAS_PASTA, TOKEN_MAX, TOKEN_MIN } from './cena'

/** O que se guarda em pastas; cada um tem as suas. `imagem` = pista, foto ou documento. */
export type TipoPasta = 'cena' | 'mapa' | 'token' | 'imagem'
export type Pastas = Record<TipoPasta, string[]>

export const semPastas = (): Pastas => ({ cena: [], mapa: [], token: [], imagem: [] })

/** Os três tipos de token. O que não tem tipo (props, o que ainda não foi separado) fica em "Outros". */
export const TIPOS_TOKEN = [
  { id: 'npc', nome: 'NPCs' },
  { id: 'player', nome: 'Players' },
  { id: 'inimigo', nome: 'Inimigos' },
] as const
export type TipoToken = (typeof TIPOS_TOKEN)[number]['id'] | ''
export const SEM_TIPO = 'Outros'

/** Separa o tipo do nome da pasta. Não dá para digitar, então nenhum nome de pasta o tem. */
const SEPARADOR = '\u001f'

/** Como a pasta de um token é guardada: "Mortos" (sem tipo), "inimigo" + separador + "Mortos" ou só o tipo. */
export const pastaDoTipo = (tipo: TipoToken, nome = ''): string => (tipo ? tipo + SEPARADOR + nome : nome)

export function lerPasta(pasta: string): { tipo: TipoToken; nome: string } {
  const [antes, ...resto] = pasta.split(SEPARADOR)
  const tipo = TIPOS_TOKEN.find((t) => t.id === antes)?.id
  return resto.length && tipo ? { tipo, nome: resto.join('') } : { tipo: '', nome: pasta }
}

export const nomeDoTipo = (tipo: TipoToken): string => TIPOS_TOKEN.find((t) => t.id === tipo)?.nome ?? SEM_TIPO

/** Para mostrar: "Inimigos: Mortos", "Inimigos" ou "Mortos". */
export function pastaPorExtenso(pasta: string): string {
  const { tipo, nome } = lerPasta(pasta)
  return tipo ? [nomeDoTipo(tipo), nome].filter(Boolean).join(': ') : nome
}

const comparar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true })

/** Pastas sem repetir e em ordem alfabética; '' e o tipo sozinho não são pastas. */
export function juntarPastas(...listas: (string | undefined)[][]): string[] {
  return [...new Set(listas.flat().filter((p): p is string => !!p && !!lerPasta(p).nome))].sort((a, b) => comparar(lerPasta(a).nome, lerPasta(b).nome))
}

/** Nome pronto para guardar. Se já existe uma pasta igual no mesmo tipo, mudando só maiúsculas ou acentos, é ela que vale. */
export function nomeDePasta(texto: string, existentes: string[]): string {
  const { tipo, nome: digitado } = lerPasta(texto)
  const nome = digitado.trim().replace(/\s+/g, ' ').slice(0, LETRAS_PASTA)
  const igual = existentes.map(lerPasta).find((p) => p.tipo === tipo && p.nome.localeCompare(nome, 'pt-BR', { sensitivity: 'base' }) === 0)
  return pastaDoTipo(tipo, igual?.nome ?? nome)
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
