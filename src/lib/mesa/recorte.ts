// O que cada jogador pode receber quando há névoa ou visão por personagem: partes do mapa, tokens,
// paredes já vistas. Quem decide é o navegador do mestre; o resto nem sai dele. Puro, testado no Vitest.
//
// O mapa é dividido em células (até 128 por lado) e cada uma em 4 × 4 amostras. Uma célula vai inteira
// se alguma amostra dela estiver à vista: é o tamanho do que pode sobrar além da névoa.

import { iniciativaVista } from './iniciativa'
import { partesDoTraco } from './pincel'
import { bloqueios, comMemoria, coneDaLuz, focoDaLuz, fontesDeLuz, naVista, noAlcance, vistasDe, type Foco, type Segmento, type Vista } from './visao'
import { arrumacao, ondeEstava } from './mapas'
import { dimensoes, imagensDaCena, mapasDa, soInteiros, tokenSchema, vaiInteiro, type Area, type Cena, type MapaNaCena, type Parede, type Token } from './cena'
import { achatamento, noChao } from './chao'

export const AMOSTRAS = 4
const CELULAS_POR_LADO = 128
/** Com vários mapas o conjunto é maior; sem mais células, elas passariam do tamanho de um quadrado. */
const CELULAS_COM_VARIOS = 192
const CELULA_MIN = 8
/** Células por lado de um pedaço, no máximo. */
export const LADO_PEDACO = 16

type Ponto = { x: number; y: number }

/** Divisão do mapa. Conta em pixels da imagem: mudar o tamanho do mapa na mesa não muda as células. */
export interface Malha {
  /** Tamanho da imagem. */
  largura: number
  altura: number
  /** Lado da célula, em pixels da imagem. */
  celula: number
  colunas: number
  linhas: number
  /** Distância entre as amostras, em pixels do mapa na mesa. */
  px: number
  py: number
}

export function malhaDe(cena: Cena, imagem: { largura: number; altura: number } = dimensoes(cena)): Malha {
  const { largura, altura } = imagem
  const mapa = dimensoes(cena)
  const celula = Math.max(CELULA_MIN, Math.ceil(Math.max(largura, altura) / (cena.mapas.length ? CELULAS_COM_VARIOS : CELULAS_POR_LADO)))
  return {
    largura,
    altura,
    celula,
    colunas: Math.ceil(largura / celula),
    linhas: Math.ceil(altura / celula),
    px: ((celula / AMOSTRAS) * mapa.largura) / largura,
    py: ((celula / AMOSTRAS) * mapa.altura) / altura,
  }
}

/** Uma posição por amostra, linha a linha; 1 = à vista. */
export type Amostras = Uint8Array
const largo = (m: Malha) => m.colunas * AMOSTRAS
const alto = (m: Malha) => m.linhas * AMOSTRAS
/** Primeira amostra com o centro em `v` ou depois, sem sair da malha. */
const primeira = (v: number, passo: number, n: number) => Math.max(0, Math.min(n, Math.ceil(v / passo - 0.5)))

function pintarRetangulo(m: Malha, a: Amostras, r: { x: number; y: number; l: number; a: number }, valor: number) {
  const [x0, x1] = [primeira(r.x, m.px, largo(m)), primeira(r.x + r.l, m.px, largo(m))]
  const [y0, y1] = [primeira(r.y, m.py, alto(m)), primeira(r.y + r.a, m.py, alto(m))]
  for (let j = y0; j < y1; j++) a.fill(valor, j * largo(m) + x0, j * largo(m) + x1)
}

