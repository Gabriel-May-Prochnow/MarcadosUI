// Vários mapas na mesma cena: onde cada um fica, o que anda junto com ele e como eles viram uma imagem só
// para o corte (`pedacos.ts`). Puro, testado no Vitest.

import { deCasas, ehIsometrica, emCasas, losangoDe } from './chao'
import { dimensoes, LADO_MAXIMO, limitar, mapasDa, paraDentro, transformar, vaiInteiro, type Cena, type MapaNaCena, type Retangulo } from './cena'

export type LugarDoMapa = Pick<MapaNaCena, 'x' | 'y' | 'largura' | 'altura' | 'giro'>
type Ponto = { x: number; y: number }
type Tamanho = { largura: number; altura: number }

/** Lado do mapa, em pixels, ao puxar o canto ou digitar. */
const LADO_MINIMO = 10

const resto = (n: number, ciclo: number) => ((n % ciclo) + ciclo) % ciclo
/** De quanto em quanto a grade se repete, para os lados e para baixo. */
function passoDaGrade({ grade: g }: Pick<Cena, 'grade'>): Ponto {
  if (!ehIsometrica(g)) return { x: g.tamanho, y: g.tipo === 'hexagonal' ? g.tamanho * Math.sqrt(3) : g.tamanho }
  const { largura, altura } = losangoDe(g)
  return { x: largura, y: altura }
}

/** Troca os mapas da cena (de baixo para cima) e põe o canto do conjunto em 0, 0: o resto da cena acompanha. */
export function guardarMapas(cena: Cena, lista: MapaNaCena[]) {
  const [dx, dy] = [-Math.min(...lista.map((m) => m.x)), -Math.min(...lista.map((m) => m.y))]
  const [baixo, ...outros] = lista.map(({ x, y, giro, id, ...m }) => ({
    ...m,
    id,
    ...(x + dx ? { x: x + dx } : {}),
    ...(y + dy ? { y: y + dy } : {}),
    ...(giro ? { giro } : {}),
  }))
  cena.mapa = baixo
  cena.mapas = outros
  if (dx || dy) {
    transformar(cena, { ponto: (x, y) => ({ x: x + dx, y: y + dy }), fx: 1, fy: 1 })
    const passo = passoDaGrade(cena)
    Object.assign(cena.grade, { x: resto(cena.grade.x + dx, passo.x), y: resto(cena.grade.y + dy, passo.y) })
    cena.origem = { x: (cena.origem?.x ?? 0) + dx, y: (cena.origem?.y ?? 0) + dy }
  }
  paraDentro(cena)
}

/** Os mapas, juntos, ainda cabem na mesa? */
export function cabem(lista: LugarDoMapa[]): boolean {
  const lado = (de: 'x' | 'y', tamanho: 'largura' | 'altura') => Math.max(...lista.map((m) => m[de] + m[tamanho])) - Math.min(...lista.map((m) => m[de]))
  return lado('x', 'largura') <= LADO_MAXIMO && lado('y', 'altura') <= LADO_MAXIMO
}

const contem = (m: LugarDoMapa, x: number, y: number) => x >= m.x && y >= m.y && x < m.x + m.largura && y < m.y + m.altura

/** O mapa que aparece neste ponto: o de cima. */
export const mapaEm = <T extends LugarDoMapa>(lista: T[], { x, y }: Ponto): T | undefined => lista.findLast((m) => contem(m, x, y))

/** Leva um ponto de um mapa para o mesmo lugar do desenho depois de o mapa mudar. */
function acompanhar(de: LugarDoMapa, para: LugarDoMapa): (x: number, y: number) => Ponto {
  const voltas = resto(para.giro - de.giro, 4)
  return (x, y) => {
    let [u, v] = [(x - de.x) / de.largura, (y - de.y) / de.altura]
    for (let i = 0; i < voltas; i++) [u, v] = [1 - v, u]
    return { x: para.x + u * para.largura, y: para.y + v * para.altura }
  }
}

