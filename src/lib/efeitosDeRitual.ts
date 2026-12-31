// O que um ritual conjurado deixa somado até acabar, em quem conjurou ou num aliado (puro, testado).
// Cada um vira uma chave em `scene.effects`: "ritual:<id>:<forma>:<escolha>:<elemento>". A escolha é o atributo, a
// parte protegida ou o id do ataque da arma ('' = ainda não escolheu: vale em todas as que servem).
// Livro de Regras, p. 124 a 142; Sobrevivendo ao Horror, p. 49 a 56.

import { achar, type ArmaDoAtaque, type Efeito } from './efeitoRolagem'
import type { EfeitoDeCena } from './efeitosDeCena'
import type { Agente, Ataque, Ritual } from './esquema'
import { FORMAS_RITUAL, type FormaRitual } from './gasto'
import type { Numeros } from './habilidadesAutomaticas'
import { PERICIAS } from './regras'
import { ritualNoCatalogo } from './ritualNoCatalogo'

/** Quem pode receber: só quem conjura, um ser ou vários. */
export type QuemRecebe = 'mim' | 'um' | 'varios'

interface NaRolagem {
  perto: boolean
  arma: ArmaDoAtaque
  agente: Agente
}

interface Regra {
  nome: string
  /** Por forma; '' = nesta forma nada fica ligado. */
  resumo: [string, string, string]
  quem?: [QuemRecebe, QuemRecebe, QuemRecebe]
  /** Rótulo e opções; a primeira já vem marcada. */
  opcoes?: { rotulo: string; lista: [chave: string, nome: string][] }
  /** Vale numa arma só: 'perto' = corpo a corpo. */
  arma?: 'perto' | 'qualquer'
  /** O ritual é do elemento escolhido ao aprender. */
  elemento?: boolean
  numeros?: (f: number, agente: Agente, escolha: string, vezes: number) => Numeros
  ataque?: (f: number, onde: NaRolagem, elemento: string) => Efeito | null
  /** Começa contando isto, e cai um de cada vez. */
  conta?: { vezes: [number, number, number]; rotulo: string }
  /** Dado que se soma a um teste, um por vez; no máximo, a Sanidade perdida. */
  umDado?: [string, number][]
  sustentada?: [boolean, boolean, boolean]
  /** Não acaba com a cena. */
  dia?: boolean
}

const RESISTENCIAS = ['fortitude', 'reflexos', 'vontade']
const nasResistencias = (n: number) => Object.fromEntries(RESISTENCIAS.map((p) => [p, n]))
const FISICOS = ['Balístico', 'Corte', 'Impacto', 'Perfuração']
const PARANORMAIS = ['Sangue', 'Morte', 'Conhecimento', 'Energia', 'Medo']
const resiste = (tipos: string[], n: number) => Object.fromEntries(tipos.map((t) => [t, n]))
const SEMPRE: [boolean, boolean, boolean] = [true, true, true]