/** Preenche como o SVG da tela (`fill-rule: nonzero`). `n` pontos dados por `x(i)` e `y(i)`. */
function pintarPoligono(m: Malha, a: Amostras, n: number, x: (i: number) => number, y: (i: number) => number, valor: number) {
  let [topo, base] = [Infinity, -Infinity]
  for (let i = 0; i < n; i++) [topo, base] = [Math.min(topo, y(i)), Math.max(base, y(i))]
  const j0 = primeira(topo, m.py, alto(m))
  const cruza: { x: number; sentido: number }[][] = Array.from({ length: Math.max(0, primeira(base, m.py, alto(m)) - j0) }, () => [])
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n
    const [xa, ya, xb, yb] = [x(i), y(i), x(k), y(k)]
    if (ya === yb) continue
    const [de, ate] = [primeira(Math.min(ya, yb), m.py, alto(m)), primeira(Math.max(ya, yb), m.py, alto(m))]
    for (let j = de; j < ate; j++) cruza[j - j0].push({ x: xa + (((j + 0.5) * m.py - ya) * (xb - xa)) / (yb - ya), sentido: ya < yb ? 1 : -1 })
  }
  cruza.forEach((linha, k) => {
    const j = j0 + k
    linha.sort((p, q) => p.x - q.x)
    let voltas = 0
    linha.forEach((c, i) => {
      voltas += c.sentido
      if (voltas && i + 1 < linha.length) a.fill(valor, j * largo(m) + primeira(c.x, m.px, largo(m)), j * largo(m) + primeira(linha[i + 1].x, m.px, largo(m)))
    })
  })
}

/** Traço de pontas redondas. */
function pintarTraco(m: Malha, a: Amostras, pontos: number[], largura: number, valor: number) {
  const r = largura / 2
  for (let i = 0; i + 3 < pontos.length; i += 2) {
    const [xa, ya, xb, yb] = pontos.slice(i, i + 4)
    const [dx, dy] = [xb - xa, yb - ya]
    const tamanho = dx * dx + dy * dy
    const [x0, x1] = [primeira(Math.min(xa, xb) - r, m.px, largo(m)), primeira(Math.max(xa, xb) + r, m.px, largo(m))]
    const [y0, y1] = [primeira(Math.min(ya, yb) - r, m.py, alto(m)), primeira(Math.max(ya, yb) + r, m.py, alto(m))]
    for (let j = y0; j < y1; j++) {
      const py = (j + 0.5) * m.py - ya
      for (let k = x0; k < x1; k++) {
        const px = (k + 0.5) * m.px - xa
        const u = tamanho ? Math.max(0, Math.min(1, (px * dx + py * dy) / tamanho)) : 0
        if ((px - u * dx) ** 2 + (py - u * dy) ** 2 <= r * r) a[j * largo(m) + k] = valor
      }
    }
  }
}

function pintarArea(m: Malha, a: Amostras, area: Area) {
  const valor = area.modo === 'revelar' ? 1 : 0
  if (!('pontos' in area)) pintarRetangulo(m, a, area, valor)
  else if (area.ponta) for (const p of partesDoTraco(area) ?? []) pintarPoligono(m, a, p.length >> 1, (i) => p[i * 2], (i) => p[i * 2 + 1], valor)
  else if (area.largura) pintarTraco(m, a, area.pontos, area.largura, valor)
  else pintarPoligono(m, a, area.pontos.length >> 1, (i) => area.pontos[i * 2], (i) => area.pontos[i * 2 + 1], valor)
}

/** Guarda a névoa já calculada: ao revelar mais um pedaço, só ele é pintado. */
export class RasterNevoa {
  private malha = ''
  private feitas: string[] = []
  private amostras: Amostras = new Uint8Array()

  calcular(m: Malha, areas: Area[]): Amostras {
    const malha = JSON.stringify(m)
    const chaves = areas.map((a) => JSON.stringify(a))
    if (malha === this.malha && chaves.length === this.feitas.length && this.feitas.every((c, i) => c === chaves[i])) return this.amostras
    const continua = malha === this.malha && this.feitas.length < chaves.length && this.feitas.every((c, i) => c === chaves[i])
    const a = continua ? this.amostras.slice() : new Uint8Array(largo(m) * alto(m))
    for (const area of areas.slice(continua ? this.feitas.length : 0)) pintarArea(m, a, area)
    Object.assign(this, { malha, feitas: chaves, amostras: a })
    return a
  }
}

/** Junta em `a` a parte do mapa que esta vista alcança. */
function pintarVista(m: Malha, a: Amostras, v: Vista) {
  const area = (w: Vista) => {
    const b = new Uint8Array(a.length)
    pintarPoligono(m, b, w.area.length, (i) => w.area[i].x, (i) => w.area[i].y, 1)
    if (w.raio !== null) {
      for (let j = 0, i = 0; j < alto(m); j++) {
        const dy = ((j + 0.5) * m.py - w.de.y) * w.achatado
        for (let k = 0; k < largo(m); k++, i++) if (b[i] && ((k + 0.5) * m.px - w.de.x) ** 2 + dy * dy > w.raio * w.raio) b[i] = 0
        // O leque só depois do círculo: a conta do ângulo é mais cara.
        if (w.cone) for (let k = 0, n = i - largo(m); k < largo(m); k++, n++) if (b[n] && !noAlcance(w, { x: (k + 0.5) * m.px, y: (j + 0.5) * m.py })) b[n] = 0
      }
    }
    return b
  }
  const b = area(v)
  const luz = v.luz && area(v.luz)
  for (let i = 0; i < a.length; i++) if (b[i] && (!luz || luz[i])) a[i] = 1
}

