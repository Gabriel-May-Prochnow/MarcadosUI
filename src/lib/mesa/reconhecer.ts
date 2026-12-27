// O reconhecedor de paredes: uma rede neural pequena que diz, para cada ponto do mapa, se ali há parede e
// se há passagem. A conta é toda feita no aparelho, sem mandar o mapa a lugar nenhum. Puro, testado no Vitest.
// Os números (`reconhecedor.bin`) saem de `ferramentas/reconhecedor/`, treinados só com mapas inventados.

/** Canais em cada nível e quantos blocos ele tem; precisa bater com `ferramentas/reconhecedor/rede.py`. */
const CANAIS = [16, 24, 40, 64, 96, 128]
const DESCE = [[3, 2], [5, 2], [5, 3], [5, 3]]
const SOBE = [5, 5, 3, 3]
/** A imagem é completada até um múltiplo disto. */
const PASSO = 32

interface Mapa {
  d: Float32Array
  l: number
  a: number
}

/** O que a rede achou, de 0 a 255, no tamanho da imagem recebida. */
export interface Achado {
  parede: Uint8Array
  passagem: Uint8Array
}

/** Lê os números na ordem em que a conta os usa: escala de cada saída, soma de cada saída e pesos de 8 bits. */
class Leitor {
  private em = 0
  private bytes: ArrayBuffer
  constructor(bytes: ArrayBuffer) {
    this.bytes = bytes
  }
  camada(saidas: number, porSaida: number) {
    const reais = new Float32Array(this.bytes.slice(this.em, this.em + saidas * 8))
    const inteiros = new Int8Array(this.bytes, this.em + saidas * 8, saidas * porSaida)
    // O próximo bloco começa num múltiplo de 4.
    this.em += saidas * 8 + Math.ceil((saidas * porSaida) / 4) * 4
    const pesos = new Float32Array(inteiros.length)
    for (let o = 0; o < saidas; o++) for (let i = 0; i < porSaida; i++) pesos[o * porSaida + i] = inteiros[o * porSaida + i] * reais[o]
    return { pesos, soma: reais.subarray(saidas) }
  }
  get sobra() {
    return this.bytes.byteLength - this.em
  }
}

const semNegativos = (d: Float32Array) => {
  for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0
}

/** Mistura os canais, ponto a ponto. */
function misturar(e: Mapa, entradas: number, saidas: number, r: Leitor, corta: boolean): Mapa {
  const n = e.l * e.a
  const { pesos, soma } = r.camada(saidas, entradas)
  const d = new Float32Array(n * saidas)
  for (let o = 0; o < saidas; o++) {
    const s = d.subarray(o * n, (o + 1) * n).fill(soma[o])
    // De quatro em quatro: bem mais rápido que um canal por vez.
    for (let i = 0; i < entradas; i += 4) {
      const [w0, w1, w2, w3] = [pesos[o * entradas + i], pesos[o * entradas + i + 1], pesos[o * entradas + i + 2], pesos[o * entradas + i + 3]]
      const [a, b, c, f] = [0, 1, 2, 3].map((k) => e.d.subarray((i + k) * n, (i + k + 1) * n))
      for (let p = 0; p < n; p++) s[p] += w0 * a[p] + w1 * b[p] + w2 * c[p] + w3 * f[p]
    }
  }
  if (corta) semNegativos(d)
  return { d, l: e.l, a: e.a }
}

/** Soma em `s` a vizinhança de lado `k` de `e`, com estes pesos. Fora da imagem vale zero. */
function vizinhos(e: Float32Array, l: number, a: number, s: Float32Array, sl: number, sa: number, pesos: Float32Array, k: number, pulo: number) {
  const m = k >> 1
  for (let ky = 0; ky < k; ky++) {
    for (let kx = 0; kx < k; kx++) {
      const w = pesos[ky * k + kx]
      if (!w) continue
      const x0 = Math.max(0, Math.ceil((m - kx) / pulo))
      const x1 = Math.min(sl, Math.floor((l - 1 + m - kx) / pulo) + 1)
      for (let y = 0; y < sa; y++) {
        const yy = y * pulo + ky - m
        if (yy < 0 || yy >= a) continue
        const de = yy * l + kx - m
        const para = y * sl
        for (let x = x0; x < x1; x++) s[para + x] += w * e[de + x * pulo]
      }
    }
  }
}

