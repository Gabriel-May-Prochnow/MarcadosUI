// Bancada dos testes de luz, portas, paredes e névoa: monta uma cena, calcula o que o mestre decide e o que a
// tela do jogador mostra, e compara os dois com uma conta à parte, lenta e simples. Só os testes usam.

import { conferirNevoa, tokenCoberto } from '../../mesa/nevoa'
import { cenaParaJogador, cenaSchema, cenaVazia, tokenSchema, type Cena, type Parede, type Token } from './cena'
import { achatamento } from './chao'
import { comLuzes, Observador, Recebido, type Olhar } from './recorte'
import { naVista, vistasDe, type Segmento } from './visao'

export type Ponto = { x: number; y: number }
/** Casa da grade de teste: 16 × 8 casas de 80 pixels, 1 metro cada. */
export const CASA = 80
export const MAPA = { imagem: 'a'.repeat(64), largura: 1280, altura: 640, video: false }
export const casa = (coluna: number, linha: number): Ponto => ({ x: (coluna + 0.5) * CASA, y: (linha + 0.5) * CASA })

export function cenaDeTeste(extra: Partial<Cena> = {}): Cena {
  const c = cenaVazia()
  Object.assign(c.grade, { tamanho: CASA, metros: 1 })
  return Object.assign(c, { mapa: { ...MAPA }, visaoLigada: true }, extra)
}
export const token = (id: string, p: Ponto, extra: Partial<Token> = {}): Token => tokenSchema.parse({ id, nome: id, imagem: null, cor: '#ffffff', tamanho: 1, jogadorMove: true, ...p, ...extra })
let n = 0
export const parede = (x1: number, y1: number, x2: number, y2: number, porta: Parede['porta'] = null): Parede => ({ id: `p${n++}`, x1, y1, x2, y2, porta })
export const luz = (p: Ponto, metros: number, lado: { abertura?: number; rumo?: number } = {}): Cena['luzes'][number] => ({ id: `l${n++}`, ...p, metros, ...lado })
/** Lanterna: ilumina `metros` para o lado `rumo`. */
export const lanterna = (metros: number, rumo: number, abertura = 60): Partial<Token> => ({ luz: metros, fonte: { tipo: null, nome: 'Lanterna', metros, abertura, rumo, cor: '#ffffff' } })

/** Distância do ponto ao segmento. */
function distancia(p: Ponto, s: Segmento): number {
  const [dx, dy] = [s.x2 - s.x1, s.y2 - s.y1]
  const u = Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - s.x1 - u * dx, p.y - s.y1 - u * dy)
}
/** A reta de `a` até `b` encosta nesta parede? */
function cruza(a: Ponto, b: Ponto, s: Segmento): boolean {
  const lado = (p: Ponto, q: Ponto, x: number, y: number) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x)
  const [c, d] = [{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }]
  return lado(a, b, c.x, c.y) * lado(a, b, d.x, d.y) <= 0 && lado(c, d, a.x, a.y) * lado(c, d, b.x, b.y) <= 0
}

/** O que deveria aparecer, ponto a ponto, sem polígonos nem atalhos. */
export function gabarito(c: Cena, olhos: string[]) {
  const paredes = c.paredes.filter((p) => p.porta !== 'aberta')
  const pixels = CASA_POR_METRO(c)
  const dentro = (p: Ponto) => ({ x: Math.max(1, Math.min(c.mapa!.largura - 1, p.x)), y: Math.max(1, Math.min(c.mapa!.altura - 1, p.y)) })
  const alcanca = (de: Ponto, p: Ponto, raio: number) => {
    if (Math.hypot(de.x - p.x, de.y - p.y) > raio) return false
    const o = dentro(de)
    return !paredes.some((s) => distancia(o, s) > 0.5 && cruza(o, p, s))
  }
  const corpo = (t: Token) => (t.tamanho * c.grade.tamanho) / 2
  const luzes = [
    ...c.tokens.filter((t) => t.luz !== null && !t.oculto).map((t) => ({ x: t.x, y: t.y, raio: t.luz! * pixels + corpo(t), perto: corpo(t), lado: t.fonte })),
    ...c.luzes.map((l) => ({ x: l.x, y: l.y, raio: l.metros * pixels + 0.05 * c.grade.tamanho, perto: 0.05 * c.grade.tamanho, lado: l })),
  ]
  // O leque pelo produto escalar, e não pelo ângulo de cada ponto como em `visao.ts`.
  const noLeque = (l: (typeof luzes)[number], p: Ponto) => {
    const [dx, dy] = [p.x - l.x, p.y - l.y]
    const longe = Math.hypot(dx, dy)
    if ((l.lado?.abertura ?? 360) >= 360 || longe <= l.perto) return true
    const [rumo, meia] = [((l.lado!.rumo ?? 0) * Math.PI) / 180, ((l.lado!.abertura ?? 360) * Math.PI) / 360]
    return dx * Math.cos(rumo) + dy * Math.sin(rumo) >= longe * Math.cos(meia)
  }
  const quem = c.tokens.filter((t) => olhos.includes(t.id))
  const coberto = c.nevoa.ligada ? conferirNevoa(c.nevoa.areas) : () => false
  return (p: Ponto) =>
    !coberto(p.x, p.y) &&
    (!c.visaoLigada ||
      quem.some((t) => {
        if (t.alcance === null && !c.escuro) return alcanca(t, p, Infinity)
        if (alcanca(t, p, (t.alcance ?? 0) * pixels + corpo(t))) return true
        return alcanca(t, p, Infinity) && luzes.some((l) => noLeque(l, p) && alcanca(l, p, l.raio))
      }))
}
const CASA_POR_METRO = (c: Cena) => c.grade.tamanho / c.grade.metros