/** Move, estica ou gira um mapa. Com `levar`, vai junto o que está em cima dele. Falso = não cabe. */
export function mudarMapa(cena: Cena, id: string, novo: Partial<LugarDoMapa>, levar: boolean): boolean {
  const lista = mapasDa(cena)
  const de = lista.find((m) => m.id === id)
  if (!de) return false
  const lado = (n: number) => Math.round(limitar(n, LADO_MINIMO, LADO_MAXIMO))
  const para = { ...de, ...novo }
  Object.assign(para, { largura: lado(para.largura), altura: lado(para.altura) })
  const nova = lista.map((m) => (m.id === id ? para : m))
  if (!cabem(nova)) return false
  if (levar) {
    const giro = resto(para.giro - de.giro, 4)
    const [l, a] = giro % 2 ? [de.altura, de.largura] : [de.largura, de.altura]
    const folga = cena.grade.tamanho / 4
    const dele = (r: Retangulo) =>
      r.x >= de.x - folga && r.y >= de.y - folga && r.x + r.l <= de.x + de.largura + folga && r.y + r.a <= de.y + de.altura + folga && mapaEm(lista, { x: r.x + r.l / 2, y: r.y + r.a / 2 })?.id === id
    transformar(cena, { ponto: acompanhar(de, para), fx: para.largura / l, fy: para.altura / a, giro }, dele)
  }
  guardarMapas(cena, nova)
  return true
}

/** Gira um quarto de volta em torno do meio. */
export function girarMapa(cena: Cena, id: string, levar: boolean): boolean {
  const m = mapasDa(cena).find((x) => x.id === id)
  if (!m) return false
  const [x, y] = [Math.round(m.x + (m.largura - m.altura) / 2), Math.round(m.y + (m.altura - m.largura) / 2)]
  // Num mapa sozinho não há com o que casar; entre outros, continua encaixado na grade.
  const lugar = cena.mapas.length && cena.grade.encaixar ? encaixarMapa(cena, m, x, y, 0) : { x, y }
  return mudarMapa(cena, id, { ...lugar, largura: m.altura, altura: m.largura, giro: (m.giro + 1) % 4 }, levar)
}

/** Troca de lugar na pilha: `sobe` = fica por cima do próximo. */
export function empilharMapa(cena: Cena, id: string, sobe: boolean) {
  const lista = mapasDa(cena)
  const i = lista.findIndex((m) => m.id === id)
  const k = i + (sobe ? 1 : -1)
  if (i < 0 || k < 0 || k >= lista.length) return
  ;[lista[i], lista[k]] = [lista[k], lista[i]]
  guardarMapas(cena, lista)
}

/** Tira um dos mapas; o que estava em cima dele fica. O último não sai. */
export function tirarMapa(cena: Cena, id: string) {
  const lista = mapasDa(cena).filter((m) => m.id !== id)
  if (lista.length) guardarMapas(cena, lista)
}

/**
 * Onde o mapa fica ao ser arrastado até (x, y). Com o encaixe, anda de quadrado em quadrado, para a grade
 * desenhada nele continuar casada; sem ele, gruda na borda de outro mapa que esteja a menos de `folga`.
 */
export function encaixarMapa(cena: Cena, m: MapaNaCena, x: number, y: number, folga: number, encaixar = cena.grade.encaixar): Ponto {
  if (encaixar && ehIsometrica(cena.grade)) {
    // De losango em losango: também de lado, meia largura e meia altura por vez.
    const { i, j } = emCasas(cena.grade, x - m.x, y - m.y)
    const d = deCasas(cena.grade, Math.round(i), Math.round(j))
    return { x: m.x + d.x, y: m.y + d.y }
  }
  if (encaixar) {
    const passo = passoDaGrade(cena)
    return { x: m.x + Math.round((x - m.x) / passo.x) * passo.x, y: m.y + Math.round((y - m.y) / passo.y) * passo.y }
  }
  const outros = mapasDa(cena).filter((o) => o.id !== m.id)
  const grudar = (v: number, lado: number, bordas: number[]) => {
    const pontos = bordas.flatMap((b) => [b, b - lado])
    const perto = pontos.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), Infinity)
    return Math.abs(perto - v) <= folga ? perto : v
  }
  return { x: grudar(x, m.largura, outros.flatMap((o) => [o.x, o.x + o.largura])), y: grudar(y, m.altura, outros.flatMap((o) => [o.y, o.y + o.altura])) }
}

/**
 * Lugar de um mapa novo: à direita dos outros. `escala` = pixels do mapa por pixel da imagem; `grade` = onde
 * começa a grade desenhada na imagem, em pixels dela, para casar com a da cena.
 */
