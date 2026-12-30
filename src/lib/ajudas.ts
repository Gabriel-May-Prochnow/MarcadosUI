// Habilidades que ajudam os aliados pela mesa: o que cada uma faz na ficha ou na tela deles (puro, testado).
// Quem usa paga na própria ficha (`acoesDeHabilidade.ts`); quem confere e muda a ficha do aliado é o
// navegador do mestre (`SalaMestre.ajudar`). Livro de Regras, p. 27 e 31; Arquivos Secretos 5, p. 55 e 56.

import { achar } from './efeitoRolagem'
import type { Agente } from './esquema'
import { EFEITOS_DE_CENA } from './efeitosDeCena'
import type { ChaveAlcance } from './mesa/alcance'

export interface Ajuda {
  nome: string
  alcance: ChaveAlcance
  /** Vale para um aliado só. */
  um?: boolean
  /** `efeito`: soma na ficha dele até o fim da cena. `denovo`: rola de novo o último teste dele. `dado`: guarda um dado de tática na ficha dele. `aviso`: só conta o que ele ganhou. */
  faz: 'efeito' | 'denovo' | 'aviso' | 'dado'
  /** De `EFEITOS_DE_CENA`. */
  efeito?: string
  /** O que ele ganhou, para o aviso. */
  texto?: (forca: number) => string
}

export const AJUDAS = {
  'discurso motivador': { nome: 'Discurso Motivador', alcance: 'curto', faz: 'efeito', efeito: 'ajuda:discurso' },
  resgate: { nome: 'Resgate', alcance: 'curto', um: true, faz: 'efeito', efeito: 'ajuda:resgate' },
  'parede de carne': { nome: 'Parede de Carne', alcance: 'toque', faz: 'efeito', efeito: 'ajuda:cobertura' },
  'aura de confianca': { nome: 'Aura de Confiança', alcance: 'medio', faz: 'efeito', efeito: 'ajuda:confianca' },
  'inspirar confianca': { nome: 'Inspirar Confiança', alcance: 'curto', um: true, faz: 'denovo' },
  estrategista: { nome: 'Estrategista', alcance: 'curto', faz: 'aviso', texto: () => 'uma ação de movimento a mais no próximo turno' },
  'oficial comandante': { nome: 'Oficial Comandante', alcance: 'medio', faz: 'aviso', texto: () => 'uma ação padrão a mais no próximo turno' },
  'tatica de abordagem': { nome: 'Tática de Abordagem', alcance: 'medio', um: true, faz: 'dado', texto: (n) => `um dado de tática (d${n}), para um teste, dano ou cura` },
  'desafiar o ego': { nome: 'Desafiar o Ego', alcance: 'medio', um: true, faz: 'aviso', texto: (n) => `+${n} de dano neste ataque, se ele acertar` },
} as const satisfies Record<string, Ajuda>
export type ChaveAjuda = keyof typeof AJUDAS
export const CHAVES_AJUDA = Object.keys(AJUDAS) as [ChaveAjuda, ...ChaveAjuda[]]

export const ajudaDe = (nome: string): Ajuda | undefined => (AJUDAS as Record<string, Ajuda>)[nome]

/** As que esta ficha tem. */
export const ajudasDaFicha = (agente: Pick<Agente, 'abilities'>): ChaveAjuda[] => CHAVES_AJUDA.filter((nome) => achar(agente as Agente, nome))

/** Com Brecha na Guarda, Inspirar Confiança chega mais longe. */
export const alcanceDaAjuda = (agente: Agente, nome: ChaveAjuda): ChaveAlcance => (nome === 'inspirar confianca' && achar(agente, 'brecha na guarda') ? 'medio' : AJUDAS[nome].alcance)

/** Os efeitos de cena depois da ajuda: a mesma não soma com ela própria, vale a mais forte. */
export function comAjuda(efeitos: string[], chave: string, forca: number): string[] {
  const antes = efeitos.filter((x) => x === chave).length
  return [...efeitos.filter((x) => x !== chave), ...Array<string>(Math.max(antes, forca)).fill(chave)]
}

/** O que o aliado ganhou, em palavras. */
export const textoDaAjuda = (nome: ChaveAjuda, forca: number): string => {
  const a: Ajuda = AJUDAS[nome]
  if (a.texto) return a.texto(forca)
  if (nome === 'discurso motivador') return `+${forca}d20 nos testes de perícia até o fim da cena`
  return a.efeito ? EFEITOS_DE_CENA[a.efeito].resumo : 'um teste rolado de novo'
}
