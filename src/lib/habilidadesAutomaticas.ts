// Habilidades que valem sempre, sem gastar nada: Técnica Letal, Mira de Elite, Gatuno... (puro, testado).
// Só entram nas contas se a habilidade está ligada na ficha (`automatic`): nas que vieram de antes, o
// bônus pode já ter sido somado à mão. As que mudam PV e outros máximos por NEX ficam em `automation`.
// Livro de Regras, p. 16 a 35 e 114 a 116; Homebrews 1.1.

import { achar, armaDoAtaque, ehFavorita, ehHomebrew, nomeDaHabilidade, vezes, type ArmaDoAtaque, type Efeito } from './efeitoRolagem'
import { semAcento } from './texto'
import type { Agente, Ataque, Habilidade, Item, Ritual } from './esquema'
import { efeitosEmUso } from './efeitosDeCena'
import { numerosDoDescanso } from './interludio'
import { doItemNoAtaque, doItemNoRitual, efeitosDosItens } from './itensAutomaticos'
import { automaticasDoMonstro } from './monstruoso'
import { numerosDosPerigos } from './perigos'
import { ATRIBUTOS, ELEMENTOS, NOMES_ATRIBUTOS, PERICIAS, nomePericia, type Atributo } from './regras'

interface NoAtaque {
  agente: Agente
  h: Habilidade
  ataque: Ataque
  arma: ArmaDoAtaque
  favorita: boolean
}

/** Os números da ficha que uma habilidade muda. */
export interface Numeros {
  pericias?: Record<string, number>
  defesa?: number
  bloqueio?: number
  carga?: number
  pe?: number
  /** PE por turno; não muda a DT. */
  limitePe?: number
  dtRituais?: number
  /** Resistência a dano mental. */
  mental?: number
  /** Dados de d20 a mais em todos os testes de perícia. */
  dados?: number
  /** Dados de d20 a mais ou a menos em algumas perícias. */
  dadosDe?: Record<string, number>
  /** Atributo que a perícia pode usar no lugar do dela, se for maior. */
  atributos?: Record<string, Atributo>
  /** Soma ao atributo por um tempo: muda testes, dano e Defesa, não os máximos. */
  atributosMais?: Partial<Record<Atributo, number>>
  pv?: number
  /** Espaços a mais para carregar. */
  espacos?: number
  /** Itens de meio espaço ocupam um quarto. */
  leves?: boolean
  /** Resistência a dano: 'Dano' = qualquer um, ou o tipo. */
  resiste?: Record<string, number>
  /** Tipos de dano de que só passa a metade. */
  metade?: string[]
}

export type TipoDeEscolha = 'elemento' | 'ritual' | 'pericia' | 'arma' | 'atributo' | 'item'
/** Nome do campo e do aviso de quando falta escolher. */
export const NOMES_ESCOLHA: Record<TipoDeEscolha, [string, string]> = {
  elemento: ['Elemento', 'Falta escolher o elemento'],
  ritual: ['Ritual', 'Falta escolher o ritual'],
  pericia: ['Perícia', 'Falta escolher a perícia'],
  arma: ['Arma', 'Falta escolher a arma'],
  atributo: ['Atributo', 'Falta escolher o atributo'],
  item: ['Item', 'Falta escolher o item'],
}

/** O que uma habilidade muda num ritual. */
export interface NoRitual {
  /** PE a mais ou a menos. */
  custo?: number
  /** Soma à DT de quem resiste. */
  dt?: number
  /** Soma aos dados de dano ou cura. */
  dano?: number
  /** Dados a mais iguais aos do ritual. */
  maisDados?: number
  /** Soma ao limite de PE por turno. */
  limite?: number
}

export interface Automatica {
  /** O que faz, em poucas palavras, para a pessoa conferir antes de ligar. */
  resumo: string
  ataque?: (c: NoAtaque) => Efeito | null
  numeros?: (agente: Agente, h: Habilidade, extra: { forca: number; machucado: boolean }) => Numeros
  ritual?: (agente: Agente, h: Habilidade, ritual: Ritual) => NoRitual | null
  /** Só vale depois de usada, até o fim da cena (`agente.scene.effects`). */
  cena?: boolean
  /** Pede uma escolha, guardada em `choice`; dá para ter a habilidade mais de uma vez. */
  escolha?: TipoDeEscolha
  /** Só estas perícias ou atributos entram na escolha. */
  entre?: string[]
  /** Treina a perícia ou, se já era treinada, dá outra coisa. '' = a escolhida. */
  treina?: string
  /** Quanto cai a categoria do item. */
  categoria?: (agente: Agente, item: Item, h: Habilidade) => number
  /** Quantos espaços o item ocupa a menos. */
  espacosDoItem?: (item: Item, h: Habilidade) => number
  /** Pede a arma favorita. */
  favorita?: boolean
}

const nivel = (agente: Agente) => (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))
const corpoACorpo = (c: NoAtaque) => c.arma.tipo === 'Corpo a Corpo'
const deFogo = (c: NoAtaque) => c.arma.tipo === 'Arma de Fogo'
/** No homebrew, só armas táticas; sem saber a proficiência, vale. */
const tatica = (c: NoAtaque) => !ehHomebrew(c.h) || !c.arma.proficiencia || c.arma.proficiencia === 'Táticas'
const semArma = (nex: number) => (nex >= 70 ? '1d10' : nex >= 35 ? '1d8' : '1d6')
const resistencias = (n: number) => ({ fortitude: n, reflexos: n, vontade: n })
const doElemento = (efeito: NoRitual) => (_: Agente, h: Habilidade, r: Ritual) => (escolhaDe(h) && semAcento(r.element).trim() === semAcento(escolhaDe(h)).trim() ? efeito : null)
/** Nome ou chave da perícia escolhida. */
const periciaDe = (h: Habilidade) => {
  const nome = semAcento(escolhaDe(h)).trim()
  return nome ? (PERICIAS.find((p) => p.chave === nome || semAcento(p.nome) === nome)?.chave ?? '') : ''
}
const comPericia = (faz: (pericia: string, a: Agente) => Numeros) => (a: Agente, h: Habilidade) => (periciaDe(h) ? faz(periciaDe(h), a) : {})
const todas = (n: number) => Object.fromEntries(PERICIAS.map((p) => [p.chave, n]))

