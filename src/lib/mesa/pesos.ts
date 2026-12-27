// Quanto um mapa animado precisa pesar para chegar rápido aos jogadores. Puro, testado no Vitest; quem
// converte é `leve.ts`.

/** Abaixo disto o arquivo original já chega depressa. */
const LEVE_O_BASTANTE = 3 * 1024 * 1024
/** Só vale trocar o arquivo se a versão leve tiver no máximo esta parte do peso. */
export const VALE_A_PENA = 0.7
/** Peso que se tenta não passar, por mais longo que seja o vídeo. */
const PESO_ALVO = 20 * 1024 * 1024
/** Menos que isto por segundo, a imagem se desmancha. */
const MINIMO_POR_SEGUNDO = 1_200_000
const MAXIMO_POR_SEGUNDO = 8_000_000
/** Bits para cada ponto de cada quadro: mapas têm muita parte parada. */
const POR_PONTO = 0.08
/** Mais pontos que isto, o celular engasga e o arquivo pesa sem aparecer na tela. */
const PONTOS = 2560 * 1440
const LADO = 2560

export interface Animacao {
  largura: number
  altura: number
  /** Em segundos. */
  duracao: number
  quadrosPorSegundo: number
  bytes: number
}

export interface PlanoLeve {
  largura: number
  altura: number
  /** Bits por segundo. */
  taxa: number
}

/** Tamanho e taxa da versão leve, ou null se o original já serve. */
export function planoLeve(a: Animacao): PlanoLeve | null {
  if (a.bytes <= LEVE_O_BASTANTE || !(a.duracao > 0)) return null
  const escala = Math.min(1, LADO / Math.max(a.largura, a.altura), Math.sqrt(PONTOS / (a.largura * a.altura)))
  // Os vídeos só aceitam lados pares.
  const par = (n: number) => Math.max(2, Math.round((n * escala) / 2) * 2)
  const [largura, altura] = [par(a.largura), par(a.altura)]
  const quadros = Math.min(60, Math.max(1, a.quadrosPorSegundo))
  const pedida = Math.min(largura * altura * quadros * POR_PONTO, MAXIMO_POR_SEGUNDO, (PESO_ALVO * 8) / a.duracao)
  const taxa = Math.round(Math.max(MINIMO_POR_SEGUNDO, pedida))
  return (taxa * a.duracao) / 8 <= a.bytes * VALE_A_PENA ? { largura, altura, taxa } : null
}
