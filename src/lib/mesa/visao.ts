// Paredes, portas e o que cada token enxerga. Puro, testado no Vitest.

import { COR_DA_LUZ, dimensoes, TOKEN_MIN, tokenSchema, type Cena, type Parede, type Token } from './cena'
import { achatamento } from './chao'

export interface Segmento {
  x1: number
  y1: number
  x2: number
  y2: number
}
interface Ponto {
  x: number
  y: number
}

/** Em quantas direções os segmentos são separados. */
const FATIAS = 360

/** Mais perto que isto, em pixels do mapa, o ponto está em cima da parede. */
const EM_CIMA = 0.5

interface Contorno {
  largura: number
  altura: number
}
const beiradas = ({ largura: l, altura: a }: Contorno): Segmento[] => [
  { x1: 0, y1: 0, x2: l, y2: 0 },
  { x1: l, y1: 0, x2: l, y2: a },
  { x1: l, y1: a, x2: 0, y2: a },
  { x1: 0, y1: a, x2: 0, y2: 0 },
]

/** Onde uma parede passa por cima de outra, ou da beirada do mapa: ali também há uma quina. */
export function cruzamentos(segmentos: Segmento[], contorno: Contorno): Ponto[] {
  // Em ordem, da esquerda para a direita: cada parede só confere as que começam antes de ela acabar.
  const todos = [...segmentos, ...beiradas(contorno)]
    .map((s) => ({ s, de: Math.min(s.x1, s.x2), ate: Math.max(s.x1, s.x2), topo: Math.min(s.y1, s.y2), base: Math.max(s.y1, s.y2) }))
    .sort((p, q) => p.de - q.de)
  const r: Ponto[] = []
  for (let i = 0; i < todos.length; i++) {
    const { s, ate, topo, base } = todos[i]
    const [dx, dy] = [s.x2 - s.x1, s.y2 - s.y1]
    for (let k = i + 1; k < todos.length && todos[k].de <= ate; k++) {
      if (todos[k].topo > base || todos[k].base < topo) continue
      const o = todos[k].s
      const [ox, oy] = [o.x2 - o.x1, o.y2 - o.y1]
      const det = dx * oy - dy * ox
      if (Math.abs(det) < 1e-9) continue
      const u = ((o.x1 - s.x1) * oy - (o.y1 - s.y1) * ox) / det
      const v = ((o.x1 - s.x1) * dy - (o.y1 - s.y1) * dx) / det
      // Nas pontas já passa um raio.
      if (u > 0 && u < 1 && v > 0 && v < 1) r.push({ x: s.x1 + dx * u, y: s.y1 + dy * u })
    }
  }
  return r
}

