// Habilidades que ajudam os aliados pela mesa: o que cada uma faz na ficha ou na tela deles (puro, testado).
// Quem usa paga na própria ficha (`acoesDeHabilidade.ts`); quem confere e muda a ficha do aliado é o
// navegador do mestre (`SalaMestre.ajudar`). Livro de Regras, p. 27 e 31; Arquivos Secretos 5, p. 55 e 56.

import { achar } from './efeitoRolagem'
import type { Agente } from './esquema'
import { EFEITOS_DE_CENA, efeitoDaCena } from './efeitosDeCena'
import { comRitual, efeitoDoRitual, rituaisParaAliados } from './efeitosDeRitual'
import type { ChaveAlcance } from './mesa/alcance'

export interface Ajuda {
  nome: string
  alcance: ChaveAlcance
  /** Vale para um aliado só. */
  um?: boolean
  /** `efeito`: soma na ficha dele até o fim da cena. `denovo`: rola de novo o último teste dele. `dado`: guarda um dado de tática na ficha dele. `socorro`: tira de Morrendo, com 1 de Vida. `calma`: tira de Enlouquecendo, com 1 de Sanidade. `iniciativa`: +5 na ordem. `aviso`: só conta o que ele ganhou. */
  faz: 'efeito' | 'denovo' | 'aviso' | 'dado' | 'socorro' | 'calma' | 'iniciativa'
  /** Vem de um uso de perícia (`usosDePericia.ts`), e não de uma habilidade: o treino que pede. */
  pericia?: { chaves: string[]; treino: number }
  /** De `EFEITOS_DE_CENA`; em `ritual`, vem no pedido. */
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
  ritual: { nome: 'Ritual', alcance: 'curto', faz: 'efeito' },
  'pericia:socorros': { nome: 'Primeiros socorros', alcance: 'toque', um: true, faz: 'socorro', pericia: { chaves: ['medicina'], treino: 0 }, texto: () => 'saiu de Morrendo, com 1 de Vida' },
  'pericia:acalmar': { nome: 'Acalmar', alcance: 'toque', um: true, faz: 'calma', pericia: { chaves: ['diplomacia', 'religiao'], treino: 5 }, texto: () => 'deixou de enlouquecer, com 1 de Sanidade' },
  'pericia:espirito': { nome: 'Resguardar espírito', alcance: 'toque', um: true, faz: 'efeito', efeito: 'regra:espirito', pericia: { chaves: ['religiao'], treino: 5 } },
  'pericia:plano': { nome: 'Plano de ação', alcance: 'medio', um: true, faz: 'iniciativa', pericia: { chaves: ['tatica'], treino: 10 }, texto: () => '+5 na Iniciativa' },
} as const satisfies Record<string, Ajuda>
export type ChaveAjuda = keyof typeof AJUDAS
export const CHAVES_AJUDA = Object.keys(AJUDAS) as [ChaveAjuda, ...ChaveAjuda[]]

export const ajudaDe = (nome: string): Ajuda | undefined => (AJUDAS as Record<string, Ajuda>)[nome]

/** As que esta ficha tem. */
export const ajudasDaFicha = (agente: Pick<Agente, 'abilities' | 'skills' | 'rituals'>): ChaveAjuda[] =>
  CHAVES_AJUDA.filter((nome) => {
    if (nome === 'ritual') return rituaisParaAliados(agente).length > 0
    const { pericia }: Ajuda = AJUDAS[nome]
    return pericia ? pericia.chaves.some((c) => (agente.skills[c]?.training ?? 0) >= pericia.treino) : achar(agente as Agente, nome)
  })

/** Com Brecha na Guarda, Inspirar Confiança chega mais longe. */
export const alcanceDaAjuda = (agente: Agente, nome: ChaveAjuda): ChaveAlcance => (nome === 'inspirar confianca' && achar(agente, 'brecha na guarda') ? 'medio' : AJUDAS[nome].alcance)

/** Os efeitos de cena depois da ajuda: a mesma não soma com ela própria, vale a mais forte. */
export function comAjuda(efeitos: string[], chave: string, forca: number): string[] {
  if (chave.startsWith('ritual:')) return comRitual(efeitos, chave, forca)
  const antes = efeitos.filter((x) => x === chave).length
  return [...efeitos.filter((x) => x !== chave), ...Array<string>(Math.max(antes, forca)).fill(chave)]
}

/** O que o aliado ganhou, em palavras. */
export const textoDaAjuda = (nome: ChaveAjuda, forca: number, efeito?: string): string => {
  if (efeito) return efeitoDaCena(efeito)?.resumo ?? ''
  const a: Ajuda = AJUDAS[nome]
  if (a.texto) return a.texto(forca)
  if (nome === 'discurso motivador') return `+${forca}d20 nos testes de perícia até o fim da cena`
  return a.efeito ? EFEITOS_DE_CENA[a.efeito].resumo : 'um teste rolado de novo'
}

/** O ritual que alguém diz ter conjurado num aliado: precisa estar na ficha de quem conjura. */
export const ritualDaAjuda = (rituais: string[], chave?: string) => (chave && rituais.includes(chave.split(':')[1]) ? efeitoDoRitual(chave) : null)
