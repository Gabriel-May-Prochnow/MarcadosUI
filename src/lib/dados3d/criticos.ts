// Animações do d20: vitória no 20, falha crítica no 1 e uma mais simples para a arma que dá crítico com
// menos de 20. Aqui ficam os nomes, qual combina com cada dado e
// o som de cada uma, inventado na hora. Puro, testado no Vitest; o desenho está em `criticosDesenho.ts`.

import type { DadoJogado } from './solidos'

export const VITORIAS = [
  { chave: 'luz', nome: 'Clarão' },
  { chave: 'chamas', nome: 'Chamas' },
  { chave: 'raios', nome: 'Raios' },
  { chave: 'ritual', nome: 'Círculo ritual' },
  { chave: 'espiral', nome: 'Espiral' },
  { chave: 'ouro', nome: 'Chuva de ouro' },
  { chave: 'cristais', nome: 'Cristais' },
  { chave: 'pulso', nome: 'Pulso de sangue' },
  { chave: 'fogos', nome: 'Fogos de artifício' },
  { chave: 'nenhuma', nome: 'Nenhuma' },
] as const
export const FALHAS = [
  { chave: 'rachadura', nome: 'Rachadura' },
  { chave: 'sangue', nome: 'Sangue escorrendo' },
  { chave: 'cinzas', nome: 'Cinzas' },
  { chave: 'curto', nome: 'Curto-circuito' },
  { chave: 'trevas', nome: 'Olhos nas trevas' },
  { chave: 'estilhacos', nome: 'Estilhaços' },
  { chave: 'nenhuma', nome: 'Nenhuma' },
] as const
export type Vitoria = (typeof VITORIAS)[number]['chave']
export type Falha = (typeof FALHAS)[number]['chave']
export type Animacao = Exclude<Vitoria | Falha, 'nenhuma'> | 'critico'
/** As que a pessoa escolhe para cada dado. */
export type Critico = 'vitoria' | 'falha'
/** 'critico' = a margem da arma. */
export type Lance = Critico | 'critico'

export const FRASES: Record<Lance, string> = { vitoria: 'SUCESSO CRÍTICO!', critico: 'CRÍTICO!', falha: 'FALHA CRÍTICA...' }

/** Segundos de cada animação. */
export const duracaoDe = (qual: Animacao) => (qual === 'critico' ? 1.7 : 2.6)

/** O d20 que vale decide; os descartados não contam, e uma soma de vários d20 não é um teste. */
export function lanceDe(dados: DadoJogado[] | undefined, critico: boolean): Lance | null {
  const valem = dados?.filter((d) => d.kept && d.sides === 20) ?? []
  if (valem.length !== 1) return null
  if (valem[0].value === 20) return 'vitoria'
  if (critico) return 'critico'
  return valem[0].value === 1 ? 'falha' : null
}

// ---------- Som ----------

interface Toque {
  /** Notas em Hz, quando começam, quanto duram (segundos) e a força. */
  notas: [hz: number, quando: number, dura: number, forca: number][]
  /** Forma de cada nota: limpa como um sino, cheia como metais de orquestra ou áspera como eletricidade. */
  voz: 'sino' | 'metais' | 'aspera'
  /** Sopros de ruído: quando, duração, força e de quão abafado a quão agudo (0 a 1). */
  sopros?: [quando: number, dura: number, forca: number, de: number, ate: number][]
}