/** Área que se vê de um ponto: a luz para em cada segmento. O contorno fecha a conta (a beirada do mapa). */
export function areaVisivel(ponto: Ponto, segmentos: Segmento[], contorno: Contorno, quinas = cruzamentos(segmentos, contorno)): Ponto[] {
  const { largura: l, altura: a } = contorno
  // Da beirada ou de cima de uma parede todos os raios parariam no começo, e não se veria nada.
  const de = { x: Math.max(1, Math.min(l - 1, ponto.x)), y: Math.max(1, Math.min(a - 1, ponto.y)) }
  const todos = [...segmentos, ...beiradas(contorno)]
  // Cada raio só confere os segmentos que ficam na direção dele: com centenas de paredes, a conta inteira travaria o arrasto.
  const fatias: Segmento[][] = Array.from({ length: FATIAS }, () => [])
  const fatia = (ang: number) => Math.floor(((ang + Math.PI) / (2 * Math.PI)) * FATIAS)
  for (const s of todos) {
    const { distancia } = projetar(de, s)
    if (distancia <= EM_CIMA) continue
    const a1 = Math.atan2(s.y1 - de.y, s.x1 - de.x)
    let abertura = Math.atan2(s.y2 - de.y, s.x2 - de.x) - a1
    if (abertura > Math.PI) abertura -= 2 * Math.PI
    if (abertura < -Math.PI) abertura += 2 * Math.PI
    // Em cima da parede (ou quase), a direção das pontas não diz nada: vale para todos os lados.
    const tudo = distancia < 1
    const [i, f] = tudo ? [0, FATIAS - 1] : [fatia(Math.min(a1, a1 + abertura)) - 1, fatia(Math.max(a1, a1 + abertura)) + 1]
    for (let k = i; k <= f; k++) fatias[((k % FATIAS) + FATIAS) % FATIAS].push(s)
  }
  // Um raio em cada ponta e outros dois logo ao lado, para passar rente à quina.
  const angulos = quinas.map((q) => Math.atan2(q.y - de.y, q.x - de.x))
  for (const s of todos) {
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      const ang = Math.atan2(y - de.y, x - de.x)
      angulos.push(ang - 1e-4, ang, ang + 1e-4)
    }
  }
  angulos.sort((x, y) => x - y)
  const pontos: Ponto[] = []
  for (const ang of angulos) {
    const dx = Math.cos(ang)
    const dy = Math.sin(ang)
    let perto = Infinity
    for (const s of fatias[((fatia(ang) % FATIAS) + FATIAS) % FATIAS]) {
      const sx = s.x2 - s.x1
      const sy = s.y2 - s.y1
      const det = dx * sy - dy * sx
      if (Math.abs(det) < 1e-9) continue
      const t = ((s.x1 - de.x) * sy - (s.y1 - de.y) * sx) / det
      const u = ((s.x1 - de.x) * dy - (s.y1 - de.y) * dx) / det
      // A folga só cobre o arredondamento da conta: com mais que isso, o raio rente à quina não passaria dela.
      if (t >= 0 && t < perto && u >= -1e-9 && u <= 1 + 1e-9) perto = t
    }
    if (perto < Infinity) pontos.push({ x: Math.round((de.x + dx * perto) * 10) / 10, y: Math.round((de.y + dy * perto) * 10) / 10 })
  }
  return semSobras(pontos)
}

/** Tira os pontos no meio de uma reta: sobram só as quinas, e a tela desenha bem menos. */
function semSobras(pontos: Ponto[]): Ponto[] {
  const r: Ponto[] = []
  for (const p of pontos) {
    for (let n = r.length; n > 1; n--) {
      const [a, b] = [r[n - 2], r[n - 1]]
      const tamanho = Math.hypot(p.x - a.x, p.y - a.y)
      const segue = (b.x - a.x) * (p.x - b.x) + (b.y - a.y) * (p.y - b.y) >= 0
      if (!segue || Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) > 0.1 * tamanho) break
      r.pop()
    }
    if (!r.length || r[r.length - 1].x !== p.x || r[r.length - 1].y !== p.y) r.push(p)
  }
  return r
}

/** O ponto está dentro da área vista? */
export function enxerga(area: Ponto[], p: Ponto): boolean {
  let dentro = false
  area.forEach((a, i) => {
    const b = area[(i + 1) % area.length]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  })
  return dentro
}

/** O que segura a visão: paredes e portas fechadas. */
export const bloqueios = (cena: Pick<Cena, 'paredes'>): Parede[] => cena.paredes.filter((p) => p.porta !== 'aberta')

/** Quem vai de `a` até `b` em linha reta passa por algum destes? Sair de cima da parede pode; parar em cima, não. */
export function atravessa(paredes: Segmento[], a: Ponto, b: Ponto): boolean {
  const lado = (s: Segmento, p: Ponto) => Math.sign((s.x2 - s.x1) * (p.y - s.y1) - (s.y2 - s.y1) * (p.x - s.x1))
  const doCaminho = (x: number, y: number) => Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x))
  return paredes.some((s) => {
    const de = lado(s, a)
    return de !== 0 && lado(s, b) !== de && doCaminho(s.x1, s.y1) * doCaminho(s.x2, s.y2) <= 0
  })
}

/** Tudo que ilumina: tokens à mostra e as luzes paradas do mapa. */
export const fontesDeLuz = (cena: Pick<Cena, 'tokens' | 'luzes'>): Token[] => [
  ...cena.tokens.filter((t) => t.luz !== null && !t.oculto),
  ...cena.luzes.map((l) => tokenSchema.parse({ id: `luz-${l.id}`, nome: '', imagem: null, cor: '#ffffff', jogadorMove: false, x: l.x, y: l.y, tamanho: TOKEN_MIN, luz: l.metros, fonte: { nome: '', metros: l.metros, ...focoDaLuz(l) } })),
]

