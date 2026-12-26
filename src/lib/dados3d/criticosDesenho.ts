// Desenho das animações do 20 e do 1, numa tela logo abaixo da dos dados, para o resultado continuar à
// vista. Cada animação prepara as peças dela uma vez e depois só pinta. Nada pisca: clarões seguidos
// fazem mal a algumas pessoas.

import { CIRCULO_RITUAL, SIMBOLOS_PEQUENOS } from '../simbolos'
import { CHAVES_TEMAS, type Tema } from '../temas'
import { duracaoDe, type Animacao } from './criticos'
import type { Pele } from './peles'

type Cor = [number, number, number]

export interface Cena {
  g: CanvasRenderingContext2D
  /** Tamanho da tela, lugar do dado e raio dele, em pontos. */
  l: number
  a: number
  x: number
  y: number
  r: number
  frase: string
  /** Altura do meio da frase, longe dos dados. */
  fraseY: number
  /** Cor mais viva do dado, uma quase branca e uma quase preta dela. */
  vivo: Cor
  claro: Cor
  escuro: Cor
}

const TAU = 2 * Math.PI
const entre = (de: number, ate: number) => de + (ate - de) * Math.random()
const lista = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
const limitar = (v: number) => Math.max(0, Math.min(1, v))
/** Começa depressa e vai parando. */
const suave = (v: number) => 1 - (1 - limitar(v)) ** 3
/** Cor de cada elemento no círculo ritual (as mesmas do tema padrão). */
const COR_ELEMENTO: Record<Tema, Cor> = {
  sangue: [255, 70, 65],
  morte: [165, 160, 156],
  conhecimento: [242, 195, 61],
  energia: [200, 107, 255],
  medo: [255, 255, 255],
}

