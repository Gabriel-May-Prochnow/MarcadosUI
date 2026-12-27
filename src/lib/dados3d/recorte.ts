// Como a imagem da pessoa se encaixa em cada dado e o recorte que ela faz: contas puras, testadas no Vitest.
// O recorte é um quadrado com lados de 0 a 1 (y para baixo); cada dado usa dele a parte que cabe na forma da face.

import { escalar, menos, NUMERACOES, soma, solido, tamanho, unitario, vetorial, vezes, type Face, type Matriz, type Numeracao, type Vetor } from './solidos'

export type ModoDaImagem = 'faces' | 'inteiro'
export type Ponto = [x: number, y: number]

/** Lado do número em relação ao raio de dentro da face. */
const LETRA: Record<Numeracao, number> = { d4: 1.15, d6: 1.75, d8: 1.75, d10: 1.65, dezena: 1.65, d12: 1.75, d20: 1.95, d2: 1.75, d3: 1.75 }

/** Quanto da imagem cabe em 1 de distância, com ela no dado inteiro. */
export const NO_DADO = 0.42

const raioDaFace = (f: Face) => Math.min(...f.cantos.map((c, i) => tamanho(vetorial(menos(f.centro, c), unitario(menos(f.cantos[(i + 1) % f.cantos.length], c))))))

/** Onde fica, para onde aponta e que tamanho tem o número lido deste canto da face (no d4, um por ponta). */
export function lugarDoNumero(numeracao: Numeracao, qual: number, canto: number) {
  const { forma, rotulos } = NUMERACOES[numeracao]
  const { faces } = solido(forma)
  const f = faces[qual]
  const raio = raioDaFace(f)
  const lado = raio * LETRA[numeracao]
  if (forma !== 'd4') return { rotulo: rotulos[qual], centro: f.centro, alto: f.altos[0], lado, altura: lado }
  const ponta = f.cantos[canto]
  const oposta = faces.findIndex((o) => o.cantos.every((c) => tamanho(menos(c, ponta)) > 1e-6))
  // Visto de cima, o lado do d4 aparece bem inclinado: o número esticado parece normal.
  return { rotulo: rotulos[oposta], centro: soma(f.centro, vezes(f.altos[canto], raio * 0.72)), alto: f.altos[canto], lado, altura: lado * 1.9 }
}

/** Giro que põe esta face de frente, com o número em pé. */
export function deFrente(f: Face): Matriz {
  return [vetorial(f.altos[0], f.normal), f.altos[0], f.normal]
}

/** De onde a imagem cobre o dado inteiro: de frente para o maior número, que é o que aparece ao tirá-lo. */
export function olhar(numeracao: Numeracao): Matriz {
  const { forma } = NUMERACOES[numeracao]
  const [direita, alto, frente] = deFrente(solido(forma).faces.at(-1)!)
  // No d4 a face que vale fica embaixo: quem aparece é a ponta.
  return forma === 'd4' ? [vezes(direita, -1), alto, vezes(frente, -1)] : [direita, alto, frente]
}

/** A parte da face com um só número, medida em lados do número, com ele em [0, 0] e y para baixo. */
function pedacoDaFace(numeracao: Numeracao): Ponto[] {
  const { faces } = solido(NUMERACOES[numeracao].forma)
  const f = faces.at(-1)!
  const n = lugarDoNumero(numeracao, faces.length - 1, 0)
  const direita = vetorial(n.alto, f.normal)
  const meio = (a: number, b: number) => vezes(soma(f.cantos[a], f.cantos[b]), 0.5)
  // No d4 há um número, e a imagem se repete, em volta de cada ponta.
  return (numeracao === 'd4' ? [f.centro, meio(2, 0), f.cantos[0], meio(0, 1)] : f.cantos).map((v) => {
    const d = menos(v, n.centro)
    return [escalar(d, direita) / n.lado, -escalar(d, n.alto) / n.altura]
  })
}