/** Treinado antes do poder (+2) ou por ele (+5 enquanto o treino não está anotado na ficha). */
function bonusDoTreino(a: Agente, h: Habilidade, pericia: string, ate = 5): number | null {
  const tem = a.skills[pericia].training
  if (h.trained ?? tem < ate) return Math.max(0, ate - tem)
  return null
}
/** "Você recebe treinamento em X ou, se já for treinado, +2": quase todo poder geral do Sobrevivendo ao Horror. */
const treina = (pericia: string, mais?: (a: Agente, h: Habilidade) => Numeros, resumo = '', senao = 2): Automatica => ({
  resumo: `Treina ${nomePericia(pericia)} ou, se você já era treinado, dá +${senao}${resumo && `; ${resumo}`}`,
  treina: pericia,
  numeros: (a, h) => {
    const { pericias = {}, ...outros } = mais?.(a, h) ?? {}
    return { ...outros, pericias: { ...pericias, [pericia]: (pericias[pericia] ?? 0) + (bonusDoTreino(a, h, pericia) ?? senao) } }
  },
})
/** O mesmo, entre duas perícias à escolha. */
const treinaUma = (...entre: string[]): Automatica => ({
  resumo: `Treina ${entre.map(nomePericia).join(' ou ')} ou, se você já era treinado, dá +2`,
  escolha: 'pericia',
  entre,
  treina: '',
  numeros: (a, h) => comPericia((p) => ({ pericias: { [p]: bonusDoTreino(a, h, p) ?? 2 } }))(a, h),
})
/** Afinidade: o poder paranormal escolhido de novo. */
const comAfinidade = (a: Agente, titulo: string) => vezes(a, titulo) > 1
const FISICAS = PERICIAS.filter((p) => ['FOR', 'AGI', 'VIG'].includes(p.atributo)).map((p) => p.chave)

const daFavorita = (quanto: number) => (agente: Agente, item: Item) => (item.weapon && ehFavorita(agente, item.name) ? quanto : 0)