export const RITUAIS_QUE_FICAM: Record<string, Regra> = {
  'amaldicoar-arma': {
    nome: 'Amaldiçoar Arma',
    resumo: ['+1d6 de dano do elemento na arma', '+2d6 de dano do elemento na arma', '+4d6 de dano do elemento na arma'],
    quem: ['um', 'um', 'um'],
    arma: 'qualquer',
    elemento: true,
    ataque: (f, _, elemento) => ({ danoExtra: { dados: ['1d6', '2d6', '4d6'][f], tipo: elemento || undefined } }),
  },
  'amaldicoar-tecnologia': { nome: 'Amaldiçoar Tecnologia', resumo: ['Um acessório ou arma de fogo ganha uma modificação: escreva no item', 'Um acessório ou arma de fogo ganha duas modificações: escreva no item', 'Um acessório ou arma de fogo ganha três modificações: escreva no item'], quem: ['um', 'um', 'um'] },
  descarnar: { nome: 'Descarnar', resumo: ['', '', '+4d8 de dano de Sangue corpo a corpo, e quem é atingido fica com hemorragia'], ataque: (_, { perto }) => (perto ? { danoExtra: { dados: '4d8', tipo: 'Sangue' } } : null), sustentada: [false, false, true] },
  'aprimorar-fisico': {
    nome: 'Aprimorar Físico',
    resumo: ['+1 em Agilidade ou Força', '+2 em Agilidade ou Força', '+3 em Agilidade ou Força'],
    quem: ['um', 'um', 'um'],
    opcoes: { rotulo: 'Atributo', lista: [['AGI', 'Agilidade'], ['FOR', 'Força']] },
    numeros: (f, _, e) => ({ atributosMais: { [e]: f + 1 } }),
  },
  'aprimorar-mente': {
    nome: 'Aprimorar Mente',
    resumo: ['+1 em Intelecto ou Presença', '+2 em Intelecto ou Presença', '+3 em Intelecto ou Presença'],
    quem: ['um', 'um', 'um'],
    opcoes: { rotulo: 'Atributo', lista: [['INT', 'Intelecto'], ['PRE', 'Presença']] },
    // A DT dos rituais vem da Presença; os PE e as perícias treinadas não mudam.
    numeros: (f, _, e) => ({ atributosMais: { [e]: f + 1 }, ...(e === 'PRE' ? { dtRituais: f + 1 } : {}) }),
  },
  'arma-atroz': {
    nome: 'Arma Atroz',
    resumo: ['+2 no ataque e +1 na margem', '+5 no ataque e +1 na margem', '+5 no ataque, +2 na margem e no multiplicador'],
    quem: ['um', 'um', 'um'],
    arma: 'perto',
    sustentada: SEMPRE,
    ataque: (f) => ({ teste: [2, 5, 5][f], margem: [1, 1, 2][f], multiplicador: [0, 0, 2][f] }),
  },
  'armadura-de-sangue': {
    nome: 'Armadura de Sangue',
    resumo: ['+5 na Defesa, sem somar com a do equipamento', '+10 na Defesa, sem somar com a do equipamento, e resistência 5 a dano físico', '+15 na Defesa, sem somar com a do equipamento, e resistência 10 a dano físico'],
    // Com proteção vestida, vale só o que passar dela.
    numeros: (f, a) => ({ defesa: Math.max(0, [5, 10, 15][f] - Math.max(0, a.defense.equip)), ...(f ? { resiste: resiste(FISICOS, f * 5) } : {}) }),
  },
  'chamas-do-caos': {
    nome: 'Chamas do Caos',
    resumo: ['+1d6 de fogo na arma', 'Uma vez por rodada, com uma ação de movimento, lança a labareda', 'Uma vez por rodada, com uma ação de movimento, lança a labareda'],
    quem: ['um', 'mim', 'mim'],
    opcoes: { rotulo: 'Efeito', lista: [['arma', 'Chamejar uma arma'], ['outro', 'Esquentar, extinguir ou modelar']] },
    arma: 'perto',
    sustentada: [false, true, true],
    ataque: (f) => (f ? null : { danoExtra: { dados: '1d6', tipo: 'Fogo' } }),
  },
  'coincidencia-forcada': { nome: 'Coincidência Forçada', resumo: ['+2 em testes de perícia', '+2 em testes de perícia', '+5 em testes de perícia'], quem: ['um', 'varios', 'varios'], numeros: (f) => ({ pericias: Object.fromEntries(PERICIAS.map((p) => [p.chave, [2, 2, 5][f]])) }) },
  'contato-paranormal': {
    nome: 'Contato Paranormal',
    resumo: ['Soma 1d6 a um teste; se sair 6, tira 2 de Sanidade', 'Soma 1d8 a um teste; se sair 8, tira 3 de Sanidade', 'Soma 1d12 a um teste; se sair 12, tira 5 de Sanidade'],
    conta: { vezes: [6, 6, 6], rotulo: 'Tirar um dado' },
    umDado: [['1d6', 2], ['1d8', 3], ['1d12', 5]],
    dia: true,
  },
  'deteccao-de-ameacas': { nome: 'Detecção de Ameaças', resumo: ['', 'Não fica desprevenido e tem +5 para resistir a armadilhas, some à mão', 'Não fica desprevenido e tem +5 para resistir a armadilhas, some à mão'] },
  'distorcer-aparencia': { nome: 'Distorcer Aparência', resumo: ['+10 em Enganação, só para o disfarce', '+10 em Enganação, só para o disfarce', '+10 em Enganação, só para o disfarce'], quem: ['mim', 'um', 'varios'], numeros: () => ({ pericias: { enganacao: 10 } }) },
  embaralhar: {
    nome: 'Embaralhar',
    resumo: ['+2 na Defesa por cópia', '+2 na Defesa por cópia', '+2 na Defesa por cópia; quem destrói uma fica ofuscado por uma rodada'],
    conta: { vezes: [3, 5, 8], rotulo: 'Erraram: some uma cópia' },
    numeros: (_f, _a, _e, vezes) => ({ defesa: 2 * vezes }),
  },
  enfeiticar: { nome: 'Enfeitiçar', resumo: ['+10 em Diplomacia, só com quem foi enfeitiçado', '', '+10 em Diplomacia, só com quem foi enfeitiçado'], numeros: () => ({ pericias: { diplomacia: 10 } }) },
  'esconder-dos-olhos': {
    nome: 'Esconder dos Olhos',
    resumo: ['Invisível por uma rodada: +15 em Furtividade e camuflagem total, até atacar', 'Invisível com os aliados a até 3 m: +15 em Furtividade e camuflagem total, até atacar', 'Invisível mesmo atacando: +15 em Furtividade e camuflagem total'],
    quem: ['mim', 'varios', 'um'],
    sustentada: [false, true, true],
    numeros: () => ({ pericias: { furtividade: 15 } }),
  },
  'fedor-putrido': { nome: 'Fedor Pútrido', resumo: ['+5 em Furtividade, −3d20 em Diplomacia e +10 em Enganação para se fingir de morto (some à mão)', '+5 em Furtividade, −3d20 em Diplomacia e +10 em Enganação para se fingir de morto (some à mão)', '+5 em Furtividade, −3d20 em Diplomacia e +10 em Enganação para se fingir de morto (some à mão)'], quem: ['mim', 'um', 'varios'], sustentada: SEMPRE, numeros: () => ({ pericias: { furtividade: 5 }, dadosDe: { diplomacia: -3 } }) },
  'forma-monstruosa': {
    nome: 'Forma Monstruosa',
    resumo: ['+5 no ataque e no dano corpo a corpo; não fala nem conjura', '+5 no ataque e no dano corpo a corpo; não fala nem conjura; imune a atordoamento, fadiga, sangramento, sono e veneno', '+10 no ataque e no dano corpo a corpo; não fala nem conjura'],
    ataque: (f, { perto }) => (perto ? { teste: f === 2 ? 10 : 5, dano: f === 2 ? 10 : 5 } : null),
  },
  'fortalecimento-sensorial': {
    nome: 'Fortalecimento Sensorial',
    resumo: ['+1d20 em Investigação, Luta, Percepção e Pontaria', '+1d20 em Investigação, Luta, Percepção e Pontaria; inimigos têm −1d20 para atacar você', '+1d20 em Investigação, Luta, Percepção e Pontaria; inimigos têm −1d20 para atacar você; +10 na Defesa e em Reflexos, sem ficar surpreendido nem desprevenido'],
    numeros: (f) => ({ dadosDe: { investigacao: 1, luta: 1, percepcao: 1, pontaria: 1 }, ...(f === 2 ? { defesa: 10, pericias: { reflexos: 10 } } : {}) }),
  },
  'martirio-de-sangue': {
    nome: 'Martírio de Sangue',
    resumo: ['+10 no ataque e no dano corpo a corpo e na Defesa, cura acelerada 10, −3d20 para interagir; no fim da cena o personagem é perdido', '+20 no ataque e no dano corpo a corpo e na Defesa, cura acelerada 10, −3d20 para interagir; no fim da cena o personagem é perdido', ''],
    numeros: (f) => ({ defesa: (f + 1) * 10, dadosDe: { diplomacia: -3, enganacao: -3 } }),
    ataque: (f, { perto, arma }) => (perto ? { teste: (f + 1) * 10, dano: (f + 1) * 10, ...(arma.semArma ? { dadosDaArma: 1 } : {}) } : null),
  },
  'medo-tangivel': { nome: 'Medo Tangível', resumo: ['Imune a condições físicas, doenças e venenos; sem dano extra de crítico ou furtivo; dano físico não o deixa com menos de 1 de Vida', 'Imune a condições físicas, doenças e venenos; sem dano extra de crítico ou furtivo; dano físico não o deixa com menos de 1 de Vida', 'Imune a condições físicas, doenças e venenos; sem dano extra de crítico ou furtivo; dano físico não o deixa com menos de 1 de Vida'] },
  mutar: { nome: 'Mutar', resumo: ['+10 em Furtividade, sem ouvir nem ser ouvido; em cena de furtividade, cada ganho de visibilidade é 1 menor', '+10 em Furtividade, sem ouvir nem ser ouvido; em cena de furtividade, cada ganho de visibilidade é 1 menor', '+10 em Furtividade, sem ouvir nem ser ouvido; em cena de furtividade, cada ganho de visibilidade é 1 menor'], quem: ['mim', 'um', 'varios'], numeros: () => ({ pericias: { furtividade: 10 } }) },
  'odio-incontrolavel': {
    nome: 'Ódio Incontrolável',
    resumo: ['+2 no ataque e no dano corpo a corpo e resistência 5 a dano físico; nada que exija calma', '+2 no ataque e no dano corpo a corpo, um ataque a mais ao agredir e resistência 5 a dano físico; nada que exija calma', '+5 no ataque e no dano corpo a corpo, um ataque a mais ao agredir e metade do dano físico; nada que exija calma'],
    quem: ['um', 'um', 'um'],
    numeros: (f) => (f === 2 ? { metade: FISICOS } : { resiste: resiste(FISICOS, 5) }),
    ataque: (f, { perto }) => (perto ? { teste: f === 2 ? 5 : 2, dano: f === 2 ? 5 : 2 } : null),
  },
  'odor-da-cacada': { nome: 'Odor da Caçada', resumo: ['Faro; em perseguição, +5 em Atletismo e esforço extra sem perder Vida; depois, fome e sede', 'Faro; em perseguição, +5 em Atletismo e esforço extra sem perder Vida; depois, fome e sede', 'Faro; em perseguição, +5 em Atletismo e esforço extra sem perder Vida; depois, fome e sede'], quem: ['mim', 'um', 'varios'] },
  'polarizacao-caotica': {
    nome: 'Polarização Caótica',
    resumo: ['Atrai metal com uma ação de movimento ou resiste 5 a dano físico', '', 'Move algo de até 10 espaços por 9 m, com uma ação de movimento'],
    opcoes: { rotulo: 'Efeito', lista: [['repelir', 'Repelir'], ['atrair', 'Atrair']] },
    sustentada: SEMPRE,
    numeros: (f, _, e) => (f === 0 && e === 'repelir' ? { resiste: resiste(FISICOS, 5) } : {}),
  },
  'protecao-contra-rituais': {
    nome: 'Proteção contra Rituais',
    resumo: ['Resistência 5 a dano paranormal; +5 para resistir a rituais e criaturas', 'Resistência 5 a dano paranormal; +5 para resistir a rituais e criaturas', 'Resistência 10 a dano paranormal; +10 para resistir a rituais e criaturas'],
    quem: ['um', 'varios', 'varios'],
    numeros: (f) => ({ resiste: resiste(PARANORMAIS, f === 2 ? 10 : 5), pericias: nasResistencias(f === 2 ? 10 : 5) }),
  },
  'alterar-destino': {
    nome: 'Alterar Destino',
    resumo: ['+15 num teste de resistência ou na Defesa contra um ataque: tire daqui depois', '+15 num teste de resistência ou na Defesa contra um ataque: tire daqui depois', '+15 num teste de resistência ou na Defesa contra um ataque: tire daqui depois'],
    quem: ['mim', 'mim', 'um'],
    opcoes: { rotulo: 'Bônus', lista: [['resistencia', 'Teste de resistência'], ['defesa', 'Defesa']] },
    numeros: (_f, _a, e) => (e === 'defesa' ? { defesa: 15 } : { pericias: nasResistencias(15) }),
  },
  'salto-fantasma': { nome: 'Salto Fantasma', resumo: ['', '+10 na Defesa e em Reflexos contra um ataque ou efeito: tire daqui depois', ''], numeros: () => ({ defesa: 10, pericias: { reflexos: 10 } }) },
  tremeluzir: { nome: 'Tremeluzir', resumo: ['Atravessa objetos com uma ação de movimento (1 em 1d4: não atravessa); em perseguição, corta caminho sem penalidade', 'Atravessa objetos com uma ação de movimento (1 em 1d4: não atravessa); em perseguição, corta caminho sem penalidade', 'Atravessa objetos com uma ação de movimento (1 em 1d4: não atravessa); em perseguição, corta caminho sem penalidade'], quem: ['mim', 'um', 'varios'], sustentada: SEMPRE },
  'velocidade-mortal': { nome: 'Velocidade Mortal', resumo: ['Uma ação de movimento a mais por turno', 'Uma ação padrão a mais por turno', 'Uma ação de movimento a mais por turno'], quem: ['um', 'um', 'varios'], sustentada: SEMPRE },
}

