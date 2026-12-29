// Luzes que um personagem leva (lanterna, vela...) e as paradas no mapa: tipos prontos, os do mestre e o que
// muda num token. Puro, testado no Vitest.
//
// `token.luz` diz se ele está iluminando e até onde; `token.fonte` guarda o que ele leva, também apagado.

import { achatamento } from './chao'
import { ABERTURA_MIN, COR_DA_LUZ, tipoLuzSchema, type Cena, type Fonte, type TipoLuz, type Token } from './cena'

export const LIMITE_TIPOS_LUZ = 40
export const METROS_MAX = 100_000

/** O livro só diz que a lanterna "ilumina lugares escuros", sem distância: estas são sugestões, e o mestre muda. */
export const TIPOS_PRONTOS: TipoLuz[] = [
  { id: 'vela', nome: 'Vela', metros: 2, abertura: 360, cor: '#ffb347' },
  { id: 'isqueiro', nome: 'Isqueiro', metros: 1.5, abertura: 360, cor: '#ffa23a' },
  { id: 'lamparina', nome: 'Lamparina', metros: 6, abertura: 360, cor: '#ffc46b' },
  { id: 'tocha', nome: 'Tocha', metros: 9, abertura: 360, cor: '#ff8a3c' },
  { id: 'celular', nome: 'Luz do celular', metros: 6, abertura: 90, cor: '#dfeaff' },
  { id: 'lanterna', nome: 'Lanterna', metros: 18, abertura: 60, cor: '#fff4d6' },
  { id: 'sinalizador', nome: 'Sinalizador', metros: 12, abertura: 360, cor: '#ff4b4b' },
]

/** Lê a lista guardada; o que estiver estragado fica de fora. Sem lista = os prontos. */
export function lerTipos(bruto: unknown): TipoLuz[] {
  if (!Array.isArray(bruto)) return TIPOS_PRONTOS
  return bruto.flatMap((t) => tipoLuzSchema.safeParse(t).data ?? []).slice(0, LIMITE_TIPOS_LUZ)
}

/** Os tipos daqui e os da cópia que ainda não existem aqui. */
export function juntarTipos(meus: TipoLuz[], novos: TipoLuz[]): TipoLuz[] {
  const tem = (t: TipoLuz) => meus.some((m) => m.id === t.id || m.nome.toLowerCase() === t.nome.toLowerCase())
  return [...meus, ...novos.filter((t) => !tem(t))].slice(0, LIMITE_TIPOS_LUZ)
}

const GRAUS = 180 / Math.PI

/** Para que lado fica (dx, dy), em graus no chão: 0 = direita, 90 = para baixo na tela. */
export function rumoPara(grade: Pick<Cena['grade'], 'tipo'>, dx: number, dy: number): number {
  return (Math.round(Math.atan2(dy * achatamento(grade), dx) * GRAUS) + 360) % 360
}

/** Ponto a `distancia` pixels de `de`, no chão, para este lado. */
export function noRumo(grade: Pick<Cena['grade'], 'tipo'>, de: { x: number; y: number }, rumo: number, distancia: number) {
  return { x: de.x + Math.cos(rumo / GRAUS) * distancia, y: de.y + (Math.sin(rumo / GRAUS) * distancia) / achatamento(grade) }
}

export const acesa = (t: Pick<Token, 'luz'>): boolean => t.luz !== null
/** Aponta para um lado só, como a lanterna? */
export const temLado = (f: { abertura?: number } | null | undefined): boolean => (f?.abertura ?? 360) < 360

/** O que o token leva. O que só tem a distância (de antes dos tipos) ilumina em volta. */
export const fonteDe = (t: Pick<Token, 'luz' | 'fonte'>): Fonte | null =>
  t.fonte ?? (t.luz === null ? null : { tipo: null, nome: 'Luz', metros: t.luz, abertura: 360, cor: COR_DA_LUZ, rumo: 0 })

/** Passa a levar esta luz, já acesa; o lado para onde ela aponta continua. */
export function usarTipo(t: Pick<Token, 'luz' | 'fonte'>, { id, ...tipo }: TipoLuz) {
  t.fonte = { ...tipo, tipo: id, rumo: t.fonte?.rumo ?? 0 }
  t.luz = tipo.metros
}

/** Acende ou apaga o que ele já leva. */
export function acender(t: Pick<Token, 'luz' | 'fonte'>, sim: boolean) {
  const f = fonteDe(t)
  if (!f) return
  t.fonte = f
  t.luz = sim ? f.metros : null
}

/** Ajusta a luz só deste token. */
export function ajustarLuz(t: Pick<Token, 'luz' | 'fonte'>, novo: Partial<Fonte>) {
  const f = fonteDe(t)
  if (!f) return
  const estava = acesa(t)
  t.fonte = { ...f, ...novo }
  if (estava) t.luz = t.fonte.metros
}

/** O mestre mudou o tipo: muda junto quem o usa sem ajuste próprio. */
export function acompanharTipo(cena: Pick<Cena, 'tokens' | 'luzes'>, antes: TipoLuz, agora: TipoLuz) {
  const { id, ...tipo } = agora
  const igual = (f: { tipo?: string | null; metros: number; abertura?: number; cor?: string }) =>
    f.tipo === id && f.metros === antes.metros && (f.abertura ?? 360) === antes.abertura && (f.cor ?? COR_DA_LUZ) === antes.cor
  for (const t of cena.tokens) if (t.fonte && igual(t.fonte)) ajustarLuz(t, tipo)
  for (const l of cena.luzes) if (igual(l)) Object.assign(l, { metros: tipo.metros, abertura: tipo.abertura, cor: tipo.cor })
}

export const metrosValidos = (n: number) => Math.max(0.1, Math.min(METROS_MAX, n))
export const aberturaValida = (n: number) => Math.max(ABERTURA_MIN, Math.min(360, Math.round(n)))
