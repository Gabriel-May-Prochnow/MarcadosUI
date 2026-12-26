// Jogada dos dados: calcula de uma vez o caminho inteiro (quicar, rolar, bater um no outro) e gira cada
// dado para terminar com o número já sorteado para cima. Puro, testado no Vitest.

import {
  aplicar,
  escalar,
  faceQueVale,
  giro,
  menos,
  multiplicar,
  NUMERACOES,
  soma,
  solido,
  tamanho,
  trocarFace,
  unitario,
  vetorial,
  vezes,
  type Matriz,
  type Peca,
  type Solido,
  type Vetor,
} from './solidos'
import type { Batida } from './som'

/** Quadros guardados por segundo de jogada. */
export const QUADROS = 60
const PASSOS = 4
const DT = 1 / (QUADROS * PASSOS)
const GRAVIDADE = 70
const QUIQUE = 0.42
const ATRITO = 0.45
const DURACAO_MAXIMA = 3
/** Tempo do fim da jogada em que o dado assenta na posição exata. */
const ASSENTAR = 0.2
/** Batida que se ouve: velocidade em que começa, em que chega ao máximo e o tempo entre duas do mesmo dado. */
const OUVIR = 3
const OUVIR_TUDO = 22
const ENTRE_BATIDAS = 0.035
const MAX_BATIDAS = 60

export interface Quadro {
  lugar: Vetor
  giro: Matriz
}

/** Lugar já ocupado por um dado de outra jogada. */
export interface Obstaculo {
  lugar: Vetor
  raio: number
}

export interface Mesa {
  /** Metade da largura e da altura onde os dados podem parar. */
  x: number
  y: number
  /** Metade da largura e da altura da tela: os dados vêm de fora dela. */
  telaX: number
  telaY: number
}

export interface Jogada {
  /** `quadros[peça][quadro]`. */
  quadros: Quadro[][]
  duracao: number
  /** O que se ouve, na ordem. */
  batidas: Batida[]
}

interface Corpo {
  s: Solido
  p: Vetor
  v: Vetor
  m: Matriz
  w: Vetor
  inercia: number
  /** Já entrou na área onde pode parar, em cada direção: dali não sai mais. */
  dentro: [boolean, boolean]
}

function girarPor(m: Matriz, w: Vetor, dt: number): Matriz {
  const a = tamanho(w) * dt
  return a < 1e-9 ? m : multiplicar(giro(unitario(w), a), m)
}

/** Desfaz o erro que se acumula em muitos giros seguidos. */
function acertar(m: Matriz): Matriz {
  const x = unitario(m[0])
  const y = unitario(menos(m[1], vezes(x, escalar(m[1], x))))
  return [x, y, vetorial(x, y)]
}

/** Devolve a velocidade da batida; null = não encosta no chão. */
function baterNoChao(c: Corpo): number | null {
  const pontas = c.s.vertices.map((v) => aplicar(c.m, v)).filter((r) => c.p[2] + r[2] < 0)
  if (!pontas.length) return null
  const queda = Math.max(0, ...pontas.map((r) => -soma(c.v, vetorial(c.w, r))[2]))
  for (let vez = 0; vez < 4; vez++)
    for (const r of pontas) {
      const vel = soma(c.v, vetorial(c.w, r))
      if (vel[2] >= 0) continue
      const braco = vetorial(r, [0, 0, 1])
      const quique = vel[2] < -3 ? QUIQUE : 0
      const j = (-(1 + quique) * vel[2]) / (1 + escalar(braco, braco) / c.inercia)
      let impulso: Vetor = [0, 0, j]
      const lado: Vetor = [vel[0], vel[1], 0]
      const deslize = tamanho(lado)
      if (deslize > 1e-6) {
        const t = vezes(lado, 1 / deslize)
        const b = vetorial(r, t)
        impulso = soma(impulso, vezes(t, -Math.min(ATRITO * j, deslize / (1 + escalar(b, b) / c.inercia))))
      }
      c.v = soma(c.v, impulso)
      c.w = soma(c.w, vezes(vetorial(r, impulso), 1 / c.inercia))
    }
  const fundo = Math.min(...pontas.map((r) => c.p[2] + r[2]))
  c.p = [c.p[0], c.p[1], c.p[2] - fundo * 0.4]
  return queda
}