const TOQUES: Record<Animacao, Toque> = {
  critico: { voz: 'metais', notas: [[523, 0, 0.16, 0.6], [784, 0.12, 1, 0.7], [392, 0.12, 1, 0.45]], sopros: [[0, 0.12, 0.6, 0.8, 0.3]] },
  luz: { voz: 'metais', notas: [[392, 0, 0.25, 0.6], [523, 0.13, 0.25, 0.6], [659, 0.26, 0.3, 0.6], [784, 0.4, 1.5, 0.7], [1047, 0.4, 1.5, 0.45], [523, 0.4, 1.5, 0.4]] },
  chamas: { voz: 'metais', notas: [[220, 0, 0.4, 0.6], [330, 0.2, 0.4, 0.6], [440, 0.4, 1.5, 0.7], [554, 0.4, 1.5, 0.45], [659, 0.4, 1.5, 0.45]], sopros: [[0, 2, 0.8, 0.04, 0.35]] },
  raios: { voz: 'aspera', notas: [[330, 0, 0.15, 0.4], [494, 0.12, 0.15, 0.4], [659, 0.24, 0.15, 0.4], [988, 0.36, 1.2, 0.45], [659, 0.36, 1.2, 0.35]], sopros: [[0, 0.15, 0.9, 0.9, 0.3], [0.36, 0.3, 1, 0.9, 0.1], [0.8, 0.12, 0.5, 0.9, 0.4]] },
  ritual: { voz: 'sino', notas: [[440, 0, 1.6, 0.5], [523, 0.16, 1.6, 0.5], [659, 0.32, 1.6, 0.5], [880, 0.48, 1.8, 0.6], [1319, 0.64, 1.7, 0.4], [220, 0, 2.2, 0.5]] },
  espiral: { voz: 'metais', notas: [[147, 0, 2.2, 0.6], [220, 0.2, 2, 0.5], [294, 0.4, 1.8, 0.55], [349, 0.6, 1.6, 0.5], [440, 0.8, 1.4, 0.5]], sopros: [[0, 0.9, 0.5, 0.03, 0.4]] },
  ouro: { voz: 'sino', notas: [[1047, 0, 0.5, 0.5], [1319, 0.09, 0.5, 0.5], [1568, 0.18, 0.5, 0.5], [2093, 0.27, 1.3, 0.6], [2637, 0.5, 0.5, 0.3], [3136, 0.68, 0.5, 0.3], [2637, 0.9, 0.5, 0.25], [3520, 1.1, 0.7, 0.25]] },
  cristais: { voz: 'sino', notas: [[784, 0, 1, 0.5], [1175, 0.1, 1, 0.5], [1568, 0.2, 1.2, 0.5], [2349, 0.3, 1.6, 0.5], [3136, 0.45, 1.4, 0.3]], sopros: [[0, 0.12, 0.6, 1, 0.6]] },
  pulso: { voz: 'metais', notas: [[62, 0, 0.35, 1], [55, 0.2, 0.4, 0.8], [62, 0.75, 0.35, 1], [55, 0.95, 0.4, 0.8], [294, 0.75, 1.6, 0.5], [440, 0.75, 1.6, 0.45], [587, 0.95, 1.4, 0.45]] },
  fogos: { voz: 'sino', notas: [[523, 0.3, 0.5, 0.5], [659, 0.4, 0.5, 0.5], [784, 0.5, 0.6, 0.5], [1047, 0.6, 1.4, 0.6]], sopros: [[0, 0.3, 0.25, 0.1, 0.8], [0.3, 0.6, 1, 0.5, 0.03], [0.75, 0.6, 0.8, 0.5, 0.03], [1.2, 0.7, 0.8, 0.5, 0.03]] },
  rachadura: { voz: 'metais', notas: [[73, 0, 1.6, 0.9], [78, 0, 1.6, 0.7], [196, 0.3, 1.6, 0.35], [185, 0.6, 1.6, 0.35]], sopros: [[0, 0.1, 1, 1, 0.2], [0.16, 0.07, 0.8, 1, 0.3], [0.34, 0.12, 0.9, 0.9, 0.1]] },
  sangue: { voz: 'metais', notas: [[233, 0, 0.7, 0.5], [220, 0.35, 0.7, 0.5], [175, 0.7, 1.6, 0.55], [117, 0.7, 1.6, 0.6], [124, 0.7, 1.6, 0.35]], sopros: [[0, 1.6, 0.3, 0.12, 0.02]] },
  cinzas: { voz: 'sino', notas: [[330, 0, 1, 0.5], [311, 0.35, 1, 0.5], [247, 0.7, 1.7, 0.5], [82, 0, 2.2, 0.7]], sopros: [[0, 2.3, 0.6, 0.25, 0.02]] },
  curto: { voz: 'aspera', notas: [[440, 0, 0.12, 0.5], [311, 0.14, 0.12, 0.5], [220, 0.28, 0.2, 0.5], [104, 0.5, 1.3, 0.6], [110, 0.5, 1.3, 0.5]], sopros: [[0, 0.1, 0.9, 0.9, 0.5], [0.28, 0.14, 0.9, 0.9, 0.3], [0.9, 0.1, 0.4, 0.8, 0.4]] },
  trevas: { voz: 'metais', notas: [[65, 0, 2.3, 0.9], [69, 0, 2.3, 0.7], [92, 0.4, 1.9, 0.5], [587, 0.9, 1.3, 0.12], [622, 0.9, 1.3, 0.12]], sopros: [[0, 1.2, 0.5, 0.02, 0.2]] },
  estilhacos: { voz: 'sino', notas: [[2489, 0, 0.3, 0.4], [1865, 0.08, 0.4, 0.4], [1397, 0.2, 0.5, 0.4], [988, 0.36, 0.7, 0.4], [104, 0.1, 1.6, 0.8], [110, 0.1, 1.6, 0.5]], sopros: [[0, 0.25, 1, 1, 0.4], [0.3, 0.15, 0.4, 1, 0.5]] },
}