/** Para onde a luz vai e a cor dela; sem nada escrito, em volta. */
export const focoDaLuz = (f: { abertura?: number; rumo?: number; cor?: string } | null | undefined) => ({ abertura: f?.abertura ?? 360, rumo: f?.rumo ?? 0, cor: f?.cor ?? COR_DA_LUZ })
export type Foco = ReturnType<typeof focoDaLuz>

/** A luz de um lado só: o leque e, em volta de quem a leva, o próprio lugar dele. */
export interface Cone {
  rumo: number
  abertura: number
  /** Em pixels do mapa. */
  perto: number
}
export const coneDaLuz = ({ abertura, rumo }: Pick<Foco, 'abertura' | 'rumo'>, perto: number): Cone | undefined => (abertura < 360 ? { rumo, abertura, perto } : undefined)

/** `areaVisivel` que lembra os lugares já calculados, enquanto as paredes forem as mesmas. */
export function comMemoria(paredes: Segmento[], contorno: Contorno): (de: Ponto) => Ponto[] {
  const quinas = cruzamentos(paredes, contorno)
  const feitas = new Map<string, Ponto[]>()
  return (de) => {
    const chave = `${de.x} ${de.y}`
    let area = feitas.get(chave)
    if (!area) {
      if (feitas.size > 200) feitas.clear()
      feitas.set(chave, (area = areaVisivel(de, paredes, contorno, quinas)))
    }
    return area
  }
}

/** Parte do mapa que se enxerga (ou se ilumina) de um lugar. */
export interface Vista {
  id: string
  de: Ponto
  area: Ponto[]
  /** A mesma área em texto, para comparar duas vistas. */
  d: string
  /** Em pixels do mapa; null = sem limite. */
  raio: number | null
  /** Na grade isométrica, quantas vezes o círculo do raio aparece encolhido na altura (`chao.ts`); 1 = visto de cima. */
  achatado: number
  /** Só ilumina para um lado. */
  cone?: Cone
  /** Só vale o pedaço que esta luz também alcança. */
  luz?: Vista
}

/** O que estes tokens enxergam, contando as luzes da cena. `de` = de onde cada um olha. */
export function vistasDe(cena: Cena, olhos: string[], de: (t: Token) => Ponto, areaDe = comMemoria(bloqueios(cena), dimensoes(cena))): Vista[] {
  const achatado = achatamento(cena.grade)
  const pixels = (metros: number) => (metros / cena.grade.metros) * cena.grade.tamanho
  const vista = (t: Token, raio: number | null, cone?: Cone): Vista => {
    const p = de(t)
    const area = areaDe(p)
    return { id: t.id, de: { x: p.x, y: p.y }, area, raio, achatado, d: area.map((q, i) => `${i ? 'L' : 'M'}${q.x} ${q.y}`).join('') + 'Z', ...(cone && { cone }) }
  }
  const corpo = (t: Token) => (t.tamanho * cena.grade.tamanho) / 2
  const luzes = fontesDeLuz(cena).map((t) => vista(t, pixels(t.luz!) + corpo(t), coneDaLuz(focoDaLuz(t.fonte), corpo(t))))
  return olhos.flatMap((id) => {
    const t = cena.tokens.find((x) => x.id === id)
    if (!t) return []
    if (t.alcance === null && !cena.escuro) return [vista(t, null)]
    // Como a luz: conta da borda do token.
    const propria = vista(t, pixels(t.alcance ?? 0) + corpo(t))
    return [propria, ...luzes.map((luz) => ({ ...propria, id: `${id}-${luz.id}`, raio: null, luz }))]
  })
}

/** Onde olhar num token, em partes de meio lado. A borda fica de fora: ela encosta na parede sem passar dela. */
const PARTES = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5]]

/** O ponto está a até `folga` do círculo que a vista alcança? */
const noRaio = (v: Vista, p: Ponto, folga = 0) => Math.hypot(p.x - v.de.x, (p.y - v.de.y) * v.achatado) <= v.raio! + folga

