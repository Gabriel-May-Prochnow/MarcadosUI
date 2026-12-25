// Acha sozinho a grade quadrada desenhada num mapa. As contas são puras e testadas no Vitest.

import type { Cena } from './cena'

/** Quanto a imagem muda em cada coluna e em cada linha: as linhas da grade viram picos que se repetem. */
export function perfis(cinza: Uint8ClampedArray, largura: number, altura: number): { colunas: Float32Array; linhas: Float32Array } {
  const colunas = new Float32Array(largura)
  const linhas = new Float32Array(altura)
  for (let y = 1; y < altura - 1; y++) {
    for (let x = 1; x < largura - 1; x++) {
      const i = y * largura + x
      // Diferença para os dois vizinhos: realça linhas finas e ignora degradês. O teto evita que um detalhe forte domine.
      colunas[x] += Math.min(40, Math.abs(2 * cinza[i] - cinza[i - 1] - cinza[i + 1]))
      linhas[y] += Math.min(40, Math.abs(2 * cinza[i] - cinza[i - largura] - cinza[i + largura]))
    }
  }
  return { colunas, linhas }
}

/** Tira o fundo (média em volta) e deixa só o que sobressai, na mesma escala para os dois eixos. */
function realcar(p: Float32Array): Float32Array {
  const raio = 6
  const r = new Float32Array(p.length)
  let soma = 0
  for (let i = raio; i < p.length - raio; i++) {
    let media = 0
    for (let k = -raio; k <= raio; k++) media += p[i + k]
    r[i] = Math.max(0, p[i] - media / (2 * raio + 1))
    soma += r[i] * r[i]
  }
  const escala = Math.sqrt(soma / p.length) || 1
  return r.map((v) => Math.min(4, v / escala))
}

/** Média do sinal nas linhas de uma grade; cada linha vale o maior de três pixels. */
function pente(s: Float32Array, periodo: number, inicio: number): number {
  let soma = 0
  let n = 0
  for (let x = inicio; x < s.length - 1; x += periodo) {
    const i = Math.round(x)
    if (i < 1) continue
    soma += Math.max(s[i - 1], s[i], s[i + 1])
    n++
  }
  return n ? soma / n : 0
}

/** Parte das linhas em que há mesmo um risco no mapa. */
function acertos(s: Float32Array, periodo: number, inicio: number): number {
  let [sim, n] = [0, 0]
  for (let x = inicio; x < s.length - 1; x += periodo) {
    const i = Math.round(x)
    if (i < 6 || i > s.length - 7) continue
    if (Math.max(s[i - 1], s[i], s[i + 1]) > 1.5) sim++
    n++
  }
  return n ? sim / n : 0
}

function melhorInicio(s: Float32Array, periodo: number): { inicio: number; nota: number } {
  let melhor = { inicio: 0, nota: 0 }
  for (let inicio = 0; inicio < periodo; inicio++) {
    const nota = pente(s, periodo, inicio)
    if (nota > melhor.nota) melhor = { inicio, nota }
  }
  return melhor
}