export const AUTOMATICAS: Record<string, Automatica> = {
  // Combatente
  'tecnica letal': { resumo: '+2 na margem de ameaça corpo a corpo', ataque: (c) => (corpoACorpo(c) ? { margem: 2 } : null) },
  'golpe pesado': { resumo: 'Mais um dado de dano nas armas corpo a corpo', ataque: (c) => (corpoACorpo(c) && !c.arma.semArma ? { dadosDaArma: 1 } : null) },
  'tiro certeiro': { resumo: 'Soma Agilidade no dano das armas de disparo', ataque: ({ agente, arma }) => (arma.tipo === 'Disparo' ? { dano: agente.attributes.AGI } : null) },
  'artista marcial': { resumo: 'Golpes sem arma causam 1d6 (1d8 no NEX 35%, 1d10 no NEX 70%)', ataque: ({ agente, arma }) => (arma.semArma ? { dadoMinimo: semArma(agente.nex) } : null) },
  'reflexos defensivos': { resumo: '+2 na Defesa, em Fortitude, Reflexos e Vontade', numeros: () => ({ defesa: 2, pericias: resistencias(2) }) },
  'tanque de guerra': { resumo: '+2 na Defesa com proteção pesada', numeros: (a) => (a.inventory.items.some((i) => i.equipped && i.kind === 'protecao' && /pesad/i.test(i.name)) ? { defesa: 2 } : {}) },
  'a favorita': { resumo: 'A arma favorita conta uma categoria abaixo', favorita: true, categoria: daFavorita(1) },
  'tecnica secreta': { resumo: 'A arma favorita conta duas categorias abaixo', favorita: true, categoria: daFavorita(1) },
  'maquina de matar': {
    resumo: 'Arma favorita: +2 na margem de ameaça, mais um dado de dano e três categorias abaixo',
    favorita: true,
    ataque: (c) => (c.favorita ? { margem: 2, dadosDaArma: 1 } : null),
    // No Aniquilador, soma com as duas anteriores; no Maestro de Arma, dá as três de uma vez.
    categoria: (a, i) => daFavorita(3 - +!!achar(a, 'a favorita') - +!!achar(a, 'tecnica secreta'))(a, i),
  },
  'iniciativa aprimorada': { resumo: '+5 em Iniciativa', numeros: () => ({ pericias: { iniciativa: 5 } }) },
  'casca grossa': { resumo: 'Soma Vigor no bloqueio', numeros: (a) => ({ bloqueio: a.attributes.VIG }) },
  inquebravel: { resumo: '+5 na Defesa enquanto estiver machucado', numeros: (_, __, { machucado }) => (machucado ? { defesa: 5 } : {}) },
  'sentido tatico': { resumo: 'Intelecto na Defesa e nas resistências', cena: true, numeros: ({ attributes: { INT } }) => ({ defesa: INT, pericias: resistencias(INT) }) },
  // Especialista
  'discurso motivador': { resumo: 'Dados a mais nos testes de perícia', cena: true, numeros: (_, __, { forca }) => ({ dados: forca }) },
  resgate: { resumo: '+5 na Defesa', cena: true, numeros: () => ({ defesa: 5 }) },
  'balistica avancada': { resumo: '+2 no dano com armas de fogo', ataque: (c) => (deFogo(c) && tatica(c) ? { dano: 2 } : null) },
  'ninja urbano': { resumo: '+2 no dano com armas corpo a corpo e de disparo', ataque: (c) => ((corpoACorpo(c) || c.arma.tipo === 'Disparo') && !c.arma.semArma && tatica(c) ? { dano: 2 } : null) },
  'mira de elite': { resumo: 'Soma Intelecto no dano com armas de balas longas', ataque: (c) => (deFogo(c) && /balas longas/i.test(c.arma.municao) ? { dano: c.agente.attributes.INT } : null) },
  'atirar para matar': { resumo: 'Crítico com arma de fogo causa o dano máximo', ataque: (c) => (deFogo(c) ? { maximoNoCritico: true } : null) },
  gatuno: { resumo: '+5 em Atletismo e Crime', numeros: () => ({ pericias: { atletismo: 5, crime: 5 } }) },
  'inventario otimizado': { resumo: 'Soma Intelecto à Força para carregar', numeros: (a) => ({ carga: a.attributes.INT }) },
  remendao: { resumo: 'Equipamento geral conta uma categoria abaixo', categoria: (_, i) => +(i.kind === 'geral') },
  // Ocultista
  'rituais eficientes': { resumo: '+5 na DT dos rituais', numeros: () => ({ dtRituais: 5 }) },
  'especialista em elemento': { resumo: '+2 na DT dos rituais do elemento escolhido', escolha: 'elemento', ritual: doElemento({ dt: 2 }) },
  'mestre em elemento': { resumo: 'Rituais do elemento escolhido custam 1 PE a menos', escolha: 'elemento', ritual: doElemento({ custo: -1 }) },
  'ritual predileto': { resumo: 'O ritual escolhido custa 1 PE a menos', escolha: 'ritual', ritual: (_, h, r) => (escolhaDe(h) && semAcento(r.name).trim() === semAcento(escolhaDe(h)).trim() ? { custo: -1 } : null) },
  'ritual potente': { resumo: 'Soma Intelecto no dano e na cura dos rituais', ritual: (a) => ({ dano: a.attributes.INT }) },
  'tatuagem ritualistica': { resumo: 'Rituais de alcance pessoal em você custam 1 PE a menos', ritual: (_, __, r) => (/pessoal/i.test(r.range) && (!r.target.trim() || /voc[eê]/i.test(r.target)) ? { custo: -1 } : null) },
  'presenca poderosa': { resumo: 'Soma Presença ao limite de PE por turno, só para rituais', ritual: (a) => ({ limite: a.attributes.PRE }) },
  'lamina maldita': { resumo: 'Amaldiçoar Arma custa 1 PE a menos, se você já conhecia o ritual', ritual: (_, h, r) => (/^amaldicoar arma\b/.test(semAcento(r.name).trim()) && !h.learned.includes('amaldicoar-arma') ? { custo: -1 } : null) },
  'olhar sinistro': { resumo: 'Ocultismo usa Presença, se for maior que o Intelecto', numeros: () => ({ atributos: { ocultismo: 'PRE' } }) },
  'tracado conjuratorio': { resumo: '+2 em Ocultismo, nas resistências e na DT dos rituais, dentro do símbolo', cena: true, numeros: () => ({ dtRituais: 2, pericias: { ocultismo: 2, ...resistencias(2) } }) },
  inabalavel: { resumo: 'Resistência 10 a dano mental', numeros: () => ({ mental: 10 }) },
  // Origens
  'mao pesada': { resumo: '+2 no dano corpo a corpo', ataque: (c) => (corpoACorpo(c) ? { dano: 2 } : null) },
  'para bellum': { resumo: '+2 no dano com armas de fogo', ataque: (c) => (deFogo(c) ? { dano: 2 } : null) },
  dedicacao: {
    resumo: '+1 PE, mais 1 a cada NEX ímpar, e +1 no limite de PE por turno',
    // Na criação passo a passo, os PE já entram pela automação da própria habilidade.
    numeros: (a, h) => ({ limitePe: 1, pe: h.automation.some((x) => x.target === 'pe.max') ? 0 : Math.floor((nivel(a) + 1) / 2) }),
  },
  'eu ja sabia': { resumo: 'Resistência a dano mental igual ao Intelecto', numeros: (a) => ({ mental: a.attributes.INT }) },
  // Paranormais
  'golpe de sorte': { resumo: '+1 na margem de ameaça (e no multiplicador, com Afinidade)', ataque: ({ agente }) => ({ margem: 1, multiplicador: +(vezes(agente, 'golpe de sorte') > 1) }) },
  precognicao: { resumo: '+2 na Defesa, em Fortitude, Reflexos e Vontade', numeros: () => ({ defesa: 2, pericias: resistencias(2) }) },
  sensitivo: { resumo: '+5 em Diplomacia, Intimidação e Intuição', numeros: () => ({ pericias: { diplomacia: 5, intimidacao: 5, intuicao: 5 } }) },
  'encarar a morte': { resumo: 'Limite de PE por turno maior', cena: true, numeros: (a) => ({ limitePe: vezes(a, 'encarar a morte') > 1 ? 3 : 1 }) },
  'campo protetor': { resumo: '+5 na Defesa', cena: true, numeros: (a) => ({ defesa: 5, ...(vezes(a, 'campo protetor') > 1 ? { pericias: { reflexos: 5 } } : {}) }) },
  'visao do oculto': { resumo: '+5 em Percepção', numeros: () => ({ pericias: { percepcao: 5 } }) },
  'potencial aprimorado': {
    resumo: '+1 PE por NEX (+2 com Afinidade)',
    numeros: (a, h) => (h.automation.some((x) => x.target === 'pe.max') ? {} : { pe: nivel(a) * Math.min(2, vezes(a, 'potencial aprimorado')) }),
  },
  // Homebrews 1.1
  'pugilista paranormal': { resumo: 'Golpes sem arma causam 1d6 (1d8 no NEX 35%, 1d10 no NEX 70%)', ataque: ({ agente, arma }) => (arma.semArma ? { dadoMinimo: semArma(agente.nex) } : null) },
  'soco paranormal': { resumo: 'Golpes sem arma usam Presença com Luta', ataque: ({ ataque, arma }) => (arma.semArma && ataque.skill === 'luta' ? { atributo: 'PRE' } : null) },
  'paranormalmente poderoso': { resumo: 'Soma o dobro da Força no dano corpo a corpo', ataque: (c) => (corpoACorpo(c) ? { dano: c.agente.attributes.FOR * (c.ataque.damageAttr === 'FOR' ? 1 : 2) } : null) },
  'acostumado com o paranormal': { resumo: 'Resistência a dano mental igual ao bônus de Fortitude', numeros: ({ skills }) => ({ mental: skills.fortitude.training + skills.fortitude.other }) },
  'vinculo paranormal': { resumo: 'Arma favorita: o dado de dano sobe um passo', favorita: true, ataque: (c) => (c.favorita ? { passos: 1 } : null) },
  'afinidade compartilhada': {
    resumo: 'Arma favorita: +1d6 do elemento da sua afinidade',
    favorita: true,
    ataque: ({ agente, favorita }) => (favorita && agente.affinity && agente.affinity !== 'nenhuma' ? { danoExtra: { dados: '1d6', tipo: elementoDaAfinidade(agente) } } : null),
  },
  standoff: { resumo: '+5 em Iniciativa', numeros: () => ({ pericias: { iniciativa: 5 } }) },
  arquearia: { resumo: 'Armas de disparo: mais um dado de dano, e soma Presença', ataque: ({ agente, arma }) => (arma.tipo === 'Disparo' ? { dadosDaArma: 1, dano: agente.attributes.PRE } : null) },
  'mente superior': { resumo: 'Soma também Intelecto na DT dos rituais', numeros: (a) => ({ dtRituais: a.attributes.INT }) },
  // ---------- Sobrevivendo ao Horror e Arquivos Secretos ----------
  acrobatico: treina('acrobacia'),
  'as do volante': treina('pilotagem'),
  atletico: treina('atletismo', undefined, 'some os 3 m de deslocamento à mão'),
  'dedos ageis': treina('crime'),
  'detector de mentiras': treina('intuicao'),
  'especialista em emergencias': treina('medicina'),
  informado: treina('atualidades'),
  interrogador: treina('intimidacao'),
  'mentiroso nato': treina('enganacao'),
  observador: treina('investigacao', (a) => ({ pericias: { intuicao: a.attributes.INT } }), 'soma Intelecto em Intuição'),
  'pai de pet': treina('adestramento'),
  'palavras de devocao': treina('religiao'),
  'pensamento tatico': treina('tatica'),
  persuasivo: treina('diplomacia'),
  'pesquisador cientifico': treina('ciencias'),
  proativo: treina('iniciativa'),
  'rato de computador': treina('tecnologia'),
  'resposta rapida': treina('reflexos'),
  'sentidos agucados': treina('percepcao'),
  sobrevivencialista: treina('sobrevivencia'),
  sorrateiro: treina('furtividade'),
  talentoso: treina('artes'),
  'teimosia obstinada': treina('vontade'),
  tenacidade: treina('fortitude'),
  'personalidade esoterica': treina('ocultismo', () => ({ pe: 3 }), '+3 PE'),
  mascate: treina('profissao', () => ({ espacos: 5 }), '+5 espaços'),
  'instintos urbanos': treina('crime'),
  'curiosidade oculta': treina('ocultismo'),
  'rastrear o paranormal': treina('sobrevivencia'),
  'revelacao do mal': treina('religiao'),
  'close quarters battle': {
    ...treina('tatica', undefined, 'soma o bônus de Tática no dano com armas de fogo'),
    ataque: (c) => (deFogo(c) ? { dano: c.agente.skills.tatica.training + c.agente.skills.tatica.other + (bonusDoTreino(c.agente, c.h, 'tatica') ?? 2) } : null),
  },
  carteirada: treinaUma('diplomacia', 'enganacao'),
  'companheiro drone': treinaUma('pilotagem', 'tecnologia'),
  'apaixonado por veiculos': treina('pilotagem'),
  'direcao defensiva': treina('pilotagem'),
  'laboratorio de campo': treina('profissao', undefined, '', 5),
  'meus bebes': treina('profissao', undefined, '', 5),
  'poder da fe': {
    resumo: 'Veterano em Religião ou, se você já era, +1 dado',
    treina: 'religiao',
    numeros: (a, h) => {
      const bonus = bonusDoTreino(a, h, 'religiao', 10)
      return bonus === null ? { dadosDe: { religiao: 1 } } : { pericias: { religiao: bonus } }
    },
  },
  'foco em pericia': { resumo: '+1 dado na perícia escolhida', escolha: 'pericia', entre: PERICIAS.map((p) => p.chave).filter((p) => p !== 'luta' && p !== 'pontaria'), numeros: comPericia((p) => ({ dadosDe: { [p]: 1 } })) },
  'companheiro animal': { resumo: '+2 na perícia escolhida, com o animal por perto', escolha: 'pericia', numeros: comPericia((p) => ({ pericias: { [p]: 2 } })) },
  mutacao: { resumo: 'Resistência a dano 2, +2 na perícia escolhida e −1 dado em Diplomacia', escolha: 'pericia', entre: FISICAS, numeros: (a, h) => ({ ...comPericia((p) => ({ pericias: { [p]: 2 } }))(a, h), dadosDe: { diplomacia: -1 }, resiste: { Dano: 2 } }) },
  'a forca do saber': {
    resumo: 'Soma Intelecto no total de PE, e a perícia escolhida usa Intelecto. O +1 em Intelecto é à mão',
    escolha: 'pericia',
    numeros: (a, h) => ({ pe: a.attributes.INT, ...comPericia((p) => ({ atributos: { [p]: 'INT' } }))(a, h) }),
  },
  'vitalidade reforcada': { resumo: '+1 PV por NEX e +2 em Fortitude', numeros: (a) => ({ pv: nivel(a), pericias: { fortitude: 2 } }) },
  'vontade inabalavel': { resumo: '+1 PE a cada 10% de NEX e +2 em Vontade', numeros: (a) => ({ pe: Math.floor(a.nex / 10), pericias: { vontade: 2 } }) },
  'combatente esforcado': { resumo: '+1 PE por NEX', numeros: (a) => ({ pe: nivel(a) }) },
  'folego de nadador': { resumo: '+5 PV', numeros: () => ({ pv: 5 }) },
  mochileiro: { resumo: '+5 espaços', numeros: () => ({ espacos: 5 }) },
  'inventario organizado': { resumo: 'Soma Intelecto nos espaços, e itens de meio espaço ocupam um quarto', numeros: (a) => ({ espacos: a.attributes.INT, leves: true }) },
  'racionalidade inflexivel': {
    resumo: 'Intelecto no lugar de Presença em Vontade e no total de PE, se for maior',
    numeros: (a) => ({ atributos: { vontade: 'INT' }, pe: Math.max(0, a.attributes.INT - a.attributes.PRE) * nivel(a) }),
  },
  valentao: { resumo: 'Intimidação usa Força, se for maior que a Presença', numeros: () => ({ atributos: { intimidacao: 'FOR' } }) },
  'o sorriso': { resumo: '+2 em Diplomacia e Enganação', numeros: () => ({ pericias: { diplomacia: 2, enganacao: 2 } }) },
  patrulha: { resumo: '+2 na Defesa', numeros: () => ({ defesa: 2 }) },
  'muito sorrateiro': { resumo: '+3 em Furtividade', numeros: () => ({ pericias: { furtividade: 3 } }) },
  'adaptacao climatica': { resumo: '+2 em Fortitude', numeros: () => ({ pericias: { fortitude: 2 } }) },
  'especialista em protecao leve': {
    resumo: '+2 na Defesa e em Reflexos com proteção leve',
    numeros: (a) => (a.inventory.items.some((i) => i.equipped && i.kind === 'protecao' && /lev/i.test(i.name)) ? { defesa: 2, pericias: { reflexos: 2 } } : {}),
  },
  conexoes: { resumo: '+2 em Diplomacia', numeros: () => ({ pericias: { diplomacia: 2 } }) },
  'luta ou fuga': { resumo: '+2 em Vontade', numeros: () => ({ pericias: { vontade: 2 } }) },
  'espreitar da besta': { resumo: '+5 em Furtividade (+10 com Afinidade)', numeros: (a) => ({ pericias: { furtividade: comAfinidade(a, 'espreitar da besta') ? 10 : 5 } }) },
  'sofrimento de sangue': {
    resumo: 'Resistência a dano mental 2, mais 1 a cada dois rituais ou poderes de Sangue',
    numeros: (a) => ({ mental: 2 + Math.floor((a.rituals.list.filter((r) => ehSangue(r.element)).length + a.abilities.filter((x) => /paranorm|^sangue$/i.test(x.element) && ehSangue(x.element)).length) / 2) }),
  },
  'ritual intenso': { resumo: 'Soma Presença no dano e na cura dos rituais', ritual: (a) => ({ dano: a.attributes.PRE }) },
  'ferramenta favorita': { resumo: 'O item escolhido conta uma categoria abaixo', escolha: 'item', categoria: (_, i, h) => +mesmoNome(escolhaDe(h), i.name) },
  'foco gravitacional': { resumo: 'O item escolhido não ocupa espaço', escolha: 'item', espacosDoItem: (i, h) => (mesmoNome(escolhaDe(h), i.name) ? i.spaces : 0) },
  'forcas para enfrentar': { resumo: 'Imune a medo', cena: true },
  'instintos sanguinarios': { resumo: 'Com Afinidade: não é flanqueado nem fica desprevenido, e tem +5 nas resistências contra armadilhas' },
  'mochila de utilidades': { resumo: 'O item escolhido conta uma categoria abaixo e ocupa 1 espaço a menos', escolha: 'item', categoria: (_, i, h) => +mesmoNome(escolhaDe(h), i.name), espacosDoItem: (i, h) => +mesmoNome(escolhaDe(h), i.name) },
  'ferramenta de trabalho': { resumo: '+1 no ataque, no dano e na margem com a arma escolhida', escolha: 'arma', ataque: (c) => (mesmoNome(escolhaDe(c.h), c.ataque.name) ? { teste: 1, dano: 1, margem: 1 } : null) },
  'resistir a': { resumo: 'Resistência 10 ao elemento escolhido (20 com Afinidade)', escolha: 'elemento', numeros: (a, h) => (escolhaDe(h) ? { resiste: { [escolhaDe(h)]: a.abilities.filter((x) => nomeDaHabilidade(x) === 'resistir a' && mesmoNome(escolhaDe(x), escolhaDe(h))).length > 1 ? 20 : 10 } } : {}) },
  'o que restou': { resumo: 'Resistência 10 ao elemento escolhido', escolha: 'elemento', numeros: (_, h) => (escolhaDe(h) ? { resiste: { [escolhaDe(h)]: 10 } } : {}) },
  durao: { resumo: '+4 de Vida, e mais 2 a partir do 3º estágio', numeros: (a) => ({ pv: a.info.stage >= 3 ? 6 : 4 }) },
  ...automaticasDoMonstro(treina),
  // Só enquanto machucado
  'sangue fervente': {
    resumo: '+1 em Agilidade ou Força enquanto estiver machucado (+2 com Afinidade)',
    escolha: 'atributo',
    entre: ['AGI', 'FOR'],
    numeros: (a, h, { machucado }) => {
      const qual = ATRIBUTOS.find((x) => mesmoNome(NOMES_ATRIBUTOS[x], escolhaDe(h)))
      return machucado && qual ? { atributosMais: { [qual]: comAfinidade(a, 'sangue fervente') ? 2 : 1 } } : {}
    },
  },
  'sangue prazeroso': { resumo: 'Resistência a dano 5 enquanto estiver machucado', numeros: (_, __, { machucado }) => (machucado ? { resiste: { Dano: 5 } } : {}) },
  // Só depois de usadas
  'placas sanguinolentas': { resumo: 'O círculo do ritual de Sangue na Defesa', cena: true, numeros: (a, _, { forca }) => ({ defesa: forca + (comAfinidade(a, 'placas sanguinolentas') ? 2 : 0) }) },
  'cicatrizes expostas': { resumo: '+1d8 de dano; −1 dado em Vontade e Furtividade', cena: true, ataque: () => ({ danoExtra: { dados: '1d8' } }), numeros: () => ({ dadosDe: { vontade: -1, furtividade: -1 } }) },
  'sangue corrosivo': { resumo: 'Quem fere você de perto também sofre dano de Sangue', cena: true },
  'explorador da nevoa': { resumo: 'Rituais custam 1 PE a menos', cena: true, ritual: () => ({ custo: -1 }) },
  'acostumado ao extremo': { resumo: 'Já usado: cada novo uso custa 1 PE a mais', cena: true },
  'instinto de fuga': { resumo: '+2 em todas as perícias', cena: true, numeros: () => ({ pericias: todas(2) }) },
  'a culpa e das estrelas': { resumo: '+2 em todas as perícias', cena: true, numeros: () => ({ pericias: todas(2) }) },
  'estudar a presa': { resumo: 'Contra a sua presa: +1 dado em perícias, +1 na margem e no multiplicador, e resistência a dano 5', cena: true, ataque: () => ({ margem: 1, multiplicador: 1 }), numeros: () => ({ dadosDe: Object.fromEntries(PERICIAS.map((p) => [p.chave, 1])), resiste: { Dano: 5 } }) },
  'analise combativa': { resumo: '+2 nos testes contra a ameaça que você investigou', cena: true, numeros: () => ({ pericias: todas(2) }) },
  'deixe os sussurros guiarem': { resumo: '+2 em Investigação e Percepção; cada teste que falhar tira 1 de Sanidade', cena: true, numeros: () => ({ pericias: { investigacao: 2, percepcao: 2 } }) },
  'acido corrosivo': {
    resumo: '+2 no ataque e +5 no dano sem arma (+4 e +10 com Afinidade)',
    cena: true,
    ataque: ({ agente, arma }) => (arma.semArma ? (comAfinidade(agente, 'acido corrosivo') ? { teste: 4, dano: 10 } : { teste: 2, dano: 5 }) : null),
  },
  // Arquivos Secretos 3
  'vitalidade sofrida': { resumo: '+4 de Vida e +2 por nível depois do primeiro', numeros: (a) => ({ pv: 4 + 2 * (Math.min(20, Math.max(1, Math.floor(a.nex / 5) + +(a.nex >= 99))) - 1) }) },
  'ritmo contagiante': { resumo: '+5 na Defesa até o fim do combate, e mais 1 a cada acerto crítico seu', cena: true, numeros: (_a, _h, { forca }) => ({ defesa: 4 + forca }) },
  'paralinguistica ampliada': { resumo: 'Compreensão Paranormal custa 1 PE a menos, se você já conhecia o ritual', ritual: (_, h, r) => (/^compreensao paranormal/.test(semAcento(r.name).trim()) && !h.learned.includes('compreensao-paranormal') ? { custo: -1 } : null) },
  'poder da amizade': { resumo: '+2 em todas as perícias, perto do seu melhor amigo', cena: true, numeros: () => ({ pericias: todas(2) }) },
}