/** O ponto está no alcance, sem contar as paredes? No de uma luz de um lado só, dentro do leque dela. */
export function noAlcance(v: Pick<Vista, 'de' | 'raio' | 'achatado' | 'cone'>, p: Ponto): boolean {
  const [dx, dy] = [p.x - v.de.x, (p.y - v.de.y) * v.achatado]
  const longe = Math.hypot(dx, dy)
  if (v.raio !== null && longe > v.raio) return false
  if (!v.cone || longe <= v.cone.perto) return true
  const desvio = Math.abs((((Math.atan2(dy, dx) * 180) / Math.PI - v.cone.rumo) % 360 + 540) % 360 - 180)
  return desvio <= v.cone.abertura / 2
}

/** O contorno do alcance (círculo ou leque), em texto de SVG, para a tela cortar e desenhar igual. */
export function contornoDoAlcance({ de, achatado, cone }: Pick<Vista, 'de' | 'achatado' | 'cone'>, raio: number): string {
  const circulo = (r: number) => `M${de.x - r} ${de.y}A${r} ${r / achatado} 0 1 1 ${de.x + r} ${de.y}A${r} ${r / achatado} 0 1 1 ${de.x - r} ${de.y}Z`
  if (!cone) return circulo(raio)
  const na = (graus: number) => `${de.x + Math.cos((graus * Math.PI) / 180) * raio} ${de.y + (Math.sin((graus * Math.PI) / 180) * raio) / achatado}`
  const [a, b] = [cone.rumo - cone.abertura / 2, cone.rumo + cone.abertura / 2]
  return `M${de.x} ${de.y}L${na(a)}A${raio} ${raio / achatado} 0 ${cone.abertura > 180 ? 1 : 0} 1 ${na(b)}Z${circulo(Math.min(cone.perto, raio))}`
}

function pontoNaVista(v: Vista, p: Ponto): boolean {
  return noAlcance(v, p) && enxerga(v.area, p) && (!v.luz || pontoNaVista(v.luz, p))
}

/** Alguma parte de um token (centro e meio lado) aparece nesta vista? `conta`: a parte está fora da névoa. */
export function naVista(v: Vista, p: Ponto, meioLado: number, conta: (p: Ponto) => boolean = () => true): boolean {
  if (v.raio !== null && !noRaio(v, p, meioLado)) return false
  return (meioLado ? PARTES : PARTES.slice(0, 1)).some(([x, y]) => {
    const parte = { x: p.x + x * meioLado, y: p.y + (y * meioLado) / v.achatado }
    return pontoNaVista(v, parte) && conta(parte)
  })
}

/** Distância do ponto ao segmento e a posição (0 a 1) do lugar mais perto nele. */
export function projetar(p: Ponto, s: Segmento): { distancia: number; u: number } {
  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  const tamanho = dx * dx + dy * dy
  const u = tamanho ? Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / tamanho)) : 0
  return { distancia: Math.hypot(p.x - (s.x1 + u * dx), p.y - (s.y1 + u * dy)), u }
}

/** Ponta de parede mais perto, para as paredes se encontrarem sem deixar fresta; sem nenhuma, o próprio ponto. */
export function grudar(paredes: Segmento[], p: Ponto, folga: number): Ponto {
  let melhor = p
  let menor = folga
  for (const s of paredes) {
    for (const q of [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]) {
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (d <= menor) [melhor, menor] = [q, d]
    }
  }
  return melhor
}

/** Onde a ponta de uma parede nova fica: na ponta de outra ou, sem nenhuma perto, encostada no meio dela. */
export function encostar(paredes: Segmento[], p: Ponto, folga: number): Ponto {
  const ponta = grudar(paredes, p, folga)
  if (ponta !== p) return ponta
  const perto = paredes.map((s) => ({ s, ...projetar(p, s) })).sort((a, b) => a.distancia - b.distancia)[0]
  return perto && perto.distancia <= folga ? noSegmento(perto.s, perto.u) : p
}

const noSegmento = (s: Segmento, u: number): Ponto => ({ x: s.x1 + (s.x2 - s.x1) * u, y: s.y1 + (s.y2 - s.y1) * u })
const comprimento = (s: Segmento) => Math.hypot(s.x2 - s.x1, s.y2 - s.y1)