/** Grade que casa com os perfis, em pixels da imagem; null se nada se repete com clareza. */
export function acharPeriodo(colunas: Float32Array, linhas: Float32Array): { tamanho: number; x: number; y: number } | null {
  const [c, l] = [realcar(colunas), realcar(linhas)]
  const maximo = Math.min(c.length, l.length) / 7
  const minimo = Math.max(12, Math.max(c.length, l.length) / 120)
  const nota = (p: number) => {
    const [a, b] = [melhorInicio(c, p), melhorInicio(l, p)]
    // As duas direções precisam concordar: numa só pode ser um assoalho ou uma escada.
    return { p, x: a.inicio, y: b.inicio, nota: Math.min(a.nota, b.nota) }
  }
  const notas: ReturnType<typeof nota>[] = []
  // Passo fino o bastante para a última linha não escapar da janela de três pixels.
  for (let p = minimo; p <= maximo; p += p / Math.max(c.length, l.length)) notas.push(nota(p))
  if (!notas.length) return null
  const ordenadas = notas.map((n) => n.nota).sort((a, b) => a - b)
  const meio = ordenadas[ordenadas.length >> 1]
  const teto = ordenadas[ordenadas.length - 1]
  if (teto < 1 || teto < meio * 1.6) return null
  // O dobro e o triplo do quadrado também casam: fica o menor que chega perto do melhor.
  let melhor = notas.find((n) => n.nota >= teto * 0.8)!
  for (let volta = 0, passo = melhor.p / c.length / 2; volta < 5; volta++, passo /= 2) {
    for (const p of [melhor.p - passo, melhor.p + passo]) {
      const n = nota(p)
      if (n.nota > melhor.nota) melhor = n
    }
  }
  // Coincidência acerta algumas linhas; grade de verdade acerta quase todas, nas duas direções.
  if (Math.min(acertos(c, melhor.p, melhor.x), acertos(l, melhor.p, melhor.y)) < 0.8) return null
  // Ajuste fino pelo centro de cada linha encontrada nas colunas e nas linhas.
  const reta = (s: Float32Array, inicio: number, periodo: number) => {
    let [n, sk, sx, skk, skx] = [0, 0, 0, 0, 0]
    for (let k = 0, x = inicio; x < s.length - 3; k++, x += periodo) {
      const i = Math.round(x)
      if (i < 2) continue
      let [peso, centro] = [0, 0]
      for (let d = -2; d <= 2; d++) [peso, centro] = [peso + s[i + d] ** 2, centro + s[i + d] ** 2 * (i + d)]
      if (peso < 2) continue
      // Linha bem marcada pesa mais do que uma que se confunde com o desenho.
      const pos = centro / peso
      n += peso
      sk += k * peso
      sx += pos * peso
      skk += k * k * peso
      skx += k * pos * peso
    }
    const det = n * skk - sk * sk
    if (!det) return { periodo, inicio }
    const passo = (n * skx - sk * sx) / det
    return { periodo: passo, inicio: (sx - passo * sk) / n }
  }
  let [rx, ry] = [reta(c, melhor.x, melhor.p), reta(l, melhor.y, melhor.p)]
  for (let i = 0; i < 2; i++) {
    const p = (rx.periodo + ry.periodo) / 2
    rx = reta(c, rx.inicio, p)
    ry = reta(l, ry.inicio, p)
  }
  const tamanho = (rx.periodo + ry.periodo) / 2
  if (Math.abs(rx.periodo - ry.periodo) > tamanho * 0.03) return null
  const resto = (n: number) => ((n % tamanho) + tamanho) % tamanho
  return { tamanho, x: resto(rx.inicio), y: resto(ry.inicio) }
}

/** Lê o mapa (imagem parada) e devolve a grade no tamanho em que ele aparece na mesa. */
export async function acharGrade(blob: Blob, mapa: NonNullable<Cena['mapa']>): Promise<{ tamanho: number; x: number; y: number } | null> {
  const bitmap = await createImageBitmap(blob)
  const f = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
  const [l, a] = [Math.round(bitmap.width * f), Math.round(bitmap.height * f)]
  const canvas = document.createElement('canvas')
  canvas.width = l
  canvas.height = a
  const g = canvas.getContext('2d', { willReadFrequently: true })!
  g.drawImage(bitmap, 0, 0, l, a)
  bitmap.close()
  const { data } = g.getImageData(0, 0, l, a)
  const cinza = new Uint8ClampedArray(l * a)
  for (let i = 0; i < cinza.length; i++) cinza[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11
  const { colunas, linhas } = perfis(cinza, l, a)
  const r = acharPeriodo(colunas, linhas)
  if (!r) return null
  const escala = mapa.largura / l
  const tamanho = r.tamanho * escala
  if (tamanho < 10 || tamanho > 1000) return null
  // O centro do pixel fica meio pixel depois do começo dele.
  return { tamanho, x: ((r.x + 0.5) * escala) % tamanho, y: ((r.y + 0.5) * escala) % tamanho }
}