const rgba = (c: Cor, alfa: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${limitar(alfa).toFixed(3)})`
const misturar = (a: Cor, b: Cor, q: number) => a.map((v, i) => v + (b[i] - v) * q) as Cor

export function coresDaPele(pele: Pele): Pick<Cena, 'vivo' | 'claro' | 'escuro'> {
  const cores = [pele.corpo, pele.veio, pele.numero].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Cor)
  const vida = (c: Cor) => Math.max(...c) - Math.min(...c) + 0.3 * Math.max(...c)
  const base = cores.reduce((m, c) => (vida(c) > vida(m) ? c : m))
  const vivo = base.map((v) => (v * 245) / Math.max(1, ...base)) as Cor
  return { vivo, claro: misturar(vivo, [255, 255, 255], 0.65), escuro: misturar(vivo, [0, 0, 0], 0.8) }
}

function brilho(g: CanvasRenderingContext2D, x: number, y: number, raio: number, cor: Cor, alfa: number) {
  if (raio <= 0 || alfa <= 0) return
  const d = g.createRadialGradient(x, y, 0, x, y, raio)
  d.addColorStop(0, rgba(cor, alfa))
  d.addColorStop(0.4, rgba(cor, alfa * 0.4))
  d.addColorStop(1, rgba(cor, 0))
  g.fillStyle = d
  g.fillRect(x - raio, y - raio, raio * 2, raio * 2)
}

function anel(g: CanvasRenderingContext2D, x: number, y: number, raio: number, largura: number, cor: Cor, alfa: number) {
  if (alfa <= 0) return
  g.strokeStyle = rgba(cor, alfa)
  g.lineWidth = largura
  g.beginPath()
  g.arc(x, y, Math.max(0, raio), 0, TAU)
  g.stroke()
}

/** Pedaço de quatro pontas, girando. */
function caco(g: CanvasRenderingContext2D, x: number, y: number, tamanho: number, giro: number, cor: string, fino = 0.4) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.fillStyle = cor
  g.beginPath()
  g.moveTo(tamanho, 0)
  g.lineTo(0, tamanho * fino)
  g.lineTo(-tamanho * 0.7, 0)
  g.lineTo(0, -tamanho * fino)
  g.fill()
  g.restore()
}

function linha(g: CanvasRenderingContext2D, pontos: [number, number][], cor: string, largura: number) {
  g.strokeStyle = cor
  g.lineWidth = largura
  g.beginPath()
  pontos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}

/** Caminho torto de um ponto a outro, como um raio ou uma rachadura. */
function torto(x: number, y: number, angulo: number, comprido: number, partes: number, desvio: number): [number, number][] {
  return lista(partes + 1, (i) => {
    const d = (i / partes) * comprido
    const fora = i ? entre(-desvio, desvio) : 0
    return [x + Math.cos(angulo) * d - Math.sin(angulo) * fora, y + Math.sin(angulo) * d + Math.cos(angulo) * fora]
  })
}
const ate = <T>(pontos: T[], quanto: number) => pontos.slice(0, Math.max(1, Math.ceil(pontos.length * limitar(quanto))))

/** Faíscas que saem do dado e caem. */
function faiscas(c: Cena, quantas: number, forca: number, peso: number, comeca = 0) {
  const todas = lista(quantas, () => ({ ang: entre(0, TAU), v: entre(0.3, 1) * forca, dura: entre(0.7, 1.7), tam: entre(1.2, 3.2), claro: Math.random() < 0.5 }))
  return (t: number) => {
    for (const f of todas) {
      const p = (t - comeca) / f.dura
      if (p <= 0 || p >= 1) continue
      const d = suave(p) * f.v
      const [x, y] = [c.x + Math.cos(f.ang) * d, c.y + Math.sin(f.ang) * d + peso * p * p]
      brilho(c.g, x, y, f.tam * 4, f.claro ? c.claro : c.vivo, 1 - p)
    }
  }
}

function raioEletrico(c: Cena, pontos: [number, number][], alfa: number) {
  linha(c.g, pontos, rgba(c.vivo, alfa * 0.3), 9)
  linha(c.g, pontos, rgba(c.vivo, alfa * 0.8), 4)
  linha(c.g, pontos, rgba(c.claro, alfa), 1.6)
}

const OURO: Cor = [255, 205, 70]
const SANGUE: Cor = [165, 8, 18]

/** Cada uma devolve quem pinta no instante `t`, em segundos. */
const ANIMACOES: Record<Animacao, (c: Cena) => (t: number) => void> = {
  critico(c) {
    const riscos = lista(16, (i) => ({ ang: (i / 16) * TAU + entre(-0.1, 0.1), comprido: entre(4, 7) }))
    const soltas = faiscas(c, 26, c.r * 6, c.r)
    return (t) => {
      const { g, x, y, r } = c
      g.globalCompositeOperation = 'lighter'
      const p = suave(t / 0.55)
      brilho(g, x, y, r * 3.5, c.vivo, 0.7 * (1 - t / 1.5))
      for (const { ang, comprido } of riscos) {
        const [de, para] = [r * (1.2 + (comprido - 1.2) * p * 0.75), r * comprido * p]
        if (para > de) linha(g, [[x + Math.cos(ang) * de, y + Math.sin(ang) * de], [x + Math.cos(ang) * para, y + Math.sin(ang) * para]], rgba(c.claro, 1 - t / 0.9), 3)
      }
      anel(g, x, y, r * 6 * p, 4, c.claro, 1 - t / 0.9)
      soltas(t)
    }
  },
  luz(c) {
    const feixes = lista(14, (i) => ({ ang: (i / 14) * TAU + entre(-0.1, 0.1), largo: entre(0.05, 0.13), comprido: entre(6, 10) }))
    const soltas = faiscas(c, 50, c.r * 8, c.r)
    return (t) => {
      const { g, x, y, r } = c
      g.globalCompositeOperation = 'lighter'
      const abre = suave(t / 0.6)
      for (const f of feixes) {
        const [ang, longe] = [f.ang + t * 0.35, f.comprido * r * abre]
        const d = g.createRadialGradient(x, y, r * 0.5, x, y, longe + 1)
        d.addColorStop(0, rgba(c.claro, 0.75))
        d.addColorStop(1, rgba(c.vivo, 0))
        g.fillStyle = d
        g.beginPath()
        g.moveTo(x, y)
        g.arc(x, y, longe, ang - f.largo, ang + f.largo)
        g.fill()
      }
      brilho(g, x, y, r * 4.5 * abre, c.claro, 0.8)
      for (const s of [0, 0.25]) anel(g, x, y, r * 11 * suave((t - s) / 1.1), 5, c.claro, t > s ? 1 - (t - s) / 1.1 : 0)
      soltas(t)
    }
  },
  chamas(c) {
    const linguas = lista(170, () => ({ x: entre(-1, 1), nasce: entre(0, 1.8), dura: entre(0.5, 1), tam: entre(1, 2.2), balanca: entre(0, TAU), alto: entre(4, 9) }))
    const soltas = faiscas(c, 40, c.r * 7, -c.r * 3)
    return (t) => {
      const { g, r } = c
      g.globalCompositeOperation = 'lighter'
      brilho(g, c.x, c.y, r * 5, c.vivo, 0.5 * suave(t / 0.4))
      for (const f of linguas) {
        const p = (t - f.nasce) / f.dura
        if (p <= 0 || p >= 1) continue
        const x = c.x + f.x * r * 1.9 * (1 - p * 0.6) + Math.sin(f.balanca + p * 7) * r * 0.25
        brilho(g, x, c.y + r * 0.9 - p * f.alto * r, r * f.tam * (1 - p * 0.75), p < 0.2 ? c.claro : c.vivo, 0.85 * (1 - p) * Math.min(1, p * 6))
      }
      soltas(t)
    }
  },
  raios(c) {
    const golpes = [0, 0.36, 0.8].flatMap((quando, n) =>
      lista(n === 1 ? 8 : 5, () => {
        const ang = entre(0, TAU)
        const tronco = torto(c.x, c.y, ang, c.r * entre(5, 11), 12, c.r * 0.55)
        const [gx, gy] = tronco[5]
        return { quando, tronco, galho: torto(gx, gy, ang + entre(-0.9, 0.9), c.r * entre(2, 4), 6, c.r * 0.35) }
      }),
    )
    const soltas = faiscas(c, 60, c.r * 9, c.r, 0.36)
    return (t) => {
      const { g } = c
      g.globalCompositeOperation = 'lighter'
      brilho(g, c.x, c.y, c.r * 5, c.vivo, 0.75 * suave(t / 0.3))
      for (const { quando, tronco, galho } of golpes) {
        const p = t - quando
        if (p < 0 || p > 0.9) continue
        raioEletrico(c, ate(tronco, p / 0.1), 1 - p / 0.9)
        if (p > 0.05) raioEletrico(c, ate(galho, (p - 0.05) / 0.1), 0.8 - p / 1.1)
      }
      anel(g, c.x, c.y, c.r * 10 * suave((t - 0.36) / 0.9), 4, c.claro, t > 0.36 ? 1 - (t - 0.36) / 0.9 : 0)
      soltas(t)
    }
  },
  ritual(c) {
    const simbolos = CHAVES_TEMAS.map((e) => ({ cor: COR_ELEMENTO[e], desenho: new Path2D(SIMBOLOS_PEQUENOS[e]) }))
    const circulo = new Path2D(CIRCULO_RITUAL)
    const soltas = faiscas(c, 40, c.r * 6, -c.r * 2, 0.6)
    return (t) => {
      const { g, x, y, r } = c
      g.globalCompositeOperation = 'lighter'
      const abre = suave(t / 0.9)
      brilho(g, x, y, r * 5, c.vivo, 0.5 * abre)
      const arco = (raio: number, giro: number, largura: number) => {
        g.strokeStyle = rgba(c.claro, 0.95)
        g.lineWidth = largura
        g.beginPath()
        g.arc(x, y, raio, giro, giro + TAU * abre)
        g.stroke()
      }
      arco(r * 2.1, t * 0.5, 2)
      // O anel de letras aparece como um leque que se fecha.
      g.save()
      g.translate(x, y)
      g.rotate(-Math.PI / 2 - t * 0.2)
      if (abre < 1) {
        g.beginPath()
        g.moveTo(0, 0)
        g.arc(0, 0, r * 5, 0, TAU * abre)
        g.clip()
      }
      g.rotate(Math.PI / 2)
      g.scale((r * 4.5) / 54, (r * 4.5) / 54)
      g.translate(-32, -32)
      g.fillStyle = rgba(c.claro, 0.95)
      g.fill(circulo, 'evenodd')
      g.restore()
      // Estrela de cinco pontas, uma para cada elemento.
      const ponta = (i: number, raio: number): [number, number] => {
        const ang = -Math.PI / 2 + (i / 5) * TAU + t * 0.25
        return [x + Math.cos(ang) * raio, y + Math.sin(ang) * raio]
      }
      linha(g, ate(lista(41, (i) => {
        const [de, para] = [ponta((Math.floor(i / 8) * 2) % 5, r * 3.05), ponta((Math.floor(i / 8) * 2 + 2) % 5, r * 3.05)]
        return [de[0] + (para[0] - de[0]) * ((i % 8) / 8), de[1] + (para[1] - de[1]) * ((i % 8) / 8)] as [number, number]
      }), t / 0.9), rgba(c.vivo, 0.9), 2)
      simbolos.forEach(({ cor, desenho }, i) => {
        const p = suave((t - 0.15 - i * 0.16) / 0.35)
        const [sx, sy] = ponta(i, r * 5.4)
        const e = (r * 1.5 * p) / 64
        brilho(g, sx, sy, r * 1.4 * p, cor, 0.45)
        g.save()
        g.translate(sx - 32 * e, sy - 32 * e)
        g.scale(e, e)
        g.fillStyle = rgba(cor, p)
        g.fill(desenho, 'evenodd')
        g.restore()
      })
      soltas(t)
    }
  },
  espiral(c) {
    const soltas = lista(120, (i) => ({ braco: (i % 3) * (TAU / 3), longe: entre(0.6, 8), tam: entre(1.5, 4), some: entre(1.4, 2.4) }))
    return (t) => {
      const { g, x, y, r } = c
      g.globalCompositeOperation = 'lighter'
      brilho(g, x, y, r * 4, c.vivo, 0.5 * suave(t / 0.5))
      const cresce = suave(t / 1.3)
      for (let b = 0; b < 3; b++) {
        const pontos = lista(60, (i): [number, number] => {
          const d = (i / 59) * cresce
          const ang = b * (TAU / 3) + d * 7 - t * 1.8
          return [x + Math.cos(ang) * d * r * 8, y + Math.sin(ang) * d * r * 8]
        })
        linha(g, pontos, rgba(c.vivo, 0.25), 11)
        linha(g, pontos, rgba(c.claro, 0.9), 3)
      }
      for (const s of soltas) {
        const d = Math.min(s.longe, 8 * cresce)
        const ang = s.braco + (d / 8) * 7 - t * 1.8 + 0.12
        brilho(g, x + Math.cos(ang) * d * r, y + Math.sin(ang) * d * r, s.tam * 4, c.claro, 1 - t / s.some)
      }
    }
  },
  ouro(c) {
    const moedas = lista(80, () => ({ x: entre(0, c.l), cai: entre(0, 0.9), v: entre(0.5, 1), tam: entre(5, 11), giro: entre(0, TAU), gira: entre(5, 11) }))
    const soltas = faiscas({ ...c, vivo: OURO, claro: [255, 245, 200] }, 50, c.r * 7, c.r)
    return (t) => {
      const { g } = c
      brilho(g, c.x, c.y, c.r * 6, OURO, 0.6 * suave(t / 0.4))
      for (const m of moedas) {
        const p = t - m.cai
        if (p < 0) continue
        const y = -20 + p * c.a * 0.55 * m.v + p * p * c.a * 0.25
        const vira = Math.cos(m.giro + p * m.gira)
        g.fillStyle = rgba(misturar([150, 90, 10], [255, 235, 140], Math.abs(vira)), 1)
        g.beginPath()
        g.ellipse(m.x, y, m.tam * Math.max(0.15, Math.abs(vira)), m.tam, 0, 0, TAU)
        g.fill()
        g.strokeStyle = 'rgba(120,70,5,.8)'
        g.lineWidth = 1.2
        g.stroke()
      }
      g.globalCompositeOperation = 'lighter'
      soltas(t)
    }
  },
  cristais(c) {
    const pontas = lista(18, (i) => ({ ang: (i / 18) * TAU + entre(-0.12, 0.12), comprido: entre(2.6, 5.5), largo: entre(0.25, 0.5), nasce: entre(0, 0.3), tom: Math.random() }))
    const soltas = faiscas(c, 45, c.r * 8, c.r)
    return (t) => {
      const { g, x, y, r } = c
      brilho(g, x, y, r * 7, c.vivo, 0.55 * suave(t / 0.4))
      for (const p of pontas) {
        const d = p.comprido * r * suave((t - p.nasce) / 0.4)
        if (d <= 0) continue
        const [cos, sen, w] = [Math.cos(p.ang), Math.sin(p.ang), p.largo * r]
        const ponto = (longe: number, lado: number): [number, number] => [x + cos * longe - sen * lado, y + sen * longe + cos * lado]
        for (const [lado, cor] of [[1, misturar(c.vivo, c.claro, p.tom)], [-1, misturar(c.vivo, c.escuro, 0.35)]] as const) {
          g.fillStyle = rgba(cor, 0.85)
          g.beginPath()
          for (const q of [ponto(r * 0.6, 0), ponto(d * 0.7, lado * w), ponto(d, 0)]) g.lineTo(...q)
          g.fill()
        }
        linha(g, [ponto(r * 0.6, 0), ponto(d, 0)], rgba(c.claro, 0.9), 1.2)
      }
      g.globalCompositeOperation = 'lighter'
      soltas(t)
    }
  },
  pulso(c) {
    const gotas = lista(70, () => ({ ang: entre(0, TAU), v: entre(2, 9), tam: entre(0.06, 0.26), batida: Math.random() < 0.5 ? 0 : 0.75 }))
    const cor = misturar(SANGUE, [255, 60, 60], 0.35)
    return (t) => {
      const { g, x, y, r } = c
      brilho(g, x, y, r * 6, cor, 0.6 * suave(t / 0.3))
      for (const s of [0, 0.2, 0.75, 0.95]) anel(g, x, y, r * 10 * suave((t - s) / 1.2), 10 * (1 - limitar((t - s) / 1.2)) + 1, cor, t > s ? 1 - (t - s) / 1.2 : 0)
      for (const o of gotas) {
        const p = (t - o.batida) / 1.5
        if (p <= 0 || p >= 1) continue
        const d = suave(p) * o.v * r
        g.fillStyle = rgba(cor, 1.6 * (1 - p))
        g.beginPath()
        g.ellipse(x + Math.cos(o.ang) * d, y + Math.sin(o.ang) * d + p * p * r * 2, o.tam * r * (1 + (1 - p)), o.tam * r, o.ang, 0, TAU)
        g.fill()
      }
    }
  },
  fogos(c) {
    const cores: Cor[] = [c.vivo, OURO, [110, 190, 255]]
    const rojoes = [0.3, 0.75, 1.2].map((estoura, i) => ({
      estoura,
      x: limitarTela(c.x + [0, -5, 5][i] * c.r, c.l),
      y: Math.max(c.a * 0.12, c.y - [5, 6.5, 6][i] * c.r),
      cor: cores[i],
      brasas: lista(46, (n) => ({ ang: (n / 46) * TAU, v: entre(2.4, 5) })),
    }))
    return (t) => {
      const { g, r } = c
      g.globalCompositeOperation = 'lighter'
      brilho(g, c.x, c.y, r * 4, c.vivo, 0.5 * suave(t / 0.4))
      for (const f of rojoes) {
        const p = t - f.estoura
        if (p < 0) {
          const s = suave(1 + p / 0.3)
          if (p > -0.3) linha(g, [[c.x + (f.x - c.x) * s * 0.8, c.y + (f.y - c.y) * s * 0.8], [c.x + (f.x - c.x) * s, c.y + (f.y - c.y) * s]], rgba(f.cor, 0.9), 3)
          continue
        }
        const q = p / 1.3
        if (q >= 1) continue
        brilho(g, f.x, f.y, r * 5 * (1 - q), f.cor, 0.5 * (1 - q))
        for (const b of f.brasas) {
          const onde = (v: number): [number, number] => [f.x + Math.cos(b.ang) * suave(v) * b.v * r, f.y + Math.sin(b.ang) * suave(v) * b.v * r + v * v * r * 1.6]
          linha(g, [onde(Math.max(0, q - 0.12)), onde(q)], rgba(f.cor, 1 - q), 2.6)
          brilho(g, ...onde(q), 8, c.claro, 1 - q)
        }
      }
    }
  },
  rachadura(c) {
    const longe = Math.hypot(c.l, c.a) * 0.6
    const fendas = lista(9, (i) => {
      const ang = (i / 9) * TAU + entre(-0.25, 0.25)
      const tronco = torto(c.x, c.y, ang, longe * entre(0.45, 1), 16, c.r * 0.5)
      return { tronco, galhos: [4, 7, 10].map((n) => ({ n, pontos: torto(...tronco[n], ang + entre(-1, 1), c.r * entre(1.5, 4), 5, c.r * 0.3) })) }
    })
    const cacos = lista(30, () => ({ ang: entre(0, TAU), v: entre(1, 5), tam: entre(3, 9), gira: entre(-6, 6) }))
    return (t) => {
      const { g } = c
      // Em três estalos, como o som.
      const abre = t < 0.16 ? 0.3 : t < 0.34 ? 0.6 : 1
      const risco = (pontos: [number, number][], largura: number) => {
        linha(g, pontos.map(([x, y]) => [x + 1.5, y + 1.5]), rgba(c.claro, 0.6), largura)
        linha(g, pontos, 'rgba(0,0,0,.95)', largura)
      }
      for (const { tronco, galhos } of fendas) {
        for (const { n, pontos } of galhos) if (abre * tronco.length > n) risco(pontos, 1.8)
        risco(ate(tronco, abre), 4)
      }
      for (const k of cacos) {
        const d = suave(t / 0.9) * k.v * c.r
        caco(g, c.x + Math.cos(k.ang) * d, c.y + Math.sin(k.ang) * d + t * t * c.r * 2.2, k.tam, k.gira * t, rgba(misturar(c.vivo, c.escuro, 0.5), 1))
      }
    }
  },
  sangue(c) {
    const n = Math.max(12, Math.round(c.l / 34))
    const fios = lista(n, (i) => ({ x: ((i + entre(0.2, 0.8)) / n) * c.l, largo: (c.l / n) * entre(0.3, 0.62), desce: entre(0.14, 0.62), nasce: entre(0, 0.6) }))
    return (t) => {
      const { g } = c
      const cor = g.createLinearGradient(0, 0, 0, c.a * 0.6)
      cor.addColorStop(0, 'rgba(90,0,8,.96)')
      cor.addColorStop(1, 'rgba(170,8,20,.96)')
      g.fillStyle = cor
      const borda = c.a * 0.05 * suave(t / 0.4)
      g.fillRect(0, 0, c.l, borda)
      for (const f of fios) {
        g.fillStyle = cor
        const p = suave((t - f.nasce) / 1.9)
        if (p <= 0) continue
        const [y, w] = [borda + p * f.desce * c.a, f.largo / 2]
        g.beginPath()
        g.moveTo(f.x - w * 2, borda - 1)
        g.quadraticCurveTo(f.x - w * 0.6, borda, f.x - w * 0.55, borda + w * 2)
        g.lineTo(f.x - w * 0.6, y)
        g.arc(f.x, y, w * 0.85, Math.PI * 0.95, Math.PI * 0.05, true)
        g.lineTo(f.x + w * 0.55, borda + w * 2)
        g.quadraticCurveTo(f.x + w * 0.6, borda, f.x + w * 2, borda - 1)
        g.fill()
        brilho(g, f.x - w * 0.25, y, w * 0.6, [255, 170, 170], 0.7)
      }
      brilho(g, c.x, c.y, c.r * 4, SANGUE, 0.7 * suave(t / 0.5))
    }
  },
  cinzas(c) {
    const nuvens = lista(34, () => ({ x: entre(-1.6, 1.6), nasce: entre(0, 1.1), sobe: entre(2, 6), tam: entre(1.2, 2.6), foge: entre(-1.5, 1.5) }))
    const flocos = lista(90, () => ({ x: entre(0, c.l), y: entre(-0.2, 0.8) * c.a, v: entre(40, 130), tam: entre(1.5, 4.5), balanca: entre(0, TAU) }))
    return (t) => {
      const { g, r } = c
      for (const n of nuvens) {
        const p = (t - n.nasce) / 1.5
        if (p <= 0 || p >= 1) continue
        brilho(g, c.x + (n.x + n.foge * p) * r, c.y - p * n.sobe * r, n.tam * r * (0.6 + p), [58, 56, 60], 0.75 * Math.sin(p * Math.PI))
      }
      for (const f of flocos) {
        const x = f.x + Math.sin(f.balanca + t * 2) * 16
        caco(g, x, f.y + f.v * t, f.tam, f.balanca + t, `rgba(190,186,184,${(0.85 * limitar(t * 3)).toFixed(2)})`, 0.7)
      }
      // Brasas que se apagam em volta do dado.
      g.globalCompositeOperation = 'lighter'
      brilho(g, c.x, c.y, r * 3, c.vivo, 0.7 * (1 - t / 1.4))
    }
  },
  curto(c) {
    const faixas = lista(12, () => ({ y: entre(0, c.a), alto: entre(3, 18), nasce: entre(0, 1.1), lado: Math.random() < 0.5 ? -1 : 1, largo: entre(0.25, 0.8) }))
    const arcos = [0, 0.28, 0.9].flatMap((quando) => lista(4, () => ({ quando, pontos: torto(c.x, c.y, entre(0, TAU), c.r * entre(2, 4.5), 9, c.r * 0.5) })))
    const soltas = faiscas(c, 60, c.r * 6, c.r * 6)
    return (t) => {
      const { g } = c
      // Faixas de imagem fora do lugar, que correm para o lado e somem devagar, sem piscar.
      for (const f of faixas) {
        const p = (t - f.nasce) / 1.1
        if (p <= 0 || p >= 1) continue
        const w = f.largo * c.l
        const x = f.lado > 0 ? -w + p * (c.l + w) : c.l - p * (c.l + w)
        const alfa = 0.6 * Math.sin(p * Math.PI)
        g.fillStyle = rgba(c.vivo, alfa)
        g.fillRect(x, f.y, w, f.alto)
        g.fillStyle = `rgba(0,0,0,${alfa.toFixed(3)})`
        g.fillRect(x + 12 * f.lado, f.y + f.alto * 0.5, w, f.alto * 0.7)
      }
      for (const n of [0, 1, 2]) brilho(g, c.x + (n - 1) * c.r, c.y - t * c.r * 2.2, c.r * (1.6 + t), [45, 45, 52], 0.5 * limitar(t * 2))
      g.globalCompositeOperation = 'lighter'
      for (const { quando, pontos } of arcos) {
        const p = (t - quando) / 0.6
        if (p >= 0 && p < 1) raioEletrico(c, ate(pontos, p * 5), 1 - p)
      }
      soltas(t)
    }
  },
  trevas(c) {
    const olhos = lista(9, (i) => {
      const ang = (i / 9) * TAU + entre(-0.2, 0.2)
      const d = entre(4, 7.5) * c.r
      return { x: limitarTela(c.x + Math.cos(ang) * d, c.l), y: limitarTela(c.y + Math.sin(ang) * d, c.a), tam: entre(0.4, 0.85) * c.r, abre: entre(0.5, 1.1) }
    })
    return (t) => {
      const { g } = c
      const fecha = suave(t / 0.9)
      const longe = Math.hypot(c.l, c.a)
      const d = g.createRadialGradient(c.x, c.y, c.r * (6 - 4.2 * fecha), c.x, c.y, longe * (1 - 0.55 * fecha))
      d.addColorStop(0, 'rgba(0,0,0,0)')
      d.addColorStop(1, `rgba(0,0,0,${(0.93 * fecha).toFixed(3)})`)
      g.fillStyle = d
      g.fillRect(0, 0, c.l, c.a)
      for (const o of olhos) {
        const p = suave((t - o.abre) / 0.35) * (1 - suave((t - 2.1) / 0.3))
        if (p <= 0) continue
        brilho(g, o.x, o.y, o.tam * 2.2, c.vivo, 0.5 * p)
        g.fillStyle = rgba(c.claro, 1)
        g.beginPath()
        g.moveTo(o.x - o.tam, o.y)
        g.quadraticCurveTo(o.x, o.y - o.tam * p, o.x + o.tam, o.y)
        g.quadraticCurveTo(o.x, o.y + o.tam * p, o.x - o.tam, o.y)
        g.fill()
        // Todos olham para o dado.
        const ang = Math.atan2(c.y - o.y, c.x - o.x)
        g.fillStyle = '#000'
        g.beginPath()
        g.ellipse(o.x + Math.cos(ang) * o.tam * 0.3, o.y + Math.sin(ang) * o.tam * 0.12, o.tam * 0.13, o.tam * 0.45 * p, 0, 0, TAU)
        g.fill()
      }
    }
  },
  estilhacos(c) {
    const cacos = lista(75, () => ({ ang: entre(0, TAU), v: entre(1.5, 9), tam: entre(0.12, 0.6) * c.r, gira: entre(-7, 7), tom: Math.random() }))
    return (t) => {
      const { g, x, y, r } = c
      anel(g, x, y, r * 8 * suave(t / 0.7), 3, c.claro, 1 - t / 0.7)
      brilho(g, x, y, r * 4, c.vivo, 0.7 * (1 - t / 1.2))
      for (const k of cacos) {
        const d = suave(t / 1) * k.v * r
        const cor = misturar(k.tom < 0.5 ? c.escuro : c.vivo, c.claro, k.tom * 0.7)
        caco(g, x + Math.cos(k.ang) * d, y + Math.sin(k.ang) * d + t * t * r * 3.4, k.tam, k.ang + k.gira * t, rgba(cor, 0.9), 0.5)
      }
    }
  },
}

/** Nada importante some para fora da tela. */
function limitarTela(v: number, tamanho: number): number {
  return Math.max(tamanho * 0.08, Math.min(tamanho * 0.92, v))
}

function escrever(c: Cena, t: number, falha: boolean) {
  const { g, frase } = c
  const p = limitar((t - 0.05) / 0.35)
  if (!p) return
  const letra = (tamanho: number) => `italic 800 ${tamanho}px "Archivo Variable", system-ui, sans-serif`
  g.font = letra(100)
  const largura100 = g.measureText(frase).width
  const tamanho = Math.min(c.r * 1.5, (c.l * 0.86 * 100) / largura100)
  g.font = letra(tamanho)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const meia = (largura100 * tamanho) / 200 + c.l * 0.05
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha *= p
  // A vitória salta para a frente; a falha cai e fica torta.
  g.translate(Math.max(meia, Math.min(c.l - meia, c.x)), c.fraseY - (falha ? (1 - suave(p)) * c.r * 1.5 : 0))
  if (falha) g.rotate(0.045 * suave((t - 0.35) / 0.5))
  else {
    const e = 1 + 0.9 * (1 - suave(p)) + 0.05 * Math.sin(limitar((t - 0.4) / 0.4) * Math.PI)
    g.scale(e, e)
  }
  g.strokeStyle = 'rgba(0,0,0,.9)'
  g.lineWidth = tamanho * 0.2
  g.strokeText(frase, 0, 0)
  const cor = g.createLinearGradient(0, -tamanho / 2, 0, tamanho / 2)
  cor.addColorStop(0, falha ? rgba(c.claro, 1) : '#fff')
  cor.addColorStop(1, rgba(falha ? misturar(c.vivo, [90, 90, 95], 0.45) : misturar(c.vivo, c.claro, 0.35), 1))
  g.fillStyle = cor
  g.fillText(frase, 0, 0)
}

/** Prepara uma animação; quem ela devolve pinta o instante `t` (em segundos). */
export function prepararCritico(qual: Animacao, falha: boolean, c: Cena): (t: number) => void {
  const pintar = ANIMACOES[qual](c)
  return (t) => {
    const { g } = c
    g.save()
    g.lineCap = g.lineJoin = 'round'
    g.globalAlpha = Math.min(1, (duracaoDe(qual) - t) / 0.45)
    // Escurece em volta do dado: as cores aparecem também num tema claro.
    const longe = c.r * 13
    const d = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, longe)
    d.addColorStop(0, `rgba(0,0,0,${(0.72 * suave(t / 0.3)).toFixed(3)})`)
    d.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = d
    g.fillRect(c.x - longe, c.y - longe, longe * 2, longe * 2)
    g.save()
    pintar(t)
    g.restore()
    escrever(c, t, falha)
    g.restore()
  }
}