const HARMONICOS: Record<Toque['voz'], number[]> = { sino: [1, 0, 0.25, 0, 0.1], metais: [1, 0.6, 0.45, 0.3, 0.2, 0.12], aspera: [1, 0, 0.6, 0, 0.5, 0, 0.35, 0, 0.25] }

/** A onda do som desta animação, com o ponto mais alto em 1. */
export function ondaDoCritico(qual: Animacao, taxa: number, ao: () => number = Math.random): Float32Array<ArrayBuffer> {
  const { notas, voz, sopros = [] } = TOQUES[qual]
  const saida = new Float32Array(Math.ceil(duracaoDe(qual) * taxa))
  for (const [hz, quando, dura, forca] of notas) {
    const [de, ate] = [Math.floor(quando * taxa), Math.min(saida.length, Math.floor((quando + dura) * taxa))]
    // Só os harmônicos que cabem na taxa: os outros virariam chiado.
    const vozes = HARMONICOS[voz].map((f, i) => ({ f, w: 2 * Math.PI * hz * (i + 1) })).filter((h) => h.f && h.w < Math.PI * taxa * 0.9)
    const ataque = voz === 'metais' ? 0.035 : 0.004
    for (let i = de; i < ate; i++) {
      const t = (i - de) / taxa
      const volume = Math.min(1, t / ataque, (dura - t) / 0.03) * Math.exp((-3 * t) / dura) * forca
      let v = 0
      for (const h of vozes) v += Math.sin(h.w * t) * h.f
      saida[i] += v * volume * 0.5
    }
  }
  for (const [quando, dura, forca, agudoDe, agudoAte] of sopros) {
    const de = Math.floor(quando * taxa)
    const n = Math.floor(dura * taxa)
    let abafado = 0
    for (let i = 0; i < n && de + i < saida.length; i++) {
      const p = i / n
      const corte = agudoDe + (agudoAte - agudoDe) * p
      abafado += (ao() * 2 - 1 - abafado) * corte
      saida[de + i] += (abafado / Math.sqrt(corte)) * forca * Math.min(1, i / taxa / 0.003) * (1 - p) * 0.6
    }
  }
  const maior = saida.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  const fim = 0.05 * taxa
  return saida.map((v, i) => (v / maior) * Math.min(1, (saida.length - 1 - i) / fim))
}