/** Cada canal com a própria vizinhança. */
function porCanal(e: Mapa, canais: number, k: number, pulo: number, r: Leitor): Mapa {
  const [l, a] = [e.l / pulo, e.a / pulo]
  const { pesos, soma } = r.camada(canais, k * k)
  const d = new Float32Array(l * a * canais)
  for (let c = 0; c < canais; c++) {
    const s = d.subarray(c * l * a, (c + 1) * l * a).fill(soma[c])
    vizinhos(e.d.subarray(c * e.l * e.a, (c + 1) * e.l * e.a), e.l, e.a, s, l, a, pesos.subarray(c * k * k, (c + 1) * k * k), k, pulo)
  }
  return { d, l, a }
}

/** Todos os canais com a vizinhança 3 por 3. */
function completa(e: Mapa, entradas: number, saidas: number, pulo: number, r: Leitor, corta: boolean): Mapa {
  const [l, a] = [e.l / pulo, e.a / pulo]
  const { pesos, soma } = r.camada(saidas, entradas * 9)
  const d = new Float32Array(l * a * saidas)
  for (let o = 0; o < saidas; o++) {
    const s = d.subarray(o * l * a, (o + 1) * l * a).fill(soma[o])
    for (let i = 0; i < entradas; i++) {
      const j = (o * entradas + i) * 9
      vizinhos(e.d.subarray(i * e.l * e.a, (i + 1) * e.l * e.a), e.l, e.a, s, l, a, pesos.subarray(j, j + 9), 3, pulo)
    }
  }
  if (corta) semNegativos(d)
  return { d, l, a }
}

function somar(a: Mapa, b: Mapa): Mapa {
  for (let i = 0; i < a.d.length; i++) a.d[i] += b.d[i]
  return a
}

const bloco = (e: Mapa, c: number, k: number, r: Leitor) => somar(misturar(porCanal(e, c, k, 1, r), c, c, r, true), e)

function dobrar(e: Mapa, canais: number): Mapa {
  const [l, a] = [e.l * 2, e.a * 2]
  const d = new Float32Array(l * a * canais)
  for (let c = 0; c < canais; c++) {
    for (let y = 0; y < a; y++) {
      const de = c * e.l * e.a + (y >> 1) * e.l
      const para = c * l * a + y * l
      for (let x = 0; x < l; x++) d[para + x] = e.d[de + (x >> 1)]
    }
  }
  return { d, l, a }
}

/** Passa a imagem (4 bytes por ponto, como no canvas) pela rede. `andamento` vai de 0 a 1. */
export function reconhecer(rgba: Uint8ClampedArray, largura: number, altura: number, numeros: ArrayBuffer, andamento?: (n: number) => void): Achado {
  const [l, a] = [largura, altura].map((n) => Math.ceil(n / PASSO) * PASSO)
  const entrada: Mapa = { d: new Float32Array(l * a * 3), l, a }
  // O que falta até o múltiplo repete a beirada: um fundo de outra cor pareceria uma parede em volta do mapa.
  for (let c = 0; c < 3; c++) for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) entrada.d[(c * a + y) * l + x] = rgba[(Math.min(altura - 1, y) * largura + Math.min(largura - 1, x)) * 4 + c] / 127.5 - 1
  const r = new Leitor(numeros)
  const [n0, n1] = CANAIS
  let x = completa(entrada, 3, n0, 2, r, true)
  x = misturar(porCanal(x, n0, 3, 1, r), n0, n1, r, true)
  const niveis = [x]
  DESCE.forEach(([k, blocos], i) => {
    const [de, para] = [CANAIS[i + 1], CANAIS[i + 2]]
    x = misturar(porCanal(x, de, 3, 2, r), de, para, r, true)
    for (let b = 0; b < blocos; b++) x = bloco(x, para, k, r)
    niveis.push(x)
    andamento?.(0.25 + i * 0.12)
  })
  SOBE.forEach((k, i) => {
    const [de, para] = [CANAIS[5 - i], CANAIS[4 - i]]
    x = bloco(somar(dobrar(misturar(x, de, para, r, false), para), niveis[3 - i]), para, k, r)
    andamento?.(0.65 + i * 0.08)
  })
  const s = completa(x, n1, 8, 1, r, false)
  if (r.sobra) throw new Error('O reconhecedor de paredes não combina com esta versão do site.')
  // Os oito canais são os quatro pontos de cada casa, primeiro da parede, depois da passagem.
  const saida = (de: number) => {
    const u = new Uint8Array(largura * altura)
    for (let y = 0; y < altura; y++) {
      for (let q = 0; q < largura; q++) {
        const v = s.d[(de + (y & 1) * 2 + (q & 1)) * s.l * s.a + (y >> 1) * s.l + (q >> 1)]
        u[y * largura + q] = 255 / (1 + Math.exp(-v))
      }
    }
    return u
  }
  return { parede: saida(0), passagem: saida(4) }
}