const mesmoNome = (a: string, b: string) => !!a.trim() && semAcento(a).trim() === semAcento(b).trim()
const ehSangue = (elemento: string) => /\bsangue\b/i.test(elemento)

const elementoDaAfinidade = (agente: Agente) => agente.affinity.charAt(0).toUpperCase() + agente.affinity.slice(1)

/** O elemento ou o ritual da habilidade: o escolhido na ficha ou o que está no nome, "Mestre em Elemento (Sangue)". */
export const escolhaDe = (h: Habilidade): string =>
  h.choice || (automaticaDe(h)?.escolha === 'elemento' ? (ELEMENTOS.find((e) => e !== 'Varia' && new RegExp(`\\b${semAcento(e)}\\b`).test(semAcento(h.title))) ?? '') : (h.title.match(/\((.+)\)/)?.[1] ?? '').trim())

/** O que dá para escolher, com o nome que aparece. */
export function opcoesDaEscolha(agente: Agente, h: Habilidade): string[] {
  const a = automaticaDe(h)
  const lista = {
    elemento: () => ELEMENTOS.filter((e) => e !== 'Varia'),
    ritual: () => agente.rituals.list.map((r) => r.name),
    pericia: () => PERICIAS.filter((p) => !a?.entre || a.entre.includes(p.chave)).map((p) => p.nome),
    arma: () => agente.attacks.map((x) => x.name),
    item: () => agente.inventory.items.filter((i) => i.kind !== 'arma' && !i.weapon).map((i) => i.name),
    atributo: () => (a?.entre ?? ATRIBUTOS).map((x) => NOMES_ATRIBUTOS[x as Atributo]),
  }
  return a?.escolha ? [...new Set([...lista[a.escolha](), escolhaDe(h)])].filter(Boolean) : []
}

