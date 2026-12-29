// Conjuração complexa e rituais desconhecidos (puro, testado; Sobrevivendo ao Horror, p. 114 a 118).
// Só dados de regra, com palavras próprias. Quem gasta e rola é `usarRitual`, em `rolagens.ts`; a janela é
// `src/ficha/ConjuracaoComplexa.svelte`.

import { semAcento } from './agentes'
import { achar } from './efeitoRolagem'
import type { Agente, Ritual } from './esquema'
import type { FormaRitual } from './gasto'
import type { Atributo } from './regras'

export const ETAPAS = ['Símbolo', 'Componentes', 'Invocação'] as const

export type ElementoSimbolo = 'Sangue' | 'Morte' | 'Conhecimento' | 'Energia'

export interface EfeitoDoSimbolo {
  id: string
  elemento: ElementoSimbolo
  nome: string
  /** Só em rituais que causam dano do elemento, ou que têm teste de resistência. */
  pede?: 'dano' | 'resistencia'
  /** Lembrete que entra no aviso quando o ritual funciona. */
  aoPassar?: string
}

export const MATERIAIS: Record<ElementoSimbolo, string> = {
  Sangue: 'Sangue',
  Morte: 'Cinzas ou carvão',
  Conhecimento: 'Tinta dourada',
  Energia: 'Luz forte ou fogo',
}

export const EFEITOS_DO_SIMBOLO: EfeitoDoSimbolo[] = [
  { id: 'sangue-cura', elemento: 'Sangue', nome: 'Recuperar 2d6 de Vida se passar' },
  { id: 'sangue-dano', elemento: 'Sangue', nome: 'Mais um dado de dano', pede: 'dano' },
  { id: 'sangue-sangrar', elemento: 'Sangue', nome: 'Quem falhar em resistir fica sangrando', pede: 'resistencia', aoPassar: 'Quem falhar em resistir fica sangrando' },
  { id: 'morte-dt', elemento: 'Morte', nome: '+2 na DT para resistir' },
  { id: 'morte-dano', elemento: 'Morte', nome: 'Mais um dado de dano', pede: 'dano' },
  { id: 'morte-testes', elemento: 'Morte', nome: 'Quem falhar em resistir sofre −2 em testes na cena', pede: 'resistencia', aoPassar: 'Quem falhar em resistir sofre −2 em testes até o fim da cena' },
  { id: 'conhecimento-limite', elemento: 'Conhecimento', nome: '+2 no limite de PE do ritual' },
  { id: 'conhecimento-dano', elemento: 'Conhecimento', nome: 'Mais um dado de dano', pede: 'dano' },
  { id: 'conhecimento-requisito', elemento: 'Conhecimento', nome: 'Ignorar um requisito de um aprimoramento, como a afinidade' },
  { id: 'energia-movimento', elemento: 'Energia', nome: 'Uma ação de movimento a mais no próximo turno, se passar', aoPassar: 'Você tem uma ação de movimento a mais no próximo turno' },
  { id: 'energia-dano', elemento: 'Energia', nome: 'Mais um dado de dano', pede: 'dano' },
  { id: 'energia-ofuscar', elemento: 'Energia', nome: 'Quem falhar em resistir fica ofuscado', pede: 'resistencia', aoPassar: 'Quem falhar em resistir fica ofuscado' },
]
const efeito = (id: string) => EFEITOS_DO_SIMBOLO.find((e) => e.id === id)

const ehMedo = (r: Pick<Ritual, 'element'>) => semAcento(r.element).trim() === 'medo'
const temDados = (r: Ritual) => Object.values(r.forms).some((f) => /\dd\d|^d\d/i.test(f))

/** O que dá para escolher ao desenhar com cada material neste ritual. */
export function efeitosDoSimbolo(r: Ritual, elemento: ElementoSimbolo): EfeitoDoSimbolo[] {
  const doElemento = r.element === elemento || r.element === 'Varia'
  return EFEITOS_DO_SIMBOLO.filter((e) => e.elemento === elemento && (e.pede !== 'dano' || (doElemento && temDados(r))) && (e.pede !== 'resistencia' || !!r.resistance.trim()))
}

/** Mesclar Elemento (o que Anular Ritual vira nesta regra) deixa juntar um segundo elemento. */
export const limiteDeElementos = (agente: Agente) => (achar(agente, 'anular ritual') || achar(agente, 'mesclar elemento') ? 2 : 1)

/** Marca um efeito, um por elemento; passando do limite, sai o mais antigo. */
export function alternarEfeito(marcados: string[], id: string, limite: number): string[] {
  if (marcados.includes(id)) return marcados.filter((x) => x !== id)
  const outros = marcados.filter((x) => efeito(x)?.elemento !== efeito(id)?.elemento)
  return [...outros.slice(Math.max(0, outros.length + 1 - limite)), id]
}

/** Uma conjuração em andamento. */
export interface Conjuracao {
  ritual: Ritual
  /** Não está na ficha: DT maior, e falhar causa um desastre. */
  desconhecido: boolean
  etapa: 1 | 2 | 3
  /** Efeitos do material do símbolo. */
  simbolo: string[]
  /** Consome os componentes por completo. */
  consumir: boolean
  /** Ações padrão a mais nas três rodadas. */
  acoes: number
  forma: FormaRitual
  /** Opções de poderes e catalisadores (`conjurar.ts`). */
  opcoes: string[]
  /** Guarda o ritual para soltar depois, em vez de conjurar agora. */
  guardar: boolean
  /** A janela ligou "Desprevenido" e desliga no fim. */
  desprevenido: boolean
}