interface OlhoPronto {
  vistas: Vista[]
  amostras: Amostras
  /** Luzes que clareiam alguma coisa que este olho vê. */
  luzes: Token[]
}

/** O que um jogador vê agora. */
export class Olhar {
  constructor(
    readonly malha: Malha,
    /** Névoa e visão juntas. */
    readonly amostras: Amostras,
    /** Só a névoa; null = sem névoa. */
    private nevoa: Amostras | null,
    /** null = visão por personagem desligada. */
    readonly vistas: Vista[] | null,
    readonly luzes: Token[],
    /** Quanto a altura do chão aparece encolhida (`chao.ts`). */
    private achatado = 1,
  ) {}

  private algum(a: Amostras, x: number, y: number, l: number, h: number): boolean {
    const { malha: m } = this
    const faixa = (de: number, ate: number, passo: number, n: number) => {
      const i = Math.max(0, Math.min(n - 1, Math.floor(de / passo)))
      return [i, Math.max(i, Math.min(n - 1, Math.floor(ate / passo)))]
    }
    const [x0, x1] = faixa(x, x + l, m.px, largo(m))
    const [y0, y1] = faixa(y, y + h, m.py, alto(m))
    for (let j = y0; j <= y1; j++) for (let k = x0; k <= x1; k++) if (a[j * largo(m) + k]) return true
    return false
  }

  /** O ponto está à vista? */
  ve(p: Ponto): boolean {
    return this.algum(this.amostras, p.x, p.y, 0, 0)
  }

  /** Alguma parte do retângulo está à vista? */
  toca(x: number, y: number, l: number, a: number): boolean {
    return this.algum(this.amostras, x, y, l, a)
  }

  /** Alguma parte do token está fora da névoa? */
  foraDaNevoa(t: Token, lado: number): boolean {
    const meio = (t.tamanho * lado) / 2
    return !this.nevoa || this.algum(this.nevoa, t.x - meio, t.y - meio / this.achatado, meio * 2, (meio * 2) / this.achatado)
  }

  get temNevoa(): boolean {
    return !!this.nevoa
  }

  semNevoa(p: Ponto): boolean {
    return !this.nevoa || this.algum(this.nevoa, p.x, p.y, 0, 0)
  }

  /** Mesma conta da tela do jogador (`aVista`), mais a névoa. */
  veToken(t: Token, lado: number): boolean {
    if (!this.vistas) return this.foraDaNevoa(t, lado)
    return this.vistas.some((v) => naVista(v, t, (t.tamanho * lado) / 2, (p) => this.semNevoa(p)))
  }
}

/** Calcula o que cada um vê, reaproveitando o que não mudou. */
export class Observador {
  private nevoa = new RasterNevoa()
  private olhos = new Map<string, OlhoPronto>()
  private usados = new Set<string>()
  private paredes = { chave: '', versao: 0, lista: null as unknown }

  /** Chamar antes de olhar por todos; o que ninguém usar até a próxima vez é esquecido. */
  comecar() {
    for (const k of this.olhos.keys()) if (!this.usados.has(k)) this.olhos.delete(k)
    this.usados.clear()
  }

  /** null = sem névoa e sem visão: não há o que esconder. `de` = de onde cada token olha. */
  olhar(cena: Cena, olhos: string[], imagem?: { largura: number; altura: number }, de: (t: Token) => Ponto = (t) => t): Olhar | null {
    if (!cena.nevoa.ligada && !cena.visaoLigada) return null
    const m = malhaDe(cena, imagem)
    const nevoa = cena.nevoa.ligada ? this.nevoa.calcular(m, cena.nevoa.areas) : null
    if (!cena.visaoLigada) return new Olhar(m, nevoa!, nevoa, null, [], achatamento(cena.grade))
    const amostras = new Uint8Array(largo(m) * alto(m))
    const prontos = olhos.flatMap((id) => this.olho(cena, m, id, de) ?? [])
    for (const o of prontos) for (let i = 0; i < amostras.length; i++) amostras[i] |= o.amostras[i]
    if (nevoa) for (let i = 0; i < amostras.length; i++) amostras[i] &= nevoa[i]
    return new Olhar(m, amostras, nevoa, prontos.flatMap((o) => o.vistas), [...new Map(prontos.flatMap((o) => o.luzes).map((l) => [l.id, l])).values()], achatamento(cena.grade))
  }