const prontos = new Map<Numeracao, { escala: number; desce: number }>()
/** Quanto da imagem cabe num lado do número e quanto o número fica abaixo do meio dela, para a face inteira caber. */
export function naFace(numeracao: Numeracao) {
  let p = prontos.get(numeracao)
  if (!p) {
    const pedaco = pedacoDaFace(numeracao)
    const ys = pedaco.map(([, y]) => y)
    const [cima, baixo] = [Math.min(...ys), Math.max(...ys)]
    const escala = Math.min(0.47, 0.98 / Math.max(baixo - cima, 2 * Math.max(...pedaco.map(([x]) => Math.abs(x)))))
    p = { escala, desce: Math.max(-0.49 - cima * escala, Math.min(0.49 - baixo * escala, 0)) }
    prontos.set(numeracao, p)
  }
  return p
}

/** O contorno do que aparece do recorte neste dado e, com a imagem no dado inteiro, cada face à vista. */
export function contornos(numeracao: Numeracao, modo: ModoDaImagem): { borda: Ponto[]; faces: Ponto[][] } {
  const { faces, vertices } = solido(NUMERACOES[numeracao].forma)
  if (modo === 'inteiro') {
    const [direita, alto, frente] = olhar(numeracao)
    const ponto = (v: Vetor): Ponto => [0.5 + escalar(v, direita) * NO_DADO, 0.5 - escalar(v, alto) * NO_DADO]
    return { borda: volta(vertices.map(ponto)), faces: faces.filter((f) => escalar(f.normal, frente) > 1e-6).map((f) => f.cantos.map(ponto)) }
  }
  const { escala, desce } = naFace(numeracao)
  return { borda: pedacoDaFace(numeracao).map(([x, y]) => [0.5 + x * escala, 0.5 + desce + y * escala]), faces: [] }
}

/** O contorno convexo destes pontos. */
function volta(pontos: Ponto[]): Ponto[] {
  const ordem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: Ponto[]) => {
    const saida: Ponto[] = []
    for (const p of lista) {
      const vira = ([a, b]: Ponto[]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
      while (saida.length > 1 && vira(saida.slice(-2)) <= 1e-9) saida.pop()
      saida.push(p)
    }
    return saida.slice(0, -1)
  }
  return [...metade(ordem), ...metade(ordem.reverse())]
}

// ---------- O ajuste da pessoa ----------

export interface Ajuste {
  /** Onde fica o meio da foto no recorte. */
  x: number
  y: number
  /** 1 = a foto cobre o recorte justo. */
  zoom: number
  /** Em graus, de -180 a 180. */
  giro: number
}
export const AJUSTE_PADRAO: Ajuste = { x: 0.5, y: 0.5, zoom: 1, giro: 0 }
export const ZOOM_MINIMO = 0.25
export const ZOOM_MAXIMO = 6

interface Medida {
  width: number
  height: number
}

/** Tamanho da foto no recorte. */
export function tamanhoDaFoto({ width, height }: Medida, zoom: number): Medida {
  const menor = Math.min(width, height)
  return { width: (width / menor) * zoom, height: (height / menor) * zoom }
}

const girar = ([x, y]: Ponto, graus: number): Ponto => {
  const [c, s] = [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)]
  return [x * c - y * s, x * s + y * c]
}

/** Leva o ponto `de` da foto para `para`, aproximando e girando em volta dele. A foto nunca sai do meio do recorte. */
export function mexer(a: Ajuste, foto: Medida, de: Ponto, para: Ponto = de, escala = 1, giro = 0): Ajuste {
  const zoom = Math.max(ZOOM_MINIMO, Math.min(ZOOM_MAXIMO, a.zoom * escala))
  const [dx, dy] = girar([a.x - de[0], a.y - de[1]], giro)
  const novo = ((((a.giro + giro + 180) % 360) + 360) % 360) - 180
  const { width, height } = tamanhoDaFoto(foto, zoom)
  const preso = (v: number, metade: number) => Math.max(-metade, Math.min(metade, v))
  const [x, y] = girar([para[0] + (dx * zoom) / a.zoom - 0.5, para[1] + (dy * zoom) / a.zoom - 0.5], -novo)
  const [fx, fy] = girar([preso(x, width / 2), preso(y, height / 2)], novo)
  return { x: fx + 0.5, y: fy + 0.5, zoom, giro: novo }
}