/** A perícia que a habilidade treina, ou '' se ela não treina nenhuma ou ainda falta escolher. */
export function periciaTreinada(h: Habilidade): string {
  const { treina } = automaticaDe(h) ?? {}
  return treina === undefined ? '' : treina || periciaDe(h)
}

/** Guarda se foi o poder que treinou a perícia: subir o treino depois não vira +2. */
export function anotarTreinos(agente: Agente) {
  for (const h of agente.abilities) {
    const pericia = periciaTreinada(h)
    if (pericia && h.automatic && h.trained === null) h.trained = agente.skills[pericia].training < (nomeDaHabilidade(h) === 'poder da fe' ? 10 : 5)
  }
}

export const automaticaDe = (h: Habilidade): Automatica | undefined => AUTOMATICAS[nomeDaHabilidade(h)]

/** As automáticas da ficha, uma de cada (a segunda escolha de um poder paranormal só muda o efeito da primeira). */
export function automaticasDaFicha(agente: Agente): { h: Habilidade; resumo: string }[] {
  const vistas = new Set<string>()
  return agente.abilities.flatMap((h) => {
    const a = automaticaDe(h)
    // Com escolha, cada uma vale para um elemento ou ritual.
    const nome = nomeDaHabilidade(h) + (a?.escolha ? `:${semAcento(escolhaDe(h))}` : '')
    if (!a || a.cena || vistas.has(nome)) return []
    vistas.add(nome)
    return [{ h, resumo: a.resumo }]
  })
}