  private olho(cena: Cena, m: Malha, id: string, de: (t: Token) => Ponto): OlhoPronto | undefined {
    const t = cena.tokens.find((x) => x.id === id)
    if (!t) return
    if (this.paredes.lista !== cena.paredes) {
      const chave = JSON.stringify(cena.paredes)
      this.paredes = { lista: cena.paredes, chave, versao: this.paredes.versao + (chave === this.paredes.chave ? 0 : 1) }
    }
    const lugar = (x: Token) => ({ id: x.id, x: de(x).x, y: de(x).y, tamanho: x.tamanho, alcance: x.alcance, luz: x.oculto ? null : x.luz, lado: x.luz !== null && x.fonte ? [x.fonte.abertura, x.fonte.rumo] : 0 })
    const luzes = fontesDeLuz(cena)
    // Sem limite de alcance, as luzes não mudam nada.
    const contam = t.alcance !== null || cena.escuro ? luzes : []
    const chave = JSON.stringify([m, cena.grade.tipo, cena.grade.metros, cena.grade.tamanho, cena.escuro, lugar(t), contam.map(lugar), this.paredes.versao])
    this.usados.add(chave)
    let pronto = this.olhos.get(chave)
    if (!pronto) {
      const vistas = vistasDe(cena, [id], de)
      const amostras = new Uint8Array(largo(m) * alto(m))
      const alcancam: Token[] = []
      for (const v of vistas) {
        const so = new Uint8Array(amostras.length)
        pintarVista(m, so, v)
        let alguma = false
        for (let i = 0; i < so.length; i++) if (so[i]) alguma = !!(amostras[i] = 1)
        const fonte = v.luz && alguma && luzes.find((l) => l.id === v.luz!.id)
        if (fonte) alcancam.push(fonte)
      }
      pronto = { vistas, amostras, luzes: alcancam }
      this.olhos.set(chave, pronto)
    }
    return pronto
  }
}

// ---------- Paredes ----------

/** Paredes e portas fechadas que têm algum pedaço à vista. */
export function paredesVistas(cena: Cena, olhar: Olhar): Parede[] {
  const { px, py } = olhar.malha
  const passo = Math.min(px, py)
  const olhos = olhar.vistas ?? []
  return bloqueios(cena).filter((p) => {
    const n = Math.max(1, Math.ceil(Math.hypot(p.x2 - p.x1, p.y2 - p.y1) / passo))
    for (let i = 0; i <= n; i++) {
      const q = { x: p.x1 + ((p.x2 - p.x1) * i) / n, y: p.y1 + ((p.y2 - p.y1) * i) / n }
      // A luz para na parede: olha um pouco antes dela, do lado de quem vê.
      for (const { de } of olhos) {
        const d = Math.hypot(de.x - q.x, de.y - q.y)
        const f = d ? Math.min(1, (passo * 1.2) / d) : 0
        if (olhar.ve({ x: q.x + (de.x - q.x) * f, y: q.y + (de.y - q.y) * f })) return true
      }
    }
    return false
  })
}

/**
 * Paredes que o jogador não vê (estão no escuro ou debaixo da névoa), mas que fazem sombra onde ele veria.
 * Sem elas, na tela dele a luz da sala ao lado passaria pela parede. `luzes` = as que vão para ele;
 * `jaTem` = paredes que já estão com ele.
 */