export interface Tela {
  olhar: Olhar | null
  /** O que sai do mestre para o jogador, como chega do outro lado. */
  cena: Cena
  /** O que a tela do jogador deixa ver neste ponto e quais tokens desenha. */
  mostra(p: Ponto): boolean
  tokens: string[]
}

/** A tela de um jogador que enxerga por `olhos`. */
export function telaDe(c: Cena, olhos: string[], recebido = new Recebido(), observador = new Observador(), de?: (t: Token) => Ponto): Tela {
  const olhar = observador.olhar(c, olhos, MAPA, de)
  const { cena, luzes } = recebido.recortar(c, cenaParaJogador(c, false), 'c1', olhar, { seus: olhos, move: olhos, nome: 'Ana' }, () => 1)
  const chegou = cenaSchema.parse(JSON.parse(JSON.stringify(cena)))
  const vistas = c.visaoLigada ? vistasDe(comLuzes(chegou, luzes), olhos, de ?? ((t) => t)) : null
  const coberto = c.nevoa.ligada ? conferirNevoa(chegou.nevoa.areas) : () => false
  const meio = (t: Token) => (t.tamanho * c.grade.tamanho) / 2
  return {
    olhar,
    cena: chegou,
    mostra: (p) => !coberto(p.x, p.y) && (!vistas || vistas.some((v) => naVista(v, p, 0))),
    tokens: chegou.tokens.filter((t) => olhos.includes(t.id) || (vistas && !t.objeto ? vistas.some((v) => naVista(v, t, meio(t), (p) => !coberto(p.x, p.y))) : !tokenCoberto(coberto, t, meio(t), achatamento(c.grade)))).map((t) => t.id),
  }
}

export interface Diferenca {
  /** Pontos do mapa conferidos, longe da borda da vista. */
  pontos: number
  mestre: Ponto[]
  jogador: Ponto[]
  /** Token que foi para o jogador sem nenhuma parte à vista, ou que não foi com a maior parte à vista. */
  tokens: string[]
}

/** Compara mestre e jogador com o gabarito no mapa inteiro. Em cima da borda, `folga` pixels não contam. */
export function comparar(c: Cena, olhos: string[], passo = 40, folga = 4): Diferenca {
  const certo = gabarito(c, olhos)
  const tela = telaDe(c, olhos)
  const r: Diferenca = { pontos: 0, mestre: [], jogador: [], tokens: [] }
  const { largura, altura } = c.mapa!
  const volta = [[folga, 0], [-folga, 0], [0, folga], [0, -folga], [folga, folga], [-folga, folga], [folga, -folga], [-folga, -folga]]
  for (let y = passo * 0.4; y < altura; y += passo) {
    for (let x = passo * 0.3; x < largura; x += passo) {
      const ve = certo({ x, y })
      if (volta.some(([dx, dy]) => certo({ x: x + dx, y: y + dy }) !== ve)) continue
      r.pontos++
      if (tela.olhar && tela.olhar.ve({ x, y }) !== ve) r.mestre.push({ x, y })
      if (tela.mostra({ x, y }) !== ve) r.jogador.push({ x, y })
    }
  }
  for (const t of c.tokens) {
    if (olhos.includes(t.id) || t.oculto || t.objeto) continue
    const meio = (t.tamanho * c.grade.tamanho) / 2
    let [vistos, todos] = [0, 0]
    for (let j = -0.95; j < 1; j += 0.1) for (let i = -0.95; i < 1; i += 0.1) {
      const p = { x: t.x + i * meio, y: t.y + j * meio }
      if (p.x < 0 || p.y < 0 || p.x > largura || p.y > altura) continue
      todos++
      if (certo(p)) vistos++
    }
    if (!vistos && tela.cena.tokens.some((x) => x.id === t.id)) r.tokens.push(`${t.id} foi sem aparecer`)
    if (vistos > todos * 0.6 && !tela.tokens.includes(t.id)) r.tokens.push(`${t.id} sumiu com ${vistos} de ${todos} à vista`)
  }
  return r
}