/** As habilidades de cena em uso, com quantas vezes cada uma conta. */
export function emUsoNaCena(agente: Agente): { nome: string; h: Habilidade; a: Automatica; forca: number }[] {
  return [...new Set(agente.scene.effects)].flatMap((nome) => {
    const h = achar(agente, nome)
    const a = AUTOMATICAS[nome]
    return h && a?.cena ? [{ nome, h, a, forca: agente.scene.effects.filter((x) => x === nome).length }] : []
  })
}

const ligadas = (agente: Agente) => [...automaticasDaFicha(agente).filter(({ h }) => h.automatic).map(({ h }) => ({ h, a: automaticaDe(h)!, forca: 1 })), ...emUsoNaCena(agente)]

/** Ainda sem resposta da pessoa: podem estar somadas à mão. */
export const automaticasPorDecidir = (agente: Agente) => automaticasDaFicha(agente).filter(({ h }) => h.automatic === null)

/** O que as habilidades ligadas mudam num ritual. */
export function efeitosNoRitual(agente: Agente, ritual: Ritual): Required<NoRitual> & { textos: string[] } {
  const r = { custo: 0, dt: 0, dano: 0, maisDados: 0, limite: 0, textos: [] as string[] }
  const todos = [...ligadas(agente).map(({ h, a }) => ({ nome: nomeBonito(h), e: a.ritual?.(agente, h, ritual) })), ...doItemNoRitual(agente, ritual)]
  for (const { nome, e } of todos) {
    if (!e) continue
    for (const chave of ['custo', 'dt', 'dano', 'maisDados', 'limite'] as const) r[chave] += e[chave] ?? 0
    const s = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
    const muda = [e.custo && `${s(e.custo)} PE`, e.dt && `${s(e.dt)} na DT`, e.dano && `${s(e.dano)} nos dados`, e.maisDados && `${s(e.maisDados)} dado`, e.limite && `${s(e.limite)} no limite por turno`].filter(Boolean).join(', ')
    if (muda) r.textos.push(`${nome} ${muda}`)
  }
  return r
}