export function paredesDaSombra(cena: Cena, olhar: Olhar, luzes: { x: number; y: number; tamanho: number; luz: number | null; foco?: Foco }[], jaTem: Set<string> = new Set()): Parede[] {
  const { malha: m, vistas } = olhar
  // No claro e sem névoa, toda parede que segura a vista está à mostra.
  if (!vistas?.length || (!olhar.temNevoa && vistas.every((v) => v.raio === null && !v.luz))) return []
  const faltam = bloqueios(cena).filter((p) => !jaTem.has(p.id))
  if (!faltam.length) return []
  const metro = cena.grade.tamanho / cena.grade.metros
  const achatado = achatamento(cena.grade)
  const claros = luzes.map((l) => {
    const corpo = (l.tamanho * cena.grade.tamanho) / 2
    return { x: l.x, y: l.y, de: { x: l.x, y: l.y }, raio: l.luz! * metro + corpo, achatado, cone: coneDaLuz(focoDaLuz(l.foco), corpo) }
  })
  const noClaro = noAlcance
  const pintada = (area: Ponto[]) => {
    const a = new Uint8Array(largo(m) * alto(m))
    pintarPoligono(m, a, area.length, (i) => area[i].x, (i) => area[i].y, 1)
    return a
  }
  const em = (p: Ponto) => {
    const [k, j] = [Math.floor(p.x / m.px), Math.floor(p.y / m.py)]
    return k < 0 || j < 0 || k >= largo(m) || j >= alto(m) ? -1 : j * largo(m) + k
  }
  const passo = Math.min(m.px, m.py)
  /** Paredes em que os raios que saem de `de` param primeiro e que, sem elas, chegariam a um lugar que `conta`. */
  const que = (de: Ponto, area: Ponto[], ate: number, conta: (p: Ponto, i: number) => boolean): Parede[] => {
    const vista = pintada(area)
    // Raios em leque, e não pontos ao longo da parede: a que está colada em quem olha faz uma sombra enorme lá longe.
    const longe = Math.min(ate, Math.hypot(largo(m) * m.px, alto(m) * m.py))
    return faltam.filter((p) => {
      const a1 = Math.atan2(p.y1 - de.y, p.x1 - de.x)
      let abertura = Math.atan2(p.y2 - de.y, p.x2 - de.x) - a1
      if (abertura > Math.PI) abertura -= 2 * Math.PI
      if (abertura < -Math.PI) abertura += 2 * Math.PI
      const [sx, sy] = [p.x2 - p.x1, p.y2 - p.y1]
      const n = Math.max(1, Math.ceil((Math.abs(abertura) * longe) / (passo * 3)))
      for (let k = 0; k <= n; k++) {
        const ang = a1 + (abertura * k) / n
        const [dx, dy] = [Math.cos(ang), Math.sin(ang)]
        const det = dx * sy - dy * sx
        if (Math.abs(det) < 1e-9) continue
        const d = ((p.x1 - de.x) * sy - (p.y1 - de.y) * sx) / det
        if (d <= 0 || d > ate) continue
        const q = { x: de.x + dx * d, y: de.y + dy * d }
        const recuo = Math.min(d, passo * 1.2)
        const antes = em({ x: q.x - dx * recuo, y: q.y - dy * recuo })
        if (antes < 0 || !vista[antes]) continue
        for (let t = d + passo * 1.5; t <= ate; t += passo * 2) {
          const r = { x: de.x + dx * t, y: de.y + dy * t }
          const i = em(r)
          if (i < 0) break
          if (olhar.semNevoa(r) && conta(r, i)) return true
        }
      }
      return false
    })
  }
  const proprias = vistas.filter((v) => !v.luz)
  const achadas = new Set<Parede>()
  const juntar = (lista: Parede[]) => lista.forEach((p) => achadas.add(p))
  for (const v of proprias) {
    const raio = v.raio ?? Infinity
    const ate = Math.max(raio, ...(claros.length && vistas.some((w) => w.luz && w.de.x === v.de.x && w.de.y === v.de.y) ? claros.map((c) => Math.hypot(c.x - v.de.x, c.y - v.de.y) + c.raio) : []))
    juntar(que(v.de, v.area, ate, (p) => noChao(cena.grade, p.x - v.de.x, p.y - v.de.y) <= raio || claros.some((c) => noClaro(c, p))))
  }
  if (claros.length && vistas.some((v) => v.luz)) {
    const alcance = new Uint8Array(largo(m) * alto(m))
    for (const v of proprias) pintada(v.area).forEach((sim, i) => sim && (alcance[i] = 1))
    const areaDe = comMemoria(bloqueios(cena), dimensoes(cena))
    for (const c of claros) juntar(que(c, areaDe(c), c.raio, (p, i) => !!alcance[i] && noClaro(c, p)))
  }
  return [...achadas]
}