/** Trecho de `parede` (0 a 1) que corre junto de `s`, a no máximo `folga` dele; null = nenhum. */
function trechoJunto(parede: Segmento, s: Segmento, folga: number): [number, number] | null {
  const [cp, cs] = [comprimento(parede), comprimento(s)]
  if (!cp || !cs) return null
  const [dx, dy] = [(s.x2 - s.x1) / cs, (s.y2 - s.y1) / cs]
  // Quase paralelas: até uns 10 graus.
  if (Math.abs(dx * (parede.y2 - parede.y1) - dy * (parede.x2 - parede.x1)) > 0.17 * cp) return null
  const ao = (x: number, y: number) => (x - s.x1) * dx + (y - s.y1) * dy
  const [t1, t2] = [ao(parede.x1, parede.y1), ao(parede.x2, parede.y2)]
  const us = [(0 - t1) / (t2 - t1), (cs - t1) / (t2 - t1)].map((u) => Math.max(0, Math.min(1, u))).sort((a, b) => a - b)
  if ((us[1] - us[0]) * cp < 0.5) return null
  const longe = us.some((u) => {
    const q = noSegmento(parede, u)
    return Math.abs(dx * (q.y - s.y1) - dy * (q.x - s.x1)) > folga
  })
  return longe ? null : [us[0], us[1]]
}

/** Tira das paredes o trecho que corre junto de `s`; o que sobra dos lados continua. */
function semTrecho<T extends Segmento>(paredes: T[], s: Segmento, folga: number, copiar: (p: T, novo: Segmento) => T): T[] {
  return paredes.flatMap((p) => {
    const junto = trechoJunto(p, s, folga)
    if (!junto) return [p]
    return [[0, junto[0]], [junto[1], 1]]
      .filter(([de, ate]) => (ate - de) * comprimento(p) >= 0.5)
      .map(([de, ate]) => {
        const [a, b] = [noSegmento(p, de), noSegmento(p, ate)]
        return copiar(p, { x1: a.x, y1: a.y, x2: b.x, y2: b.y })
      })
  })
}

/** Só o que ainda não tem parede nem porta: salas vizinhas dividem a mesma parede, sem uma por cima da outra. */
export function semRepetir(paredes: Segmento[], novas: Segmento[]): Segmento[] {
  return paredes.reduce((restam, p) => semTrecho(restam, p, 1, (_, s) => s), novas)
}

/**
 * Põe uma porta. Marcada em cima de paredes, abre o vão em todas que passam ali, a até `grossura` uma da
 * outra (os dois lados de uma parede grossa); fora de parede, fica solta.
 */