/** Liga ou desliga todas as cópias da habilidade. */
export function ligarAutomatica(agente: Agente, h: Habilidade, ligar: boolean) {
  const nome = nomeDaHabilidade(h)
  for (const x of agente.abilities) if (nomeDaHabilidade(x) === nome) x.automatic = ligar
  anotarTreinos(agente)
}

/** Nas fichas de antes, a perícia já treinada pode ter sido treinada por este poder: aí não há o que somar. */
export const jaTreinada = (agente: Agente, h: Habilidade) => {
  const pericia = periciaTreinada(h)
  return !!pericia && h.trained === null && agente.skills[pericia].training > 0
}

export function efeitosNoAtaque(agente: Agente, ataque: Ataque): { nome: string; efeito: Efeito }[] {
  const lista = ligadas(agente).filter(({ a }) => a.ataque)
  const daCena = efeitosEmUso(agente).filter(({ efeito }) => efeito.ataque)
  const { rehearsal } = agente.restBonuses
  const doItem = doItemNoAtaque(agente)
  if (!lista.length && !daCena.length && !rehearsal && !doItem.length) return []
  const arma = armaDoAtaque(agente, ataque)
  const favorita = ehFavorita(agente, ataque.name)
  return [
    ...lista.flatMap(({ h, a }) => {
      const efeito = a.ataque!({ agente, h, ataque, arma, favorita })
      return efeito ? [{ nome: nomeBonito(h), efeito }] : []
    }),
    ...daCena.flatMap(({ efeito: x, forca }) => {
      const efeito = x.ataque!(arma.tipo === 'Corpo a Corpo', forca, agente, { ataque, arma })
      return efeito ? [{ nome: x.nome, efeito }] : []
    }),
    ...(rehearsal ? [{ nome: 'Ensaio', efeito: { margem: rehearsal } }] : []),
    ...doItem,
  ]
}