/** Nem toda forma tem as opções da primeira. */
const opcoesDa = (id: string, f: number): Regra['opcoes'] | undefined => ((id === 'chamas-do-caos' || id === 'polarizacao-caotica') && f ? undefined : RITUAIS_QUE_FICAM[id].opcoes)
const armaDa = (id: string, f: number): Regra['arma'] | undefined => (id === 'chamas-do-caos' && f ? undefined : RITUAIS_QUE_FICAM[id].arma)

export interface RitualQueFica {
  id: string
  forma: number
  quem: QuemRecebe
  opcoes: Regra['opcoes'] | null
  arma: Regra['arma'] | null
  /** Falta saber de que elemento é. */
  pedeElemento: boolean
  /** Quantas vezes conta ao começar. */
  vezes: number
  resumo: string
}

/** Null = nesta forma nada fica ligado. */
export function ritualQueFica(r: Pick<Ritual, 'catalogId' | 'name' | 'element'>, forma: FormaRitual): RitualQueFica | null {
  const id = ritualNoCatalogo(r)?.id ?? ''
  const regra = RITUAIS_QUE_FICAM[id]
  const f = FORMAS_RITUAL.indexOf(forma)
  if (!regra?.resumo[f]) return null
  return {
    id,
    forma: f,
    quem: regra.quem?.[f] ?? 'mim',
    opcoes: opcoesDa(id, f) ?? null,
    arma: armaDa(id, f) ?? null,
    pedeElemento: !!regra.elemento && !PARANORMAIS.includes(r.element),
    vezes: regra.conta?.vezes[f] ?? 1,
    resumo: regra.resumo[f],
  }
}