/** Emenda paredes seguidas na mesma reta: sem isto, uma porta secreta seria um pedaço à parte. */
export function emendar(paredes: Segmento[]): Parede[] {
  const restam = paredes.map(({ x1, y1, x2, y2 }) => ({ x1, y1, x2, y2 }))
  const igual = (x: number, y: number, a: number, b: number) => Math.abs(x - a) < 0.5 && Math.abs(y - b) < 0.5
  for (let i = 0; i < restam.length; i++) {
    const s = restam[i]
    for (let k = i + 1; k < restam.length; k++) {
      const o = restam[k]
      const tamanho = Math.hypot(s.x2 - s.x1, s.y2 - s.y1)
      const reta = (x: number, y: number) => Math.abs((s.x2 - s.x1) * (y - s.y1) - (s.y2 - s.y1) * (x - s.x1)) <= 0.5 * tamanho
      if (!tamanho || !reta(o.x1, o.y1) || !reta(o.x2, o.y2)) continue
      // Só se continuam: uma ponta em comum e a outra para o lado de fora.
      const [perto, longe] = igual(o.x1, o.y1, s.x1, s.y1) || igual(o.x1, o.y1, s.x2, s.y2) ? [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }] : [{ x: o.x2, y: o.y2 }, { x: o.x1, y: o.y1 }]
      if (igual(perto.x, perto.y, s.x2, s.y2) && (longe.x - s.x2) * (s.x2 - s.x1) + (longe.y - s.y2) * (s.y2 - s.y1) >= 0) Object.assign(s, { x2: longe.x, y2: longe.y })
      else if (igual(perto.x, perto.y, s.x1, s.y1) && (longe.x - s.x1) * (s.x1 - s.x2) + (longe.y - s.y1) * (s.y1 - s.y2) >= 0) Object.assign(s, { x1: longe.x, y1: longe.y })
      else continue
      restam.splice(k, 1)
      k = i
    }
  }
  return restam.map((s, i) => ({ id: `p${i}`, ...s, porta: null }))
}

// ---------- Células ----------

/** Células com alguma amostra à vista. */
export function celulasVistas(m: Malha, a: Amostras): Uint8Array {
  const r = new Uint8Array(m.colunas * m.linhas)
  for (let j = 0, i = 0; j < alto(m); j++) {
    const linha = Math.floor(j / AMOSTRAS) * m.colunas
    for (let k = 0; k < largo(m); k++, i++) if (a[i]) r[linha + Math.floor(k / AMOSTRAS)] = 1
  }
  return r
}

/** Parte do mapa que vai numa imagem só: um retângulo de células e quais delas valem. */
export interface Pedaco {
  /** Tamanho da imagem do mapa e lado da célula. */
  largura: number
  altura: number
  celula: number
  coluna: number
  linha: number
  colunas: number
  linhas: number
  /** Uma letra por célula: 1 = vale. */
  celulas: string
}

/** Junta as células novas em pedaços de até `LADO_PEDACO` por lado, sempre nos mesmos lugares. */
export function pedacosDe(m: Malha, novas: Uint8Array): Pedaco[] {
  const r: Pedaco[] = []
  for (let l0 = 0; l0 < m.linhas; l0 += LADO_PEDACO) {
    for (let c0 = 0; c0 < m.colunas; c0 += LADO_PEDACO) {
      let [cMin, cMax, lMin, lMax] = [Infinity, -1, Infinity, -1]
      for (let l = l0; l < Math.min(m.linhas, l0 + LADO_PEDACO); l++) {
        for (let c = c0; c < Math.min(m.colunas, c0 + LADO_PEDACO); c++) {
          if (novas[l * m.colunas + c]) [cMin, cMax, lMin, lMax] = [Math.min(cMin, c), Math.max(cMax, c), Math.min(lMin, l), Math.max(lMax, l)]
        }
      }
      if (cMax < 0) continue
      let celulas = ''
      for (let l = lMin; l <= lMax; l++) for (let c = cMin; c <= cMax; c++) celulas += novas[l * m.colunas + c] ? '1' : '0'
      r.push({ largura: m.largura, altura: m.altura, celula: m.celula, coluna: cMin, linha: lMin, colunas: cMax - cMin + 1, linhas: lMax - lMin + 1, celulas })
    }
  }
  return r
}