/** Números sorteados que se repetem com a mesma semente. */
export function sorteio(semente: number) {
  let s = (semente * 48271 + 11) % 2147483647 || 1
  const numero = (ate = 1) => ((s = (s * 16807) % 2147483647) / 2147483647) * ate
  return { numero, entre: (a: number, b: number) => a + numero(b - a), sim: (chance: number) => numero() < chance, um: <T>(lista: T[]): T => lista[Math.floor(numero(lista.length))] }
}

/** Uma cena sorteada: salas, cavernas, riscos soltos, paredes grossas, portas, luzes, névoa e tokens de todo tamanho. */
export function cenaSorteada(semente: number): { cena: Cena; olhos: string[]; tipo: string } {
  const { numero, entre, sim, um } = sorteio(semente)
  const tipo = um(['salas', 'caverna', 'riscos', 'grossas', 'pequenas'])
  const paredes: Parede[] = []
  const porta = (): Parede['porta'] => um(['aberta', 'fechada'])
  const comVao = (x1: number, y1: number, x2: number, y2: number) => {
    const em = (u: number): [number, number] => [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u]
    if (sim(0.5)) return void paredes.push(parede(x1, y1, x2, y2))
    const [a, b] = [em(entre(0.1, 0.4)), em(entre(0.5, 0.9))]
    paredes.push(parede(x1, y1, ...a), parede(...b, x2, y2))
    if (sim(0.8)) paredes.push(parede(...a, ...b, porta()))
  }
  if (tipo === 'salas' || tipo === 'pequenas') {
    const lado = tipo === 'salas' ? 320 : 160
    for (let x = lado; x < 1280; x += lado) for (let y = 0; y < 640; y += lado) if (sim(0.7)) comVao(x, y, x, y + lado)
    for (let y = lado; y < 640; y += lado) for (let x = 0; x < 1280; x += lado) if (sim(0.7)) comVao(x, y, x + lado, y)
  } else if (tipo === 'grossas') {
    for (const x of [320, 640, 960]) if (sim(0.8)) {
      const [g, y1] = [entre(4, 24), entre(100, 400)]
      for (const q of [x, x + g]) paredes.push(parede(q, 0, q, y1), parede(q, y1 + 90, q, 640))
      if (sim(0.5)) paredes.push(parede(x, y1, x, y1 + 90, porta()))
      paredes.push(parede(x, y1, x + g, y1), parede(x, y1 + 90, x + g, y1 + 90))
    }
  } else if (tipo === 'caverna') {
    for (let k = 0; k < 4; k++) {
      let [x, y, rumo] = [entre(100, 1180), entre(50, 590), entre(0, 6.28)]
      for (let i = 0; i < 25; i++) {
        rumo += entre(-0.7, 0.7)
        const [x2, y2] = [x + Math.cos(rumo) * entre(6, 45), y + Math.sin(rumo) * entre(6, 45)]
        paredes.push(parede(x, y, x2, y2))
        ;[x, y] = [x2, y2]
      }
    }
  } else for (let i = 0; i < 14; i++) paredes.push(parede(entre(0, 1280), entre(0, 640), entre(0, 1280), entre(0, 640), sim(0.2) ? porta() : null))
  const lugar = (): Ponto => (sim(0.6) ? casa(Math.floor(numero(16)), Math.floor(numero(8))) : { x: entre(0, 1280), y: entre(0, 640) })
  const tokens = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) =>
    token(id, lugar(), { tamanho: um([0.5, 1, 1, 1, 2, 3]), alcance: sim(0.4) ? um([0, 1, 3, 6]) : null, luz: sim(0.3) ? um([0.5, 2, 5]) : null, oculto: id > 'c' && sim(0.3) }),
  )
  const areas: Cena['nevoa']['areas'] = Array.from({ length: Math.floor(entre(1, 5)) }, (_, i) => {
    const modo = i && sim(0.4) ? ('cobrir' as const) : ('revelar' as const)
    const ponta = um([undefined, 'quadrada', 'losango'] as const)
    const pontos = Array.from({ length: 8 }, (_, k) => entre(0, k % 2 ? 640 : 1280))
    return sim(0.5) ? { modo, x: entre(0, 700), y: entre(0, 300), l: entre(100, 700), a: entre(100, 500) } : { modo, pontos, largura: entre(60, 300), ...(ponta && { ponta }) }
  })
  const cena = cenaDeTeste({
    paredes,
    tokens,
    escuro: sim(0.6),
    luzes: Array.from({ length: Math.floor(numero(4)) }, () => luz(lugar(), um([1, 3, 6, 10]))),
    nevoa: { ligada: sim(0.3), areas },
  })
  const olhos = sim(0.7) ? ['a'] : ['a', 'b']
  // Por último, para os outros sorteios continuarem os mesmos: metade das luzes aponta para um lado só.
  for (const t of tokens) if (t.luz !== null && sim(0.5)) Object.assign(t, lanterna(t.luz, Math.floor(numero(360)), um([20, 60, 90, 200])))
  for (const l of cena.luzes) if (sim(0.5)) Object.assign(l, { rumo: Math.floor(numero(360)), abertura: um([20, 60, 90, 200]) })
  return { cena, tipo, olhos }
}