export function lugarDoMapaNovo(cena: Cena, imagem: Tamanho, escala: number, grade?: Ponto): LugarDoMapa {
  const lado = (n: number) => Math.round(limitar(n * escala, LADO_MINIMO, LADO_MAXIMO))
  const direita = dimensoes(cena).largura
  const { grade: g } = cena
  const casar = (borda: number, inicio: number, daImagem: number) => {
    const certo = inicio - daImagem * escala
    return certo + Math.round((borda - certo) / g.tamanho) * g.tamanho
  }
  const [x, y] = grade ? [casar(direita, g.x, grade.x), casar(0, g.y, grade.y)] : [direita, 0]
  return { x, y, largura: lado(imagem.largura), altura: lado(imagem.altura), giro: 0 }
}

// ---------- Uma imagem só, para o corte ----------

/** Teto da imagem do conjunto, em pixels: o celular do jogador guarda tudo isso já aberto. */
const PIXELS_CONJUNTO = 32_000_000
const LADO_CONJUNTO = 16_384

/**
 * Tamanho da imagem que junta os mapas parados: a de um mapa sozinho é ela mesma; com vários, vale o mais
 * detalhado, até onde um celular aguenta. `tamanhoDe` = tamanho de cada arquivo.
 */
export function imagemDoConjunto(cena: Cena, tamanhoDe: (hash: string) => Tamanho | undefined, inteiro: (m: MapaNaCena) => boolean): Tamanho | undefined {
  const mapas = mapasDa(cena)
  const parados = mapas.flatMap((m) => {
    const t = inteiro(m) ? undefined : tamanhoDe(m.imagem)
    return t ? [{ m, l: m.giro % 2 ? t.altura : t.largura, a: m.giro % 2 ? t.largura : t.altura }] : []
  })
  if (!parados.length) return undefined
  if (mapas.length === 1) return { largura: parados[0].l, altura: parados[0].a }
  const { largura, altura } = dimensoes(cena)
  const detalhe = Math.max(...parados.map(({ m, l, a }) => Math.max(l / m.largura, a / m.altura)))
  const f = Math.min(detalhe, Math.sqrt(PIXELS_CONJUNTO / (largura * altura)), LADO_CONJUNTO / Math.max(largura, altura))
  return { largura: Math.max(1, Math.round(largura * f)), altura: Math.max(1, Math.round(altura * f)) }
}

/**
 * Mapa animado com um parado por cima dele. Só este fica debaixo da imagem do conjunto, que tem um furo no
 * lugar dele; os outros aparecem por cima, e o que têm de transparente deixa ver o mapa de baixo.
 */
export function animadoEmbaixo(lista: MapaNaCena[], m: MapaNaCena): boolean {
  const cruza = (o: MapaNaCena) => o.x < m.x + m.largura && m.x < o.x + o.largura && o.y < m.y + m.altura && m.y < o.y + o.altura
  return vaiInteiro(m) && lista.slice(lista.findIndex((o) => o.id === m.id) + 1).some((o) => !vaiInteiro(o) && cruza(o))
}

/**
 * Onde estava, na arrumação de antes, o que agora aparece em `p`; null = é mapa novo, ou outro estava por
 * cima. Serve para quem joga lembrar o que já viu quando o mestre muda os mapas de lugar.
 */
export function ondeEstava(antes: MapaNaCena[], agora: MapaNaCena[], p: Ponto): Ponto | null {
  const m = mapaEm(agora, p)
  const velho = m && antes.find((o) => o.id === m.id && o.imagem === m.imagem)
  if (!velho) return null
  const q = acompanhar(m, velho)(p.x, p.y)
  return mapaEm(antes, q) === velho ? q : null
}

/** O mapa em que a parede aparece: o de cima no meio dela. */
export const mapaDaParede = (mapas: MapaNaCena[], p: { x1: number; y1: number; x2: number; y2: number }) => mapaEm(mapas, { x: (p.x1 + p.x2) / 2, y: (p.y1 + p.y2) / 2 })

/** Muda quando algum mapa entra, sai, muda de lugar, de tamanho ou de giro. */
export const arrumacao = (cena: Pick<Cena, 'mapa' | 'mapas'>): string => mapasDa(cena).map((m) => [m.id, m.imagem, m.x, m.y, m.largura, m.altura, m.giro].join()).join('|')
