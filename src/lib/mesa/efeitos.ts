// Áreas de efeito: círculo, cone e linha. (x, y) é a origem e (x2, y2) o alcance. Puro, testado no Vitest.

import { centroHexagono, type Cena, type Efeito, type Token } from './cena'
import { achatamento, deCasas, emCasas, noChao } from './chao'

export type Forma = Pick<Efeito, 'tipo' | 'x' | 'y' | 'x2' | 'y2'>
type Ponto = { x: number; y: number }

export const NOMES_EFEITOS: Record<Efeito['tipo'], string> = { circulo: 'Círculo', cone: 'Cone', linha: 'Linha' }

/** Raio do círculo ou comprimento do cone e da linha, em metros. */
export function metrosDoEfeito(cena: Cena, e: Forma): number {
  return (noChao(cena.grade, e.x2 - e.x, e.y2 - e.y) / cena.grade.tamanho) * cena.grade.metros
}

/** Muda o alcance mantendo a origem e a direção. */
export function comMetros<T extends Forma>(cena: Cena, e: T, metros: number): T {
  const atual = noChao(cena.grade, e.x2 - e.x, e.y2 - e.y)
  // O teto mantém a ponta dentro do que a cena aceita.
  const novo = Math.min(75_000, (metros / cena.grade.metros) * cena.grade.tamanho)
  const [dx, dy] = atual > 0 ? [(e.x2 - e.x) / atual, (e.y2 - e.y) / atual] : [1, 0]
  return { ...e, x2: e.x + dx * novo, y2: e.y + dy * novo }
}

/**
 * Área feita ao arrastar. Com o encaixe, a origem vai para um canto, meio de lado ou centro de quadrado
 * e o alcance fica em quadrados inteiros.
 */
export function efeitoArrastado(cena: Cena, tipo: Efeito['tipo'], de: Ponto, ate: Ponto, encaixar = cena.grade.encaixar): Forma {
  if (!encaixar) return { tipo, x: de.x, y: de.y, x2: ate.x, y2: ate.y }
  const { tamanho, x: gx, y: gy, metros } = cena.grade
  const naGrade = () => {
    const { i, j } = emCasas(cena.grade, de.x - gx, de.y - gy)
    const p = deCasas(cena.grade, Math.round(i * 2) / 2, Math.round(j * 2) / 2)
    return { x: p.x + gx, y: p.y + gy }
  }
  const { x, y } = cena.grade.tipo === 'hexagonal' ? centroHexagono(cena, de.x, de.y) : naGrade()
  const quadrados = Math.max(1, Math.round(noChao(cena.grade, ate.x - x, ate.y - y) / tamanho))
  return comMetros(cena, { tipo, x, y, x2: ate.x, y2: ate.y }, quadrados * metros)
}

/** A mesma área com a origem em outro lugar. */
export function efeitoLevado<T extends Forma>(cena: Cena, e: T, para: Ponto, encaixar = cena.grade.encaixar): T {
  const [dx, dy] = [e.x2 - e.x, e.y2 - e.y]
  const { x, y } = efeitoArrastado(cena, e.tipo, para, { x: para.x + dx, y: para.y + dy }, encaixar)
  return { ...e, x, y, x2: x + dx, y2: y + dy }
}

/** A forma nas medidas do chão: na grade isométrica, com a altura esticada de volta. */
function esticada(cena: Cena, { tipo, x, y, x2, y2 }: Forma): Forma {
  const k = achatamento(cena.grade)
  return { tipo, x, y: y * k, x2, y2: y2 * k }
}

/** Cantos, no chão, do cone (largura igual à distância da origem) e da linha (um quadrado de largura). */
function cantos(cena: Cena, forma: Forma): Ponto[] {
  const { tipo, x, y, x2, y2 } = esticada(cena, forma)
  const [dx, dy] = [x2 - x, y2 - y]
  if (tipo === 'cone') return [{ x, y }, { x: x2 - dy / 2, y: y2 + dx / 2 }, { x: x2 + dy / 2, y: y2 - dx / 2 }]
  const f = cena.grade.tamanho / 2 / (Math.hypot(dx, dy) || 1)
  const [lx, ly] = [-dy * f, dx * f]
  return [{ x: x + lx, y: y + ly }, { x: x2 + lx, y: y2 + ly }, { x: x2 - lx, y: y2 - ly }, { x: x - lx, y: y - ly }]
}

/** Só encostar na borda não conta, como no alcance dos ataques. */
const FOLGA = 0.01

/** Do ponto ao polígono convexo; 0 = dentro. */
function distancia(p: Ponto, poligono: Ponto[]): number {
  let menor = Infinity
  const lados = poligono.map((a, i) => {
    const b = poligono[(i + 1) % poligono.length]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    menor = Math.min(menor, Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y))
    return Math.sign(dx * (p.y - a.y) - dy * (p.x - a.x))
  })
  return lados.every((s) => s >= 0) || lados.every((s) => s <= 0) ? 0 : menor
}

/** Tokens com alguma parte dentro da área. Objeto do cenário só conta se tiver PV. */
export function naArea(cena: Cena, e: Forma): Token[] {
  const lado = cena.grade.tamanho
  const k = achatamento(cena.grade)
  const raio = noChao(cena.grade, e.x2 - e.x, e.y2 - e.y)
  const poligono = e.tipo === 'circulo' ? null : cantos(cena, e)
  return cena.tokens.filter((t) => (!t.objeto || t.pv) && (poligono ? distancia({ x: t.x, y: t.y * k }, poligono) : noChao(cena.grade, t.x - e.x, t.y - e.y) - raio) < (t.tamanho / 2 - FOLGA) * lado)
}

/** Caminho SVG. */
export function desenhoDoEfeito(cena: Cena, e: Forma): string {
  const { x, y, x2, y2 } = e
  const [dx, dy] = [x2 - x, y2 - y]
  const k = achatamento(cena.grade)
  const n = (v: number) => Math.round(v * 100) / 100
  if (e.tipo === 'circulo') {
    const r = n(noChao(cena.grade, dx, dy))
    const alto = n(r / k)
    return `M${n(x - r)} ${n(y)} a${r} ${alto} 0 1 0 ${2 * r} 0 a${r} ${alto} 0 1 0 ${-2 * r} 0Z`
  }
  return `M${cantos(cena, e).map((p) => `${n(p.x)} ${n(p.y / k)}`).join(' L')}Z`
}