/** Lado do quadrado, em pontos da imagem, em que a rede acerta mais num mapa visto de perto. */
const QUADRADO = 34

/**
 * O mapa inteiro. Com quadrados grandes, lê também uma cópia reduzida e fica com a média: de perto, móveis e
 * veios do piso parecem paredes; de longe, somem os detalhes finos. Nos mapas medidos, a média acertou mais que cada uma.
 */
export function reconhecerMapa(rgba: Uint8ClampedArray, largura: number, altura: number, quadrado: number, numeros: ArrayBuffer, andamento?: (n: number) => void): Achado {
  const f = Math.max(0.25, QUADRADO / quadrado)
  if (!(f < 1)) return reconhecer(rgba, largura, altura, numeros, andamento)
  const [l, a] = [largura, altura].map((n) => Math.max(1, Math.round(n * f)))
  const parte = 1 / (1 + f * f)
  const perto = reconhecer(rgba, largura, altura, numeros, andamento && ((n) => andamento(n * parte)))
  const longe = reconhecer(reduzir(rgba, largura, altura, l, a), l, a, numeros, andamento && ((n) => andamento(parte + n * (1 - parte))))
  mediaCom(perto.parede, longe.parede, largura, altura, l, a)
  mediaCom(perto.passagem, longe.passagem, largura, altura, l, a)
  return perto
}

/** Quanto cada ponto da imagem grande entra em cada um da pequena. */
function fatias(grande: number, pequeno: number) {
  return Array.from({ length: pequeno }, (_, i) => {
    const [de, ate] = [(i * grande) / pequeno, ((i + 1) * grande) / pequeno]
    const partes: [number, number][] = []
    for (let j = Math.floor(de); j < Math.min(grande, Math.ceil(ate)); j++) partes.push([j, (Math.min(ate, j + 1) - Math.max(de, j)) / (ate - de)])
    return partes
  })
}

function reduzir(rgba: Uint8ClampedArray, largura: number, altura: number, l: number, a: number): Uint8ClampedArray {
  const deitado = new Float32Array(l * altura * 4)
  const colunas = fatias(largura, l)
  for (let y = 0; y < altura; y++) for (let x = 0; x < l; x++) for (const [j, p] of colunas[x]) for (let c = 0; c < 4; c++) deitado[(y * l + x) * 4 + c] += rgba[(y * largura + j) * 4 + c] * p
  const soma = new Float32Array(l * a * 4)
  fatias(altura, a).forEach((partes, y) => {
    for (const [j, p] of partes) for (let i = 0; i < l * 4; i++) soma[y * l * 4 + i] += deitado[j * l * 4 + i] * p
  })
  return Uint8ClampedArray.from(soma)
}

/** Média de `u` com `v`, que é menor e é esticado até o tamanho dele. */
function mediaCom(u: Uint8Array, v: Uint8Array, largura: number, altura: number, l: number, a: number) {
  const eixo = (i: number, grande: number, pequeno: number) => {
    const p = Math.min(pequeno - 1, Math.max(0, ((i + 0.5) * pequeno) / grande - 0.5))
    const de = Math.floor(p)
    return [de, Math.min(pequeno - 1, de + 1), p - de]
  }
  const colunas = Array.from({ length: largura }, (_, x) => eixo(x, largura, l))
  for (let y = 0; y < altura; y++) {
    const [y0, y1, fy] = eixo(y, altura, a)
    for (let x = 0; x < largura; x++) {
      const [x0, x1, fx] = colunas[x]
      const cima = v[y0 * l + x0] * (1 - fx) + v[y0 * l + x1] * fx
      const baixo = v[y1 * l + x0] * (1 - fx) + v[y1 * l + x1] * fx
      u[y * largura + x] = (u[y * largura + x] + cima * (1 - fy) + baixo * fy) / 2
    }
  }
}