export interface EscolhasDoRitual {
  /** De `opcoes`. */
  opcao: string
  /** Id do ataque da ficha de quem recebe. */
  arma: string
  elemento: string
}

/** Escolheu um uso que não deixa nada somado. */
export const semNada = (r: RitualQueFica, e: Partial<EscolhasDoRitual>) => !!r.arma && e.opcao === 'outro'

export const chaveDoRitual = (r: RitualQueFica, elemento: string, e: Partial<EscolhasDoRitual> = {}): string =>
  ['ritual', r.id, r.forma, r.arma ? (e.arma ?? '') : r.opcoes ? e.opcao || r.opcoes.lista[0][0] : '', RITUAIS_QUE_FICAM[r.id].elemento ? (PARANORMAIS.includes(elemento) ? elemento : (e.elemento ?? '')) : ''].join(':')

// ---------- Sustentados ----------

/** Os que não são sustentados em todas as formas; os outros vão pela duração do catálogo. */
const SUSTENTA: Record<string, [boolean, boolean, boolean]> = {
  'dissonancia-acustica': [true, true, false],
  'aurora-da-verdade': [true, true, false],
  descarnar: [false, false, true],
  'esconder-dos-olhos': [false, true, true],
  'tecer-ilusao': [false, true, false],
}
/** O que mais custa manter, além do PE: dano que resistência não segura. */
const PRECO: Record<string, { dados: string; tipo: string }> = { 'fedor-putrido': { dados: '1d4', tipo: 'Morte' }, tremeluzir: { dados: '1d4', tipo: 'Energia' } }

