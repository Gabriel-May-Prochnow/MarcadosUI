// Habilidades que valem sempre, sem gastar nada: Técnica Letal, Mira de Elite, Gatuno... (puro, testado).
// Só entram nas contas se a habilidade está ligada na ficha (`automatic`): nas que vieram de antes, o
// bônus pode já ter sido somado à mão. As que mudam PV e outros máximos por NEX ficam em `automation`.
// Livro de Regras, p. 16 a 35 e 114 a 116; Homebrews 1.1.

import { achar, armaDoAtaque, ehFavorita, ehHomebrew, nomeDaHabilidade, vezes, type ArmaDoAtaque, type Efeito } from './efeitoRolagem'
import { semAcento } from './agentes'
import type { Agente, Ataque, Habilidade, Item, Ritual } from './esquema'
import { ELEMENTOS, nomePericia, type Atributo } from './regras'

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
  /** Atributo que a perícia pode usar no lugar do dela, se for maior. */
  atributos?: Record<string, Atributo>
}

/** O que uma habilidade muda num ritual. */
export interface NoRitual {
  /** PE a mais ou a menos. */
  custo?: number
  /** Soma à DT de quem resiste. */
  dt?: number
  /** Soma aos dados de dano ou cura. */
  dano?: number
  /** Soma ao limite de PE por turno. */
  limite?: number
}

interface Automatica {
  /** O que faz, em poucas palavras, para a pessoa conferir antes de ligar. */
  resumo: string
  ataque?: (c: NoAtaque) => Efeito | null
  numeros?: (agente: Agente, h: Habilidade, extra: { forca: number; machucado: boolean }) => Numeros
  ritual?: (agente: Agente, h: Habilidade, ritual: Ritual) => NoRitual | null
  /** Só vale depois de usada, até o fim da cena (`agente.scene.effects`). */
  cena?: boolean
  /** Pede uma escolha, guardada em `choice`; dá para ter a habilidade mais de uma vez. */
  escolha?: 'elemento' | 'ritual'
  /** Quanto cai a categoria do item. */
  categoria?: (agente: Agente, item: Item) => number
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
  'lamina maldita': { resumo: 'Amaldiçoar Arma custa 1 PE a menos, se você já conhecia o ritual', ritual: (_, __, r) => (/^amaldicoar arma\b/.test(semAcento(r.name).trim()) ? { custo: -1 } : null) },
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
}

const elementoDaAfinidade = (agente: Agente) => agente.affinity.charAt(0).toUpperCase() + agente.affinity.slice(1)

/** O elemento ou o ritual da habilidade: o escolhido na ficha ou o que está no nome, "Mestre em Elemento (Sangue)". */
export const escolhaDe = (h: Habilidade): string =>
  h.choice || (automaticaDe(h)?.escolha === 'elemento' ? (ELEMENTOS.find((e) => e !== 'Varia' && new RegExp(`\\b${semAcento(e)}\\b`).test(semAcento(h.title))) ?? '') : (h.title.match(/\((.+)\)/)?.[1] ?? '').trim())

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
  const r = { custo: 0, dt: 0, dano: 0, limite: 0, textos: [] as string[] }
  for (const { h, a } of ligadas(agente)) {
    const e = a.ritual?.(agente, h, ritual)
    if (!e) continue
    for (const chave of ['custo', 'dt', 'dano', 'limite'] as const) r[chave] += e[chave] ?? 0
    const s = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)
    const muda = [e.custo && `${s(e.custo)} PE`, e.dt && `${s(e.dt)} na DT`, e.dano && `${s(e.dano)} nos dados`, e.limite && `${s(e.limite)} no limite por turno`].filter(Boolean).join(', ')
    if (muda) r.textos.push(`${nomeBonito(h)} ${muda}`)
  }
  return r
}

/** Liga ou desliga todas as cópias da habilidade. */
export function ligarAutomatica(agente: Agente, h: Habilidade, ligar: boolean) {
  const nome = nomeDaHabilidade(h)
  for (const x of agente.abilities) if (nomeDaHabilidade(x) === nome) x.automatic = ligar
}

export function efeitosNoAtaque(agente: Agente, ataque: Ataque): { nome: string; efeito: Efeito }[] {
  const lista = ligadas(agente).filter(({ a }) => a.ataque)
  if (!lista.length) return []
  const arma = armaDoAtaque(agente, ataque)
  const favorita = ehFavorita(agente, ataque.name)
  return lista.flatMap(({ h, a }) => {
    const efeito = a.ataque!({ agente, h, ataque, arma, favorita })
    return efeito ? [{ nome: nomeBonito(h), efeito }] : []
  })
}

/** O nome como está na ficha, sem o "NEX 40% - " da frente. */
export const nomeBonito = (h: Habilidade) => h.title.replace(/^\s*nex\s*\d+\s*%?\s*[-–—:.]?\s*/i, '').trim()

export interface SomaDosNumeros extends Required<Omit<Numeros, 'pericias'>> {
  pericias: Record<string, number>
  /** De onde vem o bônus de cada perícia: "Gatuno +5". */
  origens: Record<string, string[]>
}

export function numerosAutomaticos(agente: Agente, machucado = false): SomaDosNumeros {
  const r: SomaDosNumeros = { pericias: {}, origens: {}, defesa: 0, bloqueio: 0, carga: 0, pe: 0, limitePe: 0, dtRituais: 0, mental: 0, dados: 0, atributos: {} }
  for (const { h, a, forca } of ligadas(agente)) {
    const { pericias = {}, mental = 0, atributos, ...n } = a.numeros?.(agente, h, { forca, machucado }) ?? {}
    for (const [chave, valor] of Object.entries(pericias)) {
      r.pericias[chave] = (r.pericias[chave] ?? 0) + valor
      ;(r.origens[chave] ??= []).push(`${nomeBonito(h)} +${valor}`)
    }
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
  return Math.max(0, item.category - ligadas(agente).reduce((t, { a }) => t + (a.categoria?.(agente, item) ?? 0), 0))
}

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
