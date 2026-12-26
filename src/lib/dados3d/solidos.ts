// Forma de cada dado: faces, números e o giro que põe o número sorteado para cima. Puro, testado no Vitest.
// O resultado sempre vem do motor de dados (`dados.ts`); aqui só se escolhe como mostrá-lo.

export type Vetor = [number, number, number]
/** Matriz 3×3 em linhas. */
export type Matriz = [Vetor, Vetor, Vetor]

export const soma = (a: Vetor, b: Vetor): Vetor => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const menos = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const vezes = (a: Vetor, k: number): Vetor => [a[0] * k, a[1] * k, a[2] * k]
export const escalar = (a: Vetor, b: Vetor) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const vetorial = (a: Vetor, b: Vetor): Vetor => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const tamanho = (a: Vetor) => Math.hypot(a[0], a[1], a[2])
export const unitario = (a: Vetor): Vetor => vezes(a, 1 / (tamanho(a) || 1))
export const aplicar = (m: Matriz, v: Vetor): Vetor => [escalar(m[0], v), escalar(m[1], v), escalar(m[2], v)]
export const transposta = (m: Matriz): Matriz => [
  [m[0][0], m[1][0], m[2][0]],
  [m[0][1], m[1][1], m[2][1]],
  [m[0][2], m[1][2], m[2][2]],
]
export function multiplicar(a: Matriz, b: Matriz): Matriz {
  const t = transposta(b)
  return a.map((linha) => t.map((coluna) => escalar(linha, coluna))) as Matriz
}
/** Giro de `angulo` em volta de `eixo` (unitário). */
export function giro(eixo: Vetor, angulo: number): Matriz {
  const [x, y, z] = eixo
  const [c, s] = [Math.cos(angulo), Math.sin(angulo)]
  const k = 1 - c
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ]
}

export type Forma = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20'

export interface Face {
  /** No sentido anti-horário, vistos de fora. */
  cantos: Vetor[]
  normal: Vetor
  centro: Vetor
  /** Para onde o alto do número pode apontar, um por jeito igual de girar a face. */
  altos: Vetor[]
}

export interface Solido {
  forma: Forma
  vertices: Vetor[]
  /** Na ordem dos números: a face 0 tem o menor. No d4, é a face de baixo quando o número está na ponta. */
  faces: Face[]
  raio: number
}

const OURO = (1 + Math.sqrt(5)) / 2
/** Tamanho de cada forma, para um dado não parecer maior que o outro na mesa. */
const RAIOS: Record<Forma, number> = { d4: 1.12, d6: 1.02, d8: 1, d10: 1, d12: 1, d20: 1.08 }

function verticesDe(forma: Forma): Vetor[] {
  const sinais = [1, -1]
  switch (forma) {
    case 'd4':
      return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
    case 'd6':
      return sinais.flatMap((x) => sinais.flatMap((y) => sinais.map((z): Vetor => [x, y, z])))
    case 'd8':
      return sinais.flatMap((s): Vetor[] => [[s, 0, 0], [0, s, 0], [0, 0, s]])
    case 'd10': {
      // Dois bicos e um anel em zigue-zague, na altura que deixa cada face plana.
      const c = Math.cos(Math.PI / 5)
      const h = (1 - c) / (1 + c)
      const anel = Array.from({ length: 10 }, (_, i): Vetor => [0.92 * Math.cos((i * Math.PI) / 5), 0.92 * Math.sin((i * Math.PI) / 5), i % 2 ? h : -h])
      return [[0, 0, 1], [0, 0, -1], ...anel]
    }
    case 'd12':
      return [
        ...sinais.flatMap((x) => sinais.flatMap((y) => sinais.map((z): Vetor => [x, y, z]))),
        ...sinais.flatMap((a) => sinais.flatMap((b): Vetor[] => [[0, a / OURO, b * OURO], [a / OURO, b * OURO, 0], [a * OURO, 0, b / OURO]])),
      ]
    case 'd20':
      return sinais.flatMap((a) => sinais.flatMap((b): Vetor[] => [[0, a, b * OURO], [a, b * OURO, 0], [a * OURO, 0, b]]))
  }
}

/** Todas as faces do sólido convexo com estes vértices. */
function acharFaces(vertices: Vetor[]): Vetor[][] {
  const achadas = new Map<string, Vetor[]>()
  for (let i = 0; i < vertices.length; i++)
    for (let j = i + 1; j < vertices.length; j++)
      for (let k = j + 1; k < vertices.length; k++) {
        let n = vetorial(menos(vertices[j], vertices[i]), menos(vertices[k], vertices[i]))
        if (tamanho(n) < 1e-9) continue
        n = unitario(n)
        if (escalar(n, vertices[i]) < 0) n = vezes(n, -1)
        const altura = escalar(n, vertices[i])
        if (vertices.some((v) => escalar(n, v) > altura + 1e-6)) continue
        const naFace = vertices.map((v, x) => ({ v, x })).filter(({ v }) => escalar(n, v) > altura - 1e-6)
        achadas.set(naFace.map(({ x }) => x).join(), emVolta(naFace.map(({ v }) => v), n))
      }
  return [...achadas.values()]
}

const media = (pontos: Vetor[]) => vezes(pontos.reduce(soma, [0, 0, 0]), 1 / pontos.length)

function emVolta(cantos: Vetor[], normal: Vetor): Vetor[] {
  const centro = media(cantos)
  const x = unitario(menos(cantos[0], centro))
  const y = vetorial(normal, x)
  const angulo = (v: Vetor) => Math.atan2(escalar(menos(v, centro), y), escalar(menos(v, centro), x))
  return [...cantos].sort((a, b) => angulo(a) - angulo(b))
}