const sustenta = (id: string, f: number) => RITUAIS_QUE_FICAM[id]?.sustentada?.[f] ?? SUSTENTA[id]?.[f] ?? /sustentada/i.test(ritualNoCatalogo({ catalogId: id, name: '' })?.duracao ?? '')

/** A chave de quem mantém o ritual; '' = não é sustentado nesta forma. */
export function chaveSustentada(r: Pick<Ritual, 'catalogId' | 'name'>, forma: FormaRitual): string {
  const id = ritualNoCatalogo(r)?.id ?? ''
  const f = FORMAS_RITUAL.indexOf(forma)
  return id && sustenta(id, f) ? `sustenta:${id}:${f}` : ''
}

function efeitoSustentado(chave: string): EfeitoDeCena | null {
  const [, id, f, ...sobra] = chave.split(':')
  const nome = ritualNoCatalogo({ catalogId: id, name: '' })?.nome
  return nome && ['0', '1', '2'].includes(f) && !sobra.length && sustenta(id, Number(f)) ? { nome, resumo: 'Você está sustentando este ritual', sustentada: true, ...(PRECO[id] && { preco: PRECO[id] }) } : null
}

/** Os que esta pessoa sustenta, do mais antigo ao mais novo: o efeito em si pode estar nela, num aliado ou num alvo. */
export const sustentadosEm = (efeitos: string[]): string[] => [...new Set(efeitos)].filter((x) => x.startsWith('sustenta:') && !!efeitoDoRitual(x))
const mesmoRitual = (a: string, b: string) => [a, b].every((x) => /^(ritual|sustenta):/.test(x)) && idDaChave(a) === idDaChave(b)
/** Parar de sustentar tira também o efeito que estava em quem sustenta, e o contrário. */
export const semRitual = (efeitos: string[], chave: string): string[] => efeitos.filter((x) => x !== chave && !(mesmoRitual(x, chave) && (chave.startsWith('sustenta:') || (x.startsWith('sustenta:') && !efeitos.some((y) => y !== chave && y.startsWith('ritual:') && mesmoRitual(y, chave))))))
/** Começa a sustentar; os mais antigos que passam do limite acabam. */
export function comSustento(efeitos: string[], chave: string, limite: number): { efeitos: string[]; acabaram: string[] } {
  const outros = efeitos.filter((x) => !(x.startsWith('sustenta:') && mesmoRitual(x, chave)))
  const antigos = sustentadosEm(outros)
  const acabaram = antigos.slice(0, Math.max(0, antigos.length + 1 - limite))
  return { efeitos: [...acabaram.reduce(semRitual, outros), chave], acabaram }
}
/** Pelo id do catálogo. */
export const sustentadosPor = (agente: Pick<Agente, 'scene'>): string[] => sustentadosEm(agente.scene.effects).map(idDaChave)
/** Fluxo de Poder deixa manter dois. */
export const limiteSustentados = (agente: Pick<Agente, 'abilities'>): number => (achar(agente as Agente, 'fluxo de poder') ? 2 : 1)