/** Diz a velocidade da batida e se ainda estão um dentro do outro; null = não se tocam. */
function baterEntreSi(a: Corpo, p: Vetor, raio: number, b?: Corpo): { vel: number; juntos: boolean } | null {
  const d = menos(a.p, p)
  const longe = tamanho(d)
  const falta = a.s.raio + raio - longe
  if (falta <= 0) return null
  const n: Vetor = longe > 1e-6 ? vezes(d, 1 / longe) : [1, 0, 0]
  const parte = b ? 0.5 : 1
  const vel = escalar(menos(a.v, b?.v ?? [0, 0, 0]), n)
  if (vel < 0) {
    const j = -(1 + 0.4) * vel * parte
    a.v = soma(a.v, vezes(n, j))
    if (b) b.v = soma(b.v, vezes(n, -j))
  }
  // Separa para os lados: empurrado para baixo, o dado entraria no chão.
  const lado: Vetor = Math.hypot(n[0], n[1]) > 0.05 ? unitario([n[0], n[1], 0]) : [1, 0, 0]
  // Quem ficou em cima de outro escorrega: no fim, todos precisam estar no chão.
  const empurrao = (falta * 0.3 + Math.abs(n[2]) * 0.02) * parte
  a.p = soma(a.p, vezes(lado, empurrao))
  if (b) b.p = soma(b.p, vezes(lado, -empurrao))
  return { vel: -vel, juntos: falta > 0.15 }
}

function lancar(pecas: Peca[], mesa: Mesa, ao: () => number): Corpo[] {
  const entre = (a: number, b: number) => a + (b - a) * ao()
  // Todos vêm do mesmo canto, como de uma mão.
  const lado = ao() < 0.5 ? -1 : 1
  const origem: Vetor = [lado * (mesa.telaX + 2), entre(-0.9, 0) * mesa.telaY, 0]
  const porFila = Math.max(2, Math.ceil(Math.sqrt(pecas.length)))
  return pecas.map((peca, i) => {
    const s = solido(NUMERACOES[peca.numeracao].forma)
    const p: Vetor = [
      origem[0] + lado * Math.floor(i / porFila) * 2.3,
      origem[1] + ((i % porFila) - (porFila - 1) / 2) * 2.3,
      entre(3, 5),
    ]
    const alvo: Vetor = [entre(-0.45, 0.45) * mesa.x, entre(-0.5, 0.5) * mesa.y, 0]
    const caminho = menos(alvo, [p[0], p[1], 0])
    const v = vezes(caminho, entre(1.25, 1.5))
    const eixo = unitario([-caminho[1] + entre(-4, 4), caminho[0] + entre(-4, 4), entre(-3, 3)])
    return {
      s,
      p,
      v: [v[0], v[1], entre(-4, 2)],
      m: giro(unitario([entre(-1, 1), entre(-1, 1), entre(-1, 1) + 0.01]), entre(0, 2 * Math.PI)),
      w: vezes(eixo, entre(10, 18)),
      inercia: 0.4 * (s.raio * 0.85) ** 2,
      dentro: [false, false],
    }
  })
}

const suave = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