/** O nome como está na ficha, sem o "NEX 40% - " da frente. */
export const nomeBonito = (h: Habilidade) => h.title.replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/i, '').trim()

export interface SomaDosNumeros extends Required<Omit<Numeros, 'pericias' | 'atributosMais'>> {
  atributosMais: Record<Atributo, number>
  pericias: Record<string, number>
  /** De onde vem o bônus de cada perícia: "Gatuno +5". */
  origens: Record<string, string[]>
}

export function numerosAutomaticos(agente: Agente, machucado = false): SomaDosNumeros {
  const r: SomaDosNumeros = { pericias: {}, origens: {}, defesa: 0, bloqueio: 0, carga: 0, pe: 0, limitePe: 0, dtRituais: 0, mental: 0, dados: 0, dadosDe: {}, atributos: {}, atributosMais: { AGI: 0, FOR: 0, INT: 0, PRE: 0, VIG: 0 }, pv: 0, espacos: 0, leves: false, resiste: {}, metade: [] }
  const fontes = [
    ...ligadas(agente).map(({ h, a, forca }) => {
      const numeros = { ...a.numeros?.(agente, h, { forca, machucado }) }
      // Já somados pela automação da própria habilidade (criação passo a passo, fichas do C.R.I.S.).
      if (h.automation.some((x) => x.target === 'pv.max')) delete numeros.pv
      if (h.automation.some((x) => x.target === 'pe.max')) delete numeros.pe
      if (h.automation.some((x) => x.target === 'defesa')) delete numeros.defesa
      return { nome: nomeBonito(h), numeros }
    }),
    ...efeitosDosItens(agente),
    ...numerosDoDescanso(agente),
    ...numerosDosPerigos(agente),
    ...efeitosEmUso(agente).map(({ efeito, forca }) => ({ nome: efeito.nome, numeros: efeito.numeros?.(forca, agente) ?? {} })),
  ]
  for (const { nome, numeros } of fontes) {
    const { pericias = {}, mental = 0, atributos, dadosDe = {}, atributosMais = {}, leves = false, resiste = {}, metade = [], ...n } = numeros
    for (const [chave, valor] of Object.entries(pericias)) {
      if (!valor) continue
      r.pericias[chave] = (r.pericias[chave] ?? 0) + valor
      ;(r.origens[chave] ??= []).push(`${nome} ${valor > 0 ? '+' : '−'}${Math.abs(valor)}`)
    }
    for (const [chave, valor] of Object.entries(dadosDe)) {
      r.dadosDe[chave] = (r.dadosDe[chave] ?? 0) + valor
      ;(r.origens[chave] ??= []).push(`${nome} ${valor > 0 ? '+' : '−'}${Math.abs(valor)} dado`)
    }
    for (const [chave, valor] of Object.entries(atributosMais)) r.atributosMais[chave as Atributo] += valor
    r.leves ||= leves
    r.metade.push(...metade.filter((t) => !r.metade.includes(t)))
    for (const [tipo, valor] of Object.entries(resiste)) r.resiste[tipo] = Math.max(r.resiste[tipo] ?? 0, valor)
    for (const [chave, valor] of Object.entries(n)) r[chave as 'defesa'] += valor
    Object.assign(r.atributos, atributos)
    // Resistências ao mesmo tipo de dano não somam: vale a maior.
    r.mental = Math.max(r.mental, mental)
  }
  return r
}

/** A categoria que conta no limite de itens. */
export function categoriaDoItem(agente: Agente, item: Item): number {
  if (!item.category) return 0
  return Math.max(0, item.category - ligadas(agente).reduce((t, { a, h }) => t + (a.categoria?.(agente, item, h) ?? 0), 0))
}

/** Espaços de uma unidade do item, com o que as habilidades tiram. */
export const espacosDoItem = (agente: Agente, item: Item): number => Math.max(0, item.spaces - ligadas(agente).reduce((t, { a, h }) => t + (a.espacosDoItem?.(item, h) ?? 0), 0))

/** Pede arma favorita: Aniquilador e Maestro de Arma. */
export const pedeFavorita = (agente: Agente) => agente.abilities.some((h) => automaticaDe(h)?.favorita || nomeDaHabilidade(h) === 'modificador paranormal')

/** "+2 na margem, +1 dado" para o detalhe do ataque. */
export function descreverEfeito(e: Efeito): string {
  const s = (n: number) => (n > 0 ? `+${n}` : `${n}`)
  return [
    e.teste && `${s(e.teste)} no teste`,
    e.dados && `${s(e.dados)}d20 no teste`,
    e.dano && `${s(e.dano)} no dano`,
    e.dadosDaArma && `${s(e.dadosDaArma)} dado de dano`,
    e.passos && 'dado de dano maior',
    e.dadoMinimo && `dano ${e.dadoMinimo}`,
    e.danoExtra && `+${e.danoExtra.dados}${e.danoExtra.tipo ? ` de ${e.danoExtra.tipo}` : ' de dano'}`,
    e.margem && `${s(e.margem)} na margem`,
    e.multiplicador && `${s(e.multiplicador)} no multiplicador`,
    e.maximoNoCritico && 'dano máximo no crítico',
    e.atributo && `usa ${e.atributo}`,
    e.pericia && `usa ${nomePericia(e.pericia)}`,
  ]
    .filter(Boolean)
    .join(', ')
}