const guardados = new Map<string, EfeitoDeCena | null>()

/** O efeito por trás da chave; null = não é de um ritual conhecido. */
export function efeitoDoRitual(chave: string): EfeitoDeCena | null {
  if (chave.startsWith('sustenta:')) return efeitoSustentado(chave)
  if (!chave.startsWith('ritual:')) return null
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const [, id, f, escolha = '', elemento = '', ...sobra] = chave.split(':')
  const regra = Object.hasOwn(RITUAIS_QUE_FICAM, id) ? RITUAIS_QUE_FICAM[id] : undefined
  const forma = ['0', '1', '2'].indexOf(f)
  const [arma, opcoes] = regra && forma >= 0 ? [armaDa(id, forma), opcoesDa(id, forma)] : []
  const opcao = arma ? undefined : opcoes?.lista.find(([c]) => c === escolha)
  const certa = !!arma || (opcoes ? !!opcao : !escolha)
  const vale = !!regra?.resumo[forma] && certa && !sobra.length && (!elemento || (!!regra.elemento && PARANORMAIS.includes(elemento)))
  const efeito: EfeitoDeCena | null = !vale ? null : {
    nome: regra.nome,
    resumo: `${opcao ? `${opcao[1]}: ` : ''}${regra.resumo[forma]}${elemento ? ` (${elemento})` : ''}${regra.sustentada?.[forma] ? '. Sustentado' : ''}`,
    numeros: regra.numeros && ((vezes, agente) => regra.numeros!(forma, agente, escolha, vezes)),
    ataque: regra.ataque && ((perto, _vezes, agente, { arma: usada, ataque }) => {
      const serve = !arma || (!usada.semArma && (arma === 'qualquer' || perto) && (!escolha || escolha === ataque.id))
      return serve ? regra.ataque!(forma, { perto, arma: usada, agente }, elemento) : null
    }),
    ...(arma ? { naArma: { escolhida: escolha, soPerto: arma === 'perto', com: (ataque: string) => ['ritual', id, f, ataque, elemento].join(':') } } : {}),
    ...(regra.conta ? { conta: regra.conta.rotulo } : {}),
    ...(regra.umDado ? { umDado: { dados: regra.umDado[forma][0], tiraSanidade: regra.umDado[forma][1] } } : {}),
    ...(regra.dia ? { dia: true } : {}),
  }
  // As chaves vêm também de outras pessoas: a lista não cresce sem fim.
  if (guardados.size > 500) guardados.clear()
  guardados.set(chave, efeito)
  return efeito
}