/** Simula a jogada. `ao` só muda o caminho: o resultado é o de cada peça. */
export function jogar(pecas: Peca[], mesa: Mesa, obstaculos: Obstaculo[] = [], ao: () => number = Math.random): Jogada {
  const corpos = lancar(pecas, mesa, ao)
  const crus: Quadro[][] = corpos.map((c) => [{ lugar: c.p, giro: c.m }])
  const batidas: Batida[] = []
  const ultima = corpos.map(() => -1)
  const ouvir = (i: number, quando: number, vel: number) => {
    if (vel < OUVIR || quando - ultima[i] < ENTRE_BATIDAS) return
    ultima[i] = quando
    batidas.push({ quando, forca: Math.min(1, vel / OUVIR_TUDO), lado: corpos[i].p[0] / mesa.telaX })
  }
  let quietos = 0
  for (let passo = 1; passo * DT < DURACAO_MAXIMA && quietos < 12; passo++) {
    let mexendo = false
    for (const [i, c] of corpos.entries()) {
      c.p = [...c.p]
      c.v = [c.v[0], c.v[1], c.v[2] - GRAVIDADE * DT]
      const queda = baterNoChao(c)
      if (queda !== null) {
        ouvir(i, passo * DT, queda)
        c.w = vezes(c.w, 1 - 2.2 * DT)
        c.v = [c.v[0] * (1 - 1.2 * DT), c.v[1] * (1 - 1.2 * DT), c.v[2]]
      }
      // Bordas: só seguram quem está saindo, porque todos entram de fora.
      for (const e of [0, 1] as const) {
        const limite = e ? mesa.y : mesa.x
        if (Math.abs(c.p[e]) <= limite) c.dentro[e] = true
        else {
          if (c.p[e] * c.v[e] > 0) c.v[e] *= -0.5
          if (c.dentro[e]) c.p[e] = Math.sign(c.p[e]) * limite
          // Perdeu o embalo antes de chegar: vem mesmo assim.
          else c.v[e] -= Math.sign(c.p[e]) * 25 * DT
        }
      }
      if (tamanho(c.v) > 0.5 || tamanho(c.w) > 0.6 || c.p[2] > c.s.raio + 0.1 || Math.abs(c.p[0]) > mesa.x + 0.5 || Math.abs(c.p[1]) > mesa.y + 0.5) mexendo = true
    }
    corpos.forEach((a, i) => {
      for (const { p, raio, b } of [...corpos.slice(i + 1).map((b) => ({ p: b.p, raio: b.s.raio, b })), ...obstaculos.map((o) => ({ p: o.lugar, raio: o.raio, b: undefined }))]) {
        const toque = baterEntreSi(a, p, raio, b)
        if (!toque) continue
        ouvir(i, passo * DT, toque.vel)
        if (toque.juntos) mexendo = true
      }
    })
    for (const c of corpos) {
      c.p = soma(c.p, vezes(c.v, DT))
      c.m = acertar(girarPor(c.m, c.w, DT))
    }
    if (passo % PASSOS === 0) corpos.forEach((c, i) => crus[i].push({ lugar: c.p, giro: c.m }))
    quietos = mexendo ? 0 : quietos + 1
  }
  const quadros = crus.map((q, i) => terminar(corpos[i].s, q, pecas[i].face))
  // Com muitos dados, as fracas nem se ouviriam.
  const fortes = [...batidas].sort((a, b) => b.forca - a.forca).slice(0, MAX_BATIDAS)
  return { quadros, duracao: (crus[0].length - 1) / QUADROS, batidas: fortes.sort((a, b) => a.quando - b.quando) }
}

/** Assenta o dado na face em que parou e o troca por ele mesmo girado, com o número certo em cima e reto. */
function terminar(s: Solido, crus: Quadro[], numero: number): Quadro[] {
  const ultimo = crus[crus.length - 1]
  const parou = faceQueVale(s, ultimo.giro)
  const face = s.faces[parou]
  const alvo: Vetor = [0, 0, s.forma === 'd4' ? -1 : 1]
  const agora = aplicar(ultimo.giro, face.normal)
  const cruzado = vetorial(agora, alvo)
  const eixo: Vetor = tamanho(cruzado) > 1e-9 ? unitario(cruzado) : [1, 0, 0]
  const inclinado = Math.atan2(tamanho(cruzado), escalar(agora, alvo))
  const final = multiplicar(giro(eixo, inclinado), ultimo.giro)
  const altura = escalar(face.centro, face.normal)

  const altos = face.altos.map((a) => aplicar(final, a))
  const k = altos.reduce((melhor, a, i) => (a[1] > altos[melhor][1] ? i : melhor), 0)
  const torto = Math.atan2(altos[k][0], altos[k][1])
  const troca = trocarFace(s, numero, parou, k)

  const n = crus.length - 1
  return crus.map(({ lugar, giro: m }, i) => {
    const fim = suave(1 - (n - i) / (ASSENTAR * QUADROS))
    const reto = giro([0, 0, 1], torto * suave(i / (n * 0.6)))
    const assentado = fim ? multiplicar(giro(eixo, inclinado * fim), m) : m
    return {
      lugar: [lugar[0], lugar[1], lugar[2] + (altura - ultimo.lugar[2]) * fim],
      giro: multiplicar(reto, multiplicar(assentado, troca)),
    }
  })
}

/** Rótulo que está valendo com o dado parado assim (para os testes conferirem). */
export function lerPeca(peca: Peca, m: Matriz): string {
  const { forma, rotulos } = NUMERACOES[peca.numeracao]
  return rotulos[faceQueVale(solido(forma), m)]
}