// ---------- O que cada jogador já recebeu ----------

export interface CenaRecortada {
  cena: Cena
  /** Luzes de tokens que o jogador não vê, mas que clareiam o que ele vê. */
  luzes: { x: number; y: number; tamanho: number; luz: number; foco?: Foco }[]
}

/** Memória do mestre sobre um jogador: células e paredes que ele já viu nesta cena. */
export class Recebido {
  private chave = ''
  /** Células já vistas; as que já foram para ele nesta conexão ficam em `enviadas`. */
  private celulas = new Uint8Array()
  private enviadas = new Uint8Array()
  private paredes = new Set<string>()
  /** Como os mapas estavam quando `celulas` foi feita. */
  private feita: { cenaId: string; mapas: MapaNaCena[]; malha: Malha } | null = null
  /** Número da leva de pedaços; 0 = o mapa vai inteiro. */
  serie = 0
  olhar: Olhar | null = null
  /** Tokens e imagens que estão com ele. */
  tokens = new Set<string>()
  imagens = new Set<string>()
  /** Tokens que ele recebe mesmo sem estarem à vista. */
  private seus = new Set<string>()
  /** Resumo do que apareceu na última cena enviada; muda = é hora de mandar outra. */
  resumo = ''

  /** O jogador caiu e voltou: lembra o que ele já tinha visto, mas os pedaços vão de novo. */
  continuar({ chave, celulas, paredes, feita }: Recebido) {
    Object.assign(this, { chave, celulas, paredes, feita })
  }