const idDaChave = (chave: string) => chave.split(':')[1]
/** O mesmo ritual, conjurado de novo, toma o lugar do anterior; em armas diferentes, ficam os dois. */
export function comRitual(efeitos: string[], chave: string, vezes = 1): string[] {
  const arma = !!efeitoDoRitual(chave)?.naArma
  const mesmo = (x: string) => x.startsWith('ritual:') && idDaChave(x) === idDaChave(chave) && (!arma || x.split(':')[3] === chave.split(':')[3])
  return [...efeitos.filter((x) => !mesmo(x)), ...Array<string>(vezes).fill(chave)]
}

/** Rituais da ficha que deixam algo num aliado, pelo id do catálogo. */
export const rituaisParaAliados = (agente: Pick<Agente, 'rituals'>): string[] =>
  [...new Set(agente.rituals.list.map((r) => ritualNoCatalogo(r)?.id ?? ''))].filter((id) => RITUAIS_QUE_FICAM[id]?.quem?.some((q) => q !== 'mim'))

/** Rituais ligados que mudam a perseguição ou a furtividade: "ritual:odor-da-cacada". */
export const jeitosDosRituais = (efeitos: string[]): string[] => [...new Set(efeitos.filter((x) => efeitoDoRitual(x)).map((x) => `ritual:${idDaChave(x)}`))].filter((x) => ['ritual:odor-da-cacada', 'ritual:tremeluzir', 'ritual:mutar'].includes(x))

/** Os ataques em que o ritual cabe. */
export const armasDoRitual = (agente: Pick<Agente, 'attacks'>, soPerto: boolean): Ataque[] => agente.attacks.filter((a) => !soPerto || a.skill === 'luta')

/** Em quem o ritual vai, escolhido antes de conjurar. */
export interface DestinoDoRitual extends EscolhasDoRitual {
  mim: boolean
  /** Alguém que não está na mesa daqui: nada entra na ficha. */
  outra: boolean
  /** Tokens dos aliados. */
  aliados: string[]
}
export const novoDestino = (): DestinoDoRitual => ({ mim: true, outra: false, aliados: [], opcao: '', arma: '', elemento: '' })

/** Cabe nesta forma? Texto = por que não. */
export function naoCabe(r: RitualQueFica | null, d: DestinoDoRitual): string {
  if (!r) return ''
  const quantos = Number(d.mim) + Number(d.outra) + d.aliados.length
  if (!quantos) return 'Escolha quem recebe'
  if (r.quem === 'mim' && !d.mim) return 'Só em você'
  if (r.quem !== 'varios' && quantos > 1) return 'Só em um'
  return r.pedeElemento && !d.elemento && !semNada(r, d) ? 'Falta o elemento' : ''
}
