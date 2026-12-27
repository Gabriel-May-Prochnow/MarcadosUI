// O chão da cena. Na grade isométrica o mapa é visto de lado: a altura na tela aparece encolhida e as casas
// viram losangos. Esticada de volta (vezes `achatamento`), a cena tem as medidas de um mapa visto de cima, com
// as casas giradas 45 graus. Puro, testado no Vitest.

import type { Cena } from './cena'

export type Grade = Pick<Cena['grade'], 'tipo' | 'tamanho' | 'x' | 'y'>
type Ponto = { x: number; y: number }

/** Quantas vezes a altura do chão aparece encolhida; 1 = mapa visto de cima. */
export function achatamento(grade: Pick<Grade, 'tipo'>): number {
  return grade.tipo === 'isometrica' ? Math.sqrt(3) : grade.tipo === 'dimetrica' ? 2 : 1
}

export const ehIsometrica = (grade: Pick<Grade, 'tipo'>): boolean => achatamento(grade) !== 1

/** Distância no chão entre dois pontos separados por `dx` e `dy` no mapa, na medida de `grade.tamanho`. */
export const noChao = (grade: Pick<Grade, 'tipo'>, dx: number, dy: number): number => Math.hypot(dx, dy * achatamento(grade))

/** Largura e altura do losango de uma casa, em pixels do mapa. */
export function losangoDe(grade: Pick<Grade, 'tipo' | 'tamanho'>): { largura: number; altura: number } {
  const largura = grade.tamanho * Math.SQRT2
  return { largura, altura: largura / achatamento(grade) }
}

/** Um deslocamento no mapa, em casas. Nos losangos, `i` desce para a direita e `j` desce para a esquerda. */
export function emCasas(grade: Pick<Grade, 'tipo' | 'tamanho'>, dx: number, dy: number): { i: number; j: number } {
  if (!ehIsometrica(grade)) return { i: dx / grade.tamanho, j: dy / grade.tamanho }
  const { largura, altura } = losangoDe(grade)
  return { i: dy / altura + dx / largura, j: dy / altura - dx / largura }
}

/** O contrário de `emCasas`. */
export function deCasas(grade: Pick<Grade, 'tipo' | 'tamanho'>, i: number, j: number): Ponto {
  if (!ehIsometrica(grade)) return { x: i * grade.tamanho, y: j * grade.tamanho }
  const { largura, altura } = losangoDe(grade)
  return { x: ((i - j) * largura) / 2, y: ((i + j) * altura) / 2 }
}

/** Cantos do "retângulo" que acompanha os losangos, com `a` e `b` em pontas opostas. */
export function cantosNoChao(grade: Pick<Grade, 'tipo' | 'tamanho'>, a: Ponto, b: Ponto): Ponto[] {
  const { i, j } = emCasas(grade, b.x - a.x, b.y - a.y)
  const [p, q] = [deCasas(grade, i, 0), deCasas(grade, 0, j)]
  return [a, { x: a.x + p.x, y: a.y + p.y }, b, { x: a.x + q.x, y: a.y + q.y }]
}

/** Casa em que o meio do token cai: o centro de um losango (lado ímpar) ou um cruzamento (lado par), dentro do mapa. */
export function encaixarNoLosango(grade: Grade, p: Ponto, lado: number, mapa: { largura: number; altura: number }): Ponto {
  const desvio = Math.max(1, Math.round(lado)) % 2 === 1 ? 0.5 : 0
  const c = emCasas(grade, p.x - grade.x, p.y - grade.y)
  const [i0, j0] = [Math.round(c.i - desvio), Math.round(c.j - desvio)]
  let melhor = p
  let menor = Infinity
  // Na beirada, a casa mais perto pode ter o meio fora do mapa: procura também nas vizinhas.
  for (let i = i0 - 2; i <= i0 + 2; i++) {
    for (let j = j0 - 2; j <= j0 + 2; j++) {
      const d = deCasas(grade, i + desvio, j + desvio)
      const q = { x: grade.x + d.x, y: grade.y + d.y }
      const longe = noChao(grade, q.x - p.x, q.y - p.y)
      if (q.x >= 0 && q.y >= 0 && q.x <= mapa.largura && q.y <= mapa.altura && longe < menor) [melhor, menor] = [q, longe]
    }
  }
  return melhor
}