export const novaConjuracao = (ritual: Ritual, desconhecido = false): Conjuracao => ({
  ritual,
  desconhecido,
  etapa: 1,
  simbolo: [],
  consumir: false,
  acoes: 0,
  forma: 'normal',
  opcoes: [],
  guardar: false,
  desprevenido: false,
})

export const ehCatalisador = (opcao: string) => opcao.startsWith('catalisador-')

/** O que as etapas somam ao teste de Ocultismo e ao ritual. */
export interface EfeitoComplexo {
  desconhecido: boolean
  /** Dados de d20 a mais ou a menos no teste de Ocultismo. */
  dados: number
  bonus: number
  /** Soma à DT do teste de Ocultismo. */
  dtOcultismo: number
  /** Soma à DT de quem resiste. */
  dt: number
  /** Dados a mais iguais aos do ritual. */
  maisDados: number
  limite: number
  /** Vida recuperada se passar. */
  cura: string
  aoPassar: string[]
  /** De onde veio cada bônus do teste. */
  motivos: string[]
}

export function contaComplexa(agente: Agente, c: Conjuracao): EfeitoComplexo {
  const marcados = c.simbolo.map(efeito).filter((e) => !!e)
  const tem = (final: string) => marcados.filter((e) => e.id.endsWith(final)).length
  // O catalisador entra no lugar do componente, e nos rituais de Medo consumir não dá nada.
  const consome = c.consumir && !ehMedo(c.ritual) && !c.opcoes.some(ehCatalisador)
  const acoes = Math.max(0, c.acoes)
  return {
    desconhecido: c.desconhecido,
    // Com dois elementos, a penalidade continua uma só.
    dados: +consome - +(marcados.length > 0),
    bonus: acoes * 2,
    dtOcultismo: c.desconhecido ? 5 : 0,
    dt: 2 * tem('-dt'),
    maisDados: tem('-dano'),
    limite: Math.max(0, agente.attributes.PRE) + 2 * tem('-limite'),
    cura: tem('-cura') ? '2d6' : '',
    aoPassar: marcados.flatMap((e) => e.aoPassar ?? []),
    motivos: [
      ...(marcados.length ? [`Símbolo com ${marcados.map((e) => e.elemento).join(' e ')}: −1d20`] : []),
      ...(consome ? ['Componentes consumidos: +1d20'] : []),
      ...(acoes ? [`Ações a mais: +${acoes * 2}`] : []),
      ...(c.desconhecido ? ['Ritual desconhecido: +5 na DT'] : []),
    ],
  }
}

/** Rituais que dá para guardar: os de reação e, com Conjuração Marcial, na arma, os de ação padrão ou menor. */
export function podeGuardar(agente: Agente, r: Pick<Ritual, 'execution'>): 'corpo' | 'arma' | null {
  const execucao = semAcento(r.execution)
  if (execucao.includes('reacao')) return 'corpo'
  return achar(agente, 'conjuracao marcial') && /padrao|movimento|livre/.test(execucao) ? 'arma' : null
}

export interface Desastre {
  numero: number
  nome: string
  texto: string
  /** Rolagem do dano, já pelo círculo. */
  dano?: { dados: string; em: 'pv' | 'mental' }
  /** Perde 1 para sempre e fica com a condição até o fim da cena. */
  atributo?: Atributo
  condicao?: string
}

/** Os oito desastres de quem falha num ritual desconhecido (p. 118). `dt`: a dos rituais da ficha. */
export function desastre(numero: number, ritual: Pick<Ritual, 'circle' | 'element'>, nex: number, dt: number): Desastre {
  const perde = (nome: string, texto: string, atributo: Atributo, condicao: string): Desastre => ({ numero, nome, texto, atributo, condicao })
  switch (numero) {
    case 1:
      return { numero, nome: 'Consumido pelo Outro Lado', texto: `O personagem morre e vira uma criatura de ${ritual.element}, controlada pelo mestre, com VD ${nex * 4} ou o mais próximo acima. Ela age na próxima rodada.` }
    case 2:
      return { numero, nome: 'Surto elemental', texto: `Uma explosão de ${ritual.element} atinge você e todos a até 9 m. Os outros têm direito a Reflexos, DT ${dt + 5}, para levar metade.`, dano: { dados: `${3 * ritual.circle}d12`, em: 'pv' } }
    case 3:
      return { numero, nome: 'Assalto psíquico', texto: 'Visões demais para uma mente humana: dano mental em você.', dano: { dados: `${2 * ritual.circle}d10`, em: 'mental' } }
    case 4:
      return perde('Decrepitude motora', 'Os nervos falham.', 'AGI', 'desprevenido')
    case 5:
      return perde('Definhamento muscular', 'Os músculos são em parte consumidos.', 'FOR', 'debilitado')
    case 6:
      return perde('Oblívio mental', 'Parte das lembranças some.', 'INT', 'esmorecido')
    case 7:
      return perde('Eu perdido', 'Parte da personalidade se apaga.', 'PRE', 'alquebrado')
    default:
      return perde('Dor profunda', 'Os órgãos se transformam, com muita dor.', 'VIG', 'enjoado')
  }
}

/** DT de Ocultismo para aprender um ritual num interlúdio, por círculo (p. 113). */
export const dtParaAprender = (circulo: number) => 15 + 5 * circulo

/** PE ou PD presos em rituais guardados: só voltam depois de soltos. */
export const pontosPresos = (agente: Pick<Agente, 'rituals'>) => agente.rituals.prepared.reduce((t, r) => t + r.cost, 0)