export function comPorta(paredes: Parede[], porta: Segmento, folga: number, novoId: () => string, grossura = 1): Parede[] {
  const guia = paredes
    .filter((s) => !s.porta && trechoJunto(s, porta, folga * 2))
    .map((s) => ({ s, d: projetar(noSegmento(porta, 0.5), s).distancia }))
    .sort((x, y) => x.d - y.d)[0]?.s
  let vao = porta
  if (guia) {
    // Na reta da parede; perto de uma ponta (de um canto ou de um vão já aberto), nela.
    const c2 = comprimento(guia) ** 2
    const naReta = [[porta.x1, porta.y1], [porta.x2, porta.y2]].map(([x, y]) =>
      noSegmento(guia, ((x - guia.x1) * (guia.x2 - guia.x1) + (y - guia.y1) * (guia.y2 - guia.y1)) / c2),
    )
    const pontas = naReta.map((q) => grudar(paredes, q, folga))
    // Porta pequena, com as duas pontas no mesmo canto: fica do tamanho marcado.
    const [p1, p2] = Math.hypot(pontas[0].x - pontas[1].x, pontas[0].y - pontas[1].y) >= 1 ? pontas : naReta
    vao = { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
  }
  return [...semTrecho(paredes, vao, grossura, (p, s) => ({ ...p, ...s, id: novoId() })), { id: novoId(), ...vao, porta: 'fechada' }]
}

/** Abre ou fecha uma porta. Ao abrir, sai o que estiver por cima do vão: outra parede ali seguraria a visão. */
export function usarPorta(paredes: Parede[], id: string, novoId: () => string, grossura = 1): Parede[] {
  const porta = paredes.find((p) => p.id === id && p.porta)
  if (!porta) return paredes
  if (porta.porta === 'aberta') return paredes.map((p) => (p === porta ? { ...p, porta: 'fechada' } : p))
  return paredes.flatMap((p) => (p === porta ? [{ ...p, porta: 'aberta' as const }] : semTrecho([p], porta, grossura, (q, s) => ({ ...q, ...s, id: novoId() }))))
}

/** Apaga uma parede. A porta que estava no meio de uma parede vira parede de novo, sem deixar um buraco. */
export function semParede(paredes: Parede[], id: string): Parede[] {
  const alvo = paredes.find((p) => p.id === id)
  const resto = paredes.filter((p) => p !== alvo)
  if (!alvo?.porta) return resto
  let fechada: Parede = { ...alvo, porta: null }
  let emendou = false
  for (const p of [...resto]) {
    if (p.porta) continue
    const junta = emendadas(fechada, p)
    if (!junta) continue
    fechada = { ...p, ...junta }
    resto.splice(resto.indexOf(p), 1)
    emendou = true
  }
  return emendou ? [...resto, fechada] : resto
}

/** Duas paredes que seguem na mesma reta, uma do fim da outra, numa só; null = não seguem. */
function emendadas(a: Segmento, b: Segmento): Segmento | null {
  const pontas = (s: Segmento): Ponto[] => [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]
  for (const [i, p] of pontas(a).entries()) {
    for (const [k, q] of pontas(b).entries()) {
      if (Math.hypot(p.x - q.x, p.y - q.y) > 0.5) continue
      const [de, ate] = [pontas(a)[1 - i], pontas(b)[1 - k]]
      const inteira = { x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }
      const { distancia, u } = projetar(p, inteira)
      if (distancia <= 0.5 && u > 0 && u < 1) return inteira
    }
  }
  return null
}

/** Lados de uma sala nova levados até as paredes retas que já passam ali, para não sobrar fresta entre as duas. */
export function salaEncostada(paredes: Segmento[], sala: Segmento, folga: number): Segmento {
  const eixo = (v: number, valores: number[]) => valores.reduce((m, n) => (Math.abs(n - v) < Math.abs(m - v) ? n : m), valores.length ? valores[0] : v)
  const perto = (v: number, valores: number[]) => eixo(v, valores.filter((n) => Math.abs(n - v) <= folga))
  const xs = paredes.filter((p) => Math.abs(p.x1 - p.x2) < 0.5).map((p) => p.x1)
  const ys = paredes.filter((p) => Math.abs(p.y1 - p.y2) < 0.5).map((p) => p.y1)
  return { x1: perto(sala.x1, xs), y1: perto(sala.y1, ys), x2: perto(sala.x2, xs), y2: perto(sala.y2, ys) }
}

/** Luz parada que está neste ponto. */
export const luzPerto = (luzes: Cena['luzes'], p: Ponto, folga: number) => luzes.find((l) => Math.hypot(l.x - p.x, l.y - p.y) <= folga * 1.2)

/** Uma luz em cima da parede clarearia os dois lados: sai um pouco dela, para o lado em que foi posta. */
export function longeDaParede(paredes: Segmento[], p: Ponto, minimo: number): Ponto {
  let q = p
  // A segunda volta é para os cantos, onde sair de uma encosta na outra.
  for (let volta = 0; volta < 2; volta++) {
    for (const s of paredes) {
      const { distancia, u } = projetar(q, s)
      if (distancia >= minimo) continue
      const pe = noSegmento(s, u)
      const c = comprimento(s)
      const [dx, dy] = distancia > 0.01 ? [(q.x - pe.x) / distancia, (q.y - pe.y) / distancia] : c ? [-(s.y2 - s.y1) / c, (s.x2 - s.x1) / c] : [1, 0]
      q = { x: pe.x + dx * minimo, y: pe.y + dy * minimo }
    }
  }
  return q
}

/** Parede ou porta mais perto do ponto. */
export function paredePerto(paredes: Parede[], p: Ponto, folga: number): Parede | undefined {
  return paredes
    .map((s) => ({ s, d: projetar(p, s).distancia }))
    .filter(({ d }) => d <= folga)
    .sort((x, y) => x.d - y.d)[0]?.s
}