function montarFace(forma: Forma, cantos: Vetor[]): Face {
  const normal = unitario(vetorial(menos(cantos[1], cantos[0]), menos(cantos[2], cantos[1])))
  const centro = media(cantos)
  // No d6 o número fica reto com o lado; no d10, com o bico; nos outros, com uma ponta.
  const guias = forma === 'd6' ? cantos.map((c, i) => media([c, cantos[(i + 1) % 4]])) : forma === 'd10' ? cantos.filter((c) => Math.abs(c[2]) > 0.9 * RAIOS.d10) : cantos
  const altos = guias.map((g) => {
    const d = menos(g, centro)
    return unitario(menos(d, vezes(normal, escalar(d, normal))))
  })
  return { cantos, normal, centro, altos }
}

/** Ordem dos números: faces opostas somam sempre o mesmo e números seguidos ficam longe um do outro. */
function numerar(faces: Face[], comOposta: boolean): Face[] {
  if (!comOposta) return faces
  const oposta = (f: Face) => faces.find((o) => escalar(o.normal, f.normal) < -0.999)!
  const ordem = [faces[0]]
  while (ordem.length < faces.length / 2) {
    const livres = faces.filter((f) => !ordem.includes(f) && !ordem.some((o) => oposta(o) === f))
    const perto = (f: Face) => ordem.slice(-2).reduce((s, o, i, l) => s + escalar(o.normal, f.normal) * (i === l.length - 1 ? 2 : 1), 0)
    ordem.push(livres.reduce((a, b) => (perto(b) < perto(a) - 1e-9 ? b : a)))
  }
  return [...ordem, ...ordem.map(oposta).reverse()]
}

const prontos = new Map<Forma, Solido>()

export function solido(forma: Forma): Solido {
  let s = prontos.get(forma)
  if (!s) {
    const crus = verticesDe(forma)
    const raio = RAIOS[forma]
    const maior = Math.max(...crus.map(tamanho))
    const vertices = crus.map((v) => vezes(v, raio / maior))
    const faces = acharFaces(vertices).map((c) => montarFace(forma, c))
    s = { forma, vertices, faces: numerar(faces, forma !== 'd4'), raio }
    prontos.set(forma, s)
  }
  return s
}

/** Face que decide o resultado com o dado parado: a de cima ou, no d4, a de baixo. */
export function faceQueVale(s: Solido, giroFinal: Matriz): number {
  const sentido = s.forma === 'd4' ? -1 : 1
  let melhor = 0
  s.faces.forEach((f, i) => {
    if (sentido * escalar(giroFinal[2], f.normal) > sentido * escalar(giroFinal[2], s.faces[melhor].normal)) melhor = i
  })
  return melhor
}

const base = (f: Face, k: number): Matriz => transposta([f.altos[k], vetorial(f.normal, f.altos[k]), f.normal])

/** Giro que troca o dado por ele mesmo levando a face `de` para o lugar da face `para`. */
export function trocarFace(s: Solido, de: number, para: number, k = 0): Matriz {
  return multiplicar(base(s.faces[para], k), transposta(base(s.faces[de], 0)))
}

// ---------- Do resultado para as peças ----------

export type Numeracao = 'd4' | 'd6' | 'd8' | 'd10' | 'dezena' | 'd12' | 'd20' | 'd2' | 'd3'

const contar = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1))
/** O que está escrito em cada face, na ordem de `Solido.faces`. */
export const NUMERACOES: Record<Numeracao, { forma: Forma; rotulos: string[] }> = {
  d2: { forma: 'd6', rotulos: ['1', '2', '1', '2', '1', '2'] },
  d3: { forma: 'd6', rotulos: ['1', '2', '3', '3', '2', '1'] },
  d4: { forma: 'd4', rotulos: contar(4) },
  d6: { forma: 'd6', rotulos: contar(6) },
  d8: { forma: 'd8', rotulos: contar(8) },
  d10: { forma: 'd10', rotulos: Array.from({ length: 10 }, (_, i) => String(i)) },
  dezena: { forma: 'd10', rotulos: Array.from({ length: 10 }, (_, i) => `${i}0`) },
  d12: { forma: 'd12', rotulos: contar(12) },
  d20: { forma: 'd20', rotulos: contar(20) },
}

export interface Peca {
  numeracao: Numeracao
  /** Posição do resultado em `NUMERACOES[numeracao].rotulos`. */
  face: number
  mantido: boolean
}

/** Um dado da rolagem, no formato do log. */
export interface DadoJogado {
  value: number
  sides: number
  kept: boolean
}

/** Mais que isso não cabe na tela com números legíveis. */
export const MAX_PECAS = 40

/** Peças para mostrar a rolagem inteira, ou null se algum dado não tiver forma ou forem demais. */
export function pecasDe(dados: DadoJogado[]): Peca[] | null {
  const pecas: Peca[] = []
  for (const { value, sides, kept } of dados) {
    if (!Number.isInteger(value) || value < 1 || value > sides) return null
    const por = (numeracao: Numeracao, rotulo: string) => pecas.push({ numeracao, face: NUMERACOES[numeracao].rotulos.indexOf(rotulo), mantido: kept })
    if (sides === 100) {
      // 100 = "00" e "0", como na mesa de verdade.
      por('dezena', `${Math.floor((value % 100) / 10)}0`)
      por('d10', String(value % 10))
    } else if (sides === 10) por('d10', String(value % 10))
    else if (`d${sides}` in NUMERACOES) por(`d${sides}` as Numeracao, String(value))
    else return null
    if (pecas.length > MAX_PECAS) return null
  }
  return pecas.length ? pecas : null
}
