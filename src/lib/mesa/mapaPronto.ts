// Mapa pronto (.dd2vtt, .uvtt, .df2vtt): o arquivo que o Dungeondraft e outros programas de mapa gravam,
// com a imagem, a grade, as paredes, as portas e as luzes. Puro, testado no Vitest.

import { z } from 'zod'
import { LIMITE_LUZES, LIMITE_PAREDES, type Cena } from './cena'
import type { Segmento } from './visao'

const ponto = z.object({ x: z.number(), y: z.number() })
type Ponto = z.infer<typeof ponto>
const linhas = z.array(z.array(ponto)).nullish()

/** Medidas em quadrados da grade. */
const esquema = z.object({
  resolution: z.object({ map_origin: ponto.nullish(), map_size: z.object({ x: z.number().positive(), y: z.number().positive() }) }),
  line_of_sight: linhas,
  /** Colunas e móveis que também seguram a visão. */
  objects_line_of_sight: linhas,
  portals: z.array(z.object({ bounds: z.array(ponto).min(2), closed: z.boolean().nullish() })).nullish(),
  lights: z.array(z.object({ position: ponto, range: z.number() })).nullish(),
  image: z.string().min(100),
})

export interface MapaPronto {
  imagem: Blob
  /** Quadrados na largura e na altura. */
  colunas: number
  linhas: number
  /** Em quadrados, a partir do canto do mapa. */
  paredes: Segmento[]
  portas: (Segmento & { aberta: boolean })[]
  luzes: { x: number; y: number; raio: number }[]
}

export const ehMapaPronto = (nome: string) => /\.(dd2vtt|uvtt|df2vtt)$/i.test(nome)

export function lerMapaPronto(texto: string): MapaPronto {
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    throw new Error('Este arquivo de mapa está incompleto ou estragado.')
  }
  const r = esquema.safeParse(bruto)
  if (!r.success) throw new Error('Não deu para entender este arquivo de mapa. Grave de novo no programa, com a imagem junto.')
  const { resolution, line_of_sight, objects_line_of_sight, portals, lights, image } = r.data
  const origem = resolution.map_origin ?? { x: 0, y: 0 }
  const ajustar = (p: Ponto) => ({ x: p.x - origem.x, y: p.y - origem.y })
  const contornos = [...(line_of_sight ?? []), ...(objects_line_of_sight ?? [])].map((l) => l.map(ajustar))
  const portas = (portals ?? []).map(({ bounds, closed }) => {
    const [a, b] = [ajustar(bounds[0]), ajustar(bounds[1])]
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, aberta: closed === false }
  })
  return {
    imagem: lerImagem(image),
    colunas: resolution.map_size.x,
    linhas: resolution.map_size.y,
    paredes: paredesDe(contornos, LIMITE_PAREDES - Math.min(portas.length, LIMITE_PAREDES)),
    portas: portas.slice(0, LIMITE_PAREDES),
    luzes: (lights ?? []).filter((l) => l.range > 0).slice(0, LIMITE_LUZES).map((l) => ({ ...ajustar(l.position), raio: l.range })),
  }
}

function lerImagem(base64: string): Blob {
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = Uint8Array.from(atob(base64.replace(/^data:[^,]*,/, '').replace(/\s/g, '')), (c) => c.charCodeAt(0))
  } catch {
    throw new Error('A imagem dentro deste arquivo de mapa está estragada.')
  }
  const tipo = bytes[0] === 0x89 ? 'image/png' : bytes[0] === 0xff ? 'image/jpeg' : 'image/webp'
  return new Blob([bytes], { type: tipo })
}

/** Tira os pontos que quase não mudam o contorno: uma caverna vem com milhares. */
function simplificar(pontos: Ponto[], folga: number): Ponto[] {
  if (pontos.length < 3) return pontos
  const fica = new Set([0, pontos.length - 1])
  const pilha: [number, number][] = [[0, pontos.length - 1]]
  while (pilha.length) {
    const [i, k] = pilha.pop()!
    const [a, b] = [pontos[i], pontos[k]]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
    let [maior, em] = [folga, -1]
    for (let n = i + 1; n < k; n++) {
      const p = pontos[n]
      // Contorno fechado: as duas pontas são o mesmo lugar, e vale a distância até ele.
      const d = comprimento ? Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / comprimento : Math.hypot(p.x - a.x, p.y - a.y)
      if (d > maior) [maior, em] = [d, n]
    }
    if (em < 0) continue
    fica.add(em)
    pilha.push([i, em], [em, k])
  }
  return pontos.filter((_, i) => fica.has(i))
}

/** Simplifica mais e mais até caber no limite da mesa. */
function paredesDe(contornos: Ponto[][], limite: number): Segmento[] {
  let paredes: Segmento[] = []
  for (let folga = 0.02; folga < 2; folga *= 1.6) {
    paredes = contornos.flatMap((c) =>
      simplificar(c, folga).flatMap((p, i, l) => (i && (p.x !== l[i - 1].x || p.y !== l[i - 1].y) ? [{ x1: l[i - 1].x, y1: l[i - 1].y, x2: p.x, y2: p.y }] : [])),
    )
    if (paredes.length <= limite) return paredes
  }
  return paredes.sort((a, b) => Math.hypot(b.x2 - b.x1, b.y2 - b.y1) - Math.hypot(a.x2 - a.x1, a.y2 - a.y1)).slice(0, limite)
}

/** Põe na cena, que já está com a imagem do mapa, a grade, as paredes e as luzes do arquivo. Com `lugar`, o mapa entrou ao lado de outros: a grade não muda e o resto se soma ao que já havia. */
export function aplicarMapaPronto(cena: Cena, m: MapaPronto, novoId: () => string, lugar?: { x: number; y: number; largura: number; altura: number }) {
  const { largura, altura } = lugar ?? cena.mapa!
  const [px, py] = [largura / m.colunas, altura / m.linhas]
  const dentro = (n: number, limite: number) => Math.round(Math.max(0, Math.min(limite, n)) * 10) / 10
  const [ox, oy] = [lugar?.x ?? 0, lugar?.y ?? 0]
  const s = (p: Segmento) => ({ x1: ox + dentro(p.x1 * px, largura), y1: oy + dentro(p.y1 * py, altura), x2: ox + dentro(p.x2 * px, largura), y2: oy + dentro(p.y2 * py, altura) })
  if (!lugar) Object.assign(cena.grade, { tipo: 'quadrada', tamanho: Math.max(10, Math.min(1000, px)), x: 0, y: 0 })
  const paredes = [
    ...m.paredes.map((p) => ({ id: novoId(), ...s(p), porta: null })),
    ...m.portas.map(({ aberta, ...p }) => ({ id: novoId(), ...s(p), porta: aberta ? ('aberta' as const) : ('fechada' as const) })),
  ].filter((p) => p.x1 !== p.x2 || p.y1 !== p.y2)
  const luzes = m.luzes.map((l) => ({ id: novoId(), x: ox + dentro(l.x * px, largura), y: oy + dentro(l.y * py, altura), metros: Math.max(0.1, Math.min(100_000, l.raio * cena.grade.metros)) }))
  cena.paredes = [...(lugar ? cena.paredes : []), ...paredes].slice(0, LIMITE_PAREDES)
  cena.luzes = [...(lugar ? cena.luzes : []), ...luzes].slice(0, LIMITE_LUZES)
}