  /**
   * Tira da cena (já passada por `cenaParaJogador`) o que ele não pode ver. `cena` é a completa, do
   * mestre. `novaSerie` só é chamada quando os pedaços recomeçam: outra cena ou outro mapa.
   */
  recortar(cena: Cena, enviada: Cena, cenaId: string, olhar: Olhar | null, dele: { seus: string[]; move: string[]; nome: string }, novaSerie: () => number): CenaRecortada {
    this.olhar = olhar
    this.seus = new Set(dele.seus)
    const chave = olhar ? `${cenaId}|${cena.mapas.length ? arrumacao(cena) : `${cena.mapa?.imagem}${cena.mapa?.giro || ''}`}` : ''
    if (chave !== this.chave) {
      const mesma = olhar && this.feita?.cenaId === cenaId && this.celulas.length ? this.feita : null
      const celulas = mesma ? this.mudarDeLugar(mesma, mapasDa(cena), olhar!.malha) : new Uint8Array()
      Object.assign(this, { chave, celulas, enviadas: new Uint8Array(), paredes: celulas.some(Boolean) ? this.paredes : new Set(), serie: 0 })
    }
    this.feita = olhar && { cenaId, mapas: mapasDa(cena), malha: olhar.malha }
    if (olhar && mapasDa(cena).some((m) => !vaiInteiro(m))) this.serie ||= novaSerie()
    let luzes: CenaRecortada['luzes'] = []
    if (olhar) {
      const lado = cena.grade.tamanho
      const tokens = enviada.tokens.filter((t) => dele.seus.includes(t.id) || (dele.move.includes(t.id) && olhar.foraDaNevoa(t, lado)) || this.veToken(t, lado, olhar))
      const ficam = new Set(tokens.map((t) => t.id))
      luzes = olhar.luzes.filter((l) => !ficam.has(l.id)).map(({ x, y, tamanho, luz, fonte }) => ({ x, y, tamanho, luz: luz!, ...(fonte && { foco: focoDaLuz(fonte) }) }))
      if (cena.visaoLigada) {
        for (const p of paredesVistas(cena, olhar)) this.paredes.add(p.id)
        for (const p of paredesDaSombra(cena, olhar, [...luzes, ...tokens.filter((t) => t.luz !== null).map((t) => ({ ...t, foco: focoDaLuz(t.fonte) }))], this.paredes)) this.paredes.add(p.id)
      }
      const ini = enviada.iniciativa
      const veArea = (xs: number[], ys: number[]) => olhar.toca(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
      enviada = {
        ...enviada,
        tokens,
        iniciativa: ini && iniciativaVista(ini, (id) => ficam.has(id)),
        paredes: cena.visaoLigada ? emendar(bloqueios(cena).filter((p) => this.paredes.has(p.id))) : [],
        desenhos: enviada.desenhos.filter((d) => d.autor === dele.nome || d.pontos.some((x, i) => !(i % 2) && this.viu({ x, y: d.pontos[i + 1] }, olhar))),
        efeitos: enviada.efeitos.filter((e) => {
          const r = noChao(cena.grade, e.x2 - e.x, e.y2 - e.y)
          const alto = r / achatamento(cena.grade)
          return e.tipo === 'circulo' ? veArea([e.x - r, e.x + r], [e.y - alto, e.y + alto]) : veArea([e.x, e.x2], [e.y, e.y2])
        }),
      }
    } else enviada = { ...enviada, paredes: cena.paredesSeguram ? emendar(bloqueios(cena)) : [] }
    this.tokens = new Set(enviada.tokens.map((t) => t.id))
    this.imagens = new Set(imagensDaCena(this.serie ? soInteiros(enviada) : enviada))
    this.resumo = JSON.stringify([[...this.tokens], enviada.paredes, luzes, enviada.efeitos.length, enviada.desenhos.length, enviada.tokens.map((t) => (t.luz !== null && t.fonte?.rumo) || 0)])
    return { cena: enviada, luzes }
  }

  /** O mestre mudou os mapas: o que já foi visto acompanha cada um deles. */
  private mudarDeLugar(antes: { mapas: MapaNaCena[]; malha: Malha }, mapas: MapaNaCena[], m: Malha): Uint8Array {
    const r = new Uint8Array(m.colunas * m.linhas)
    for (let i = 0; i < r.length; i++) {
      const p = { x: ((i % m.colunas) + 0.5) * m.px * AMOSTRAS, y: (Math.floor(i / m.colunas) + 0.5) * m.py * AMOSTRAS }
      const q = ondeEstava(antes.mapas, mapas, p)
      if (q && this.jaViu(q, antes.malha)) r[i] = 1
    }
    return r
  }

  /** Objetos do cenário continuam aparecendo onde já se viu, como na tela. */
  private veToken(t: Token, lado: number, olhar: Olhar): boolean {
    return olhar.veToken(t, lado) || (t.objeto && olhar.foraDaNevoa(t, lado) && this.jaViu(t, olhar.malha))
  }

  /** A célula deste ponto já foi para o jogador? */
  private jaViu(p: Ponto, m: Malha): boolean {
    const c = Math.min(m.colunas - 1, Math.max(0, Math.floor(p.x / m.px / AMOSTRAS)))
    const l = Math.min(m.linhas - 1, Math.max(0, Math.floor(p.y / m.py / AMOSTRAS)))
    return !!this.celulas[l * m.colunas + c]
  }

  private viu = (p: Ponto, olhar: Olhar) => olhar.ve(p) || (olhar.semNevoa(p) && this.jaViu(p, olhar.malha))

  /** O movimento deste token pode ir para o jogador? */
  recebeMovimento(t: Token, lado: number): boolean {
    return this.tokens.has(t.id) && (!this.olhar || this.seus.has(t.id) || this.olhar.veToken(t, lado))
  }

  /** Pedaços do mapa que faltam para ele; já conta como enviados. */
  faltam(): Pedaco[] {
    if (!this.olhar) return []
    const { malha, amostras } = this.olhar
    const agora = celulasVistas(malha, amostras)
    if (this.celulas.length !== agora.length) this.celulas = new Uint8Array(agora.length)
    if (this.enviadas.length !== agora.length) this.enviadas = new Uint8Array(agora.length)
    const novas = new Uint8Array(agora.length)
    for (let i = 0; i < novas.length; i++) {
      this.celulas[i] |= agora[i]
      if (this.celulas[i] && !this.enviadas[i]) novas[i] = this.enviadas[i] = 1
    }
    return this.serie ? pedacosDe(malha, novas) : []
  }
}

/** A cena do jogador com as luzes de quem ele não vê, para a conta da visão na tela dele. */
export function comLuzes(cena: Cena, luzes: CenaRecortada['luzes']): Cena {
  return luzes.length ? { ...cena, tokens: [...cena.tokens, ...luzes.map(({ foco, ...l }, i) => tokenSchema.parse({ id: `luz-${i}`, nome: '', imagem: null, cor: '#ffffff', jogadorMove: false, ...l, ...(foco && { fonte: { nome: '', metros: l.luz, ...foco } }) }))] } : cena
}
