// Habilidades que ajudam os aliados pela mesa: o que cada uma faz na ficha ou na tela deles (puro, testado).
// Quem usa paga na própria ficha (`acoesDeHabilidade.ts`); quem confere e muda a ficha do aliado é o
// navegador do mestre (`SalaMestre.ajudar`). Livro de Regras, p. 27 e 31; Arquivos Secretos 5, p. 55 e 56.

import { achar } from './efeitoRolagem'
import type { Agente } from './esquema'
import { EFEITOS_DE_CENA, efeitoDaCena } from './efeitosDeCena'
import { comRitual, efeitoDoRitual, rituaisParaAliados } from './efeitosDeRitual'
import { DA_MENTE, DO_MILAGRE, passoDoRitual, type Passo } from './emprestados'
import type { ChaveAlcance } from './mesa/alcance'

export interface Ajuda {
  nome: string
  alcance: ChaveAlcance
  /** Vale para um aliado só. */
  um?: boolean
  /** `efeito`: soma na ficha dele até o fim da cena. `denovo`: rola de novo o último teste dele. `dado`: guarda um dado de tática na ficha dele. `socorro`: tira de Morrendo, com 1 de Vida. `calma`: tira de Enlouquecendo, com 1 de Sanidade. `iniciativa`: +5 na ordem. `limpa`: tira condições. `cura`: Vida. `treino`, `poder` e `empresta`: perícia, habilidade ou ritual por um tempo (`emprestados.ts`). `aviso`: só conta o que ele ganhou. */

  faz: 'efeito' | 'denovo' | 'aviso' | 'dado' | 'socorro' | 'calma' | 'iniciativa' | 'limpa' | 'cura' | 'treino' | 'poder' | 'empresta' | 'vasos'
  /** Vem de um uso de perícia (`usosDePericia.ts`), e não de uma habilidade: o treino que pede. */
  pericia?: { chaves: string[]; treino: number }
  /** De `EFEITOS_DE_CENA`; em `ritual`, vem no pedido. */
  efeito?: string
  /** `limpa`: as condições que saem; em `umaSo`, a do pedido. */
  tira?: string[]
  umaSo?: boolean
  /** `socorro`: vale também para quem morreu nesta cena. */
  revive?: boolean
  /** Vem de um passo depois do ritual, e não de uma habilidade. */
  passo?: Passo
  /** O que ele ganhou, para o aviso. */
  texto?: (forca: number) => string
}

export const AJUDAS = {
  'discurso motivador': { nome: 'Discurso Motivador', alcance: 'curto', faz: 'efeito', efeito: 'ajuda:discurso' },
  'ritmo contagiante': { nome: 'Ritmo Contagiante', alcance: 'medio', faz: 'efeito', efeito: 'ajuda:ritmo' },
  'mosh pit': { nome: 'Mosh Pit', alcance: 'curto', faz: 'aviso', texto: (n) => `+${n}d6 de dano contra o alvo cercado` },
  'frase de efeito': { nome: 'Frase de Efeito', alcance: 'curto', um: true, faz: 'aviso', texto: (n) => `o multiplicador do seu crítico passa a ser ${n}, ou aumenta em 1 se já era igual ou maior` },
  'entrada triunfal': { nome: 'Entrada Triunfal', alcance: 'longo', um: true, faz: 'aviso', texto: () => '+1d20 no seu primeiro teste neste ambiente' },
  resgate: { nome: 'Resgate', alcance: 'curto', um: true, faz: 'efeito', efeito: 'ajuda:resgate' },
  'parede de carne': { nome: 'Parede de Carne', alcance: 'toque', faz: 'efeito', efeito: 'ajuda:cobertura' },
  'aura de confianca': { nome: 'Aura de Confiança', alcance: 'medio', faz: 'efeito', efeito: 'ajuda:confianca' },
  'inspirar confianca': { nome: 'Inspirar Confiança', alcance: 'curto', um: true, faz: 'denovo' },
  estrategista: { nome: 'Estrategista', alcance: 'curto', faz: 'aviso', texto: () => 'uma ação de movimento a mais no próximo turno' },
  'oficial comandante': { nome: 'Oficial Comandante', alcance: 'medio', faz: 'aviso', texto: () => 'uma ação padrão a mais no próximo turno' },
  'tatica de abordagem': { nome: 'Tática de Abordagem', alcance: 'medio', um: true, faz: 'dado', texto: (n) => `um dado de tática (d${n}), para um teste, dano ou cura` },
  'desafiar o ego': { nome: 'Desafiar o Ego', alcance: 'medio', um: true, faz: 'aviso', texto: (n) => `+${n} de dano neste ataque, se ele acertar` },
  'sincronia paranormal': { nome: 'Sincronia Paranormal', alcance: 'medio', um: true, faz: 'efeito', efeito: 'ajuda:sincronia' },
  'a sanidade esta la fora': { nome: 'A Sanidade Está Lá Fora', alcance: 'toque', um: true, faz: 'limpa', tira: DA_MENTE },
  'resgatar da morte': { nome: 'Resgatar da Morte', alcance: 'toque', um: true, faz: 'socorro', texto: () => 'saiu de Morrendo, com 1 de Vida' },
  reanimacao: { nome: 'Reanimação', alcance: 'toque', um: true, faz: 'socorro', revive: true, texto: () => 'voltou à vida, com 1 de Vida' },
  'dead man switch': { nome: 'Dead Man Switch', alcance: 'medio', um: true, faz: 'treino' },
  'reprogramacao mental': { nome: 'Reprogramação Mental', alcance: 'toque', um: true, faz: 'poder' },
  'passo:transfusao': { nome: 'Transfusão Vital', alcance: 'toque', um: true, faz: 'cura', passo: 'transfusao', texto: (n) => `${n} de Vida` },
  'passo:canalizar': { nome: 'Canalizar o Medo', alcance: 'toque', um: true, faz: 'empresta', passo: 'canalizar' },
  'passo:milagre': { nome: 'Milagre Ionizante', alcance: 'toque', um: true, faz: 'limpa', tira: DO_MILAGRE, umaSo: true, passo: 'milagre' },
  ritual: { nome: 'Ritual', alcance: 'curto', faz: 'efeito' },
  'passo:vampirismo': { nome: 'Vampirismo', alcance: 'curto', um: true, faz: 'vasos', passo: 'vampirismo', texto: (n) => `${n} de Vida` },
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
    const { pericia, passo }: Ajuda = AJUDAS[nome]
    if (passo) return agente.rituals.list.some((r) => passoDoRitual(r) === passo)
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
