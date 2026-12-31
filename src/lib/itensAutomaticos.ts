// O que os itens em uso somam sozinhos: acessórios, maldições, trajes e proteções (puro, testado).
// Só vale para itens que vieram do catálogo (`catalogId`) e estão em uso (`equipped`): nas fichas de fora,
// o bônus pode já ter sido somado à mão. A Defesa das proteções continua no campo da ficha.
// Livro de Regras, p. 62 a 64 e 146 a 151; Sobrevivendo ao Horror, p. 39 a 45; Arquivos Secretos 2, 5 e 9.

import { modificacaoPorId } from './catalogo'
import type { Agente, Item, Ritual } from './esquema'
import type { Efeito } from './efeitoRolagem'
import type { NoRitual, Numeros } from './habilidadesAutomaticas'
import { calcular } from './calculos'
import { semAcento } from './texto'
import { PERICIAS, nomePericia } from './regras'

const FISICOS = ['Balístico', 'Corte', 'Impacto', 'Perfuração']
const PARANORMAIS = ['Sangue', 'Morte', 'Conhecimento', 'Energia']
const resiste = (tipos: string[], valor: number): Numeros => ({ resiste: Object.fromEntries(tipos.map((t) => [t, valor])) })

interface Passivo {
  resumo: string
  numeros: Numeros
}
const pericias = (p: Record<string, number>, resumo?: string, mais: Numeros = {}): Passivo => ({
  resumo: resumo ?? Object.entries(p).map(([k, v]) => `+${v} em ${nomePericia(k)}`).join(', '),
  numeros: { pericias: p, ...mais },
})

const PASSIVOS: Record<string, Passivo> = {
  'amuleto-sagrado': pericias({ religiao: 2, vontade: 2 }),
  'documentos-falsos': pericias({ diplomacia: 2, enganacao: 2, intimidacao: 2 }, '+2 em Diplomacia, Enganação e Intimidação, no papel da identidade'),
  'medidor-de-condicao-vertebral': pericias({ fortitude: 2 }),
  'bracadeira-reforcada': { resumo: '+2 no bloqueio', numeros: { bloqueio: 2 } },
  'mochila-militar': { resumo: '+2 espaços', numeros: { espacos: 2 } },
  'traje-hazmat': { resumo: 'Resistência a dano químico 10', numeros: resiste(['Químico'], 10) },
  'traje-de-mergulho': { resumo: 'Resistência a dano químico 5', numeros: resiste(['Químico'], 5) },
  'traje-espacial': { resumo: 'Resistência a dano químico 20', numeros: resiste(['Químico'], 20) },
  'protecao-pesada': { resumo: 'Resistência 2 a dano balístico, de corte, de impacto e de perfuração', numeros: resiste(FISICOS, 2) },
  'casaco-de-lodo': { resumo: 'Resistência 5 a corte, impacto, Morte e perfuração', numeros: resiste(['Corte', 'Impacto', 'Morte', 'Perfuração'], 5) },
  'jaqueta-de-verissimo': { resumo: 'Resistência a dano paranormal 15', numeros: resiste(PARANORMAIS, 15) },
  'mascara-das-pessoas-nas-sombras': { resumo: 'Resistência a Conhecimento 10', numeros: resiste(['Conhecimento'], 10) },
  'as02-bussola': pericias({ sobrevivencia: 5 }, '+5 em Sobrevivência para se guiar'),
  'as02-caixa-de-ferramentas': pericias({ profissao: 5 }, '+5 em Profissão, quando as ferramentas ajudam'),
  'as02-kit-de-escalada': pericias({ atletismo: 5 }, '+5 em Atletismo para escalar'),
  'as05-camera-filmadora': pericias({ investigacao: 2, percepcao: 2 }),
  'as05-faixas-da-videncia': pericias({ intimidacao: 2 }, '+2 em Intimidação; a Defesa muda com a distância do ataque'),
  'as05-joias-da-mente': pericias({ diplomacia: 2 }, '+2 em Diplomacia e resistência mental 10', { mental: 10 }),
  'as05-tenis-lepidos': pericias({ atletismo: 12 }, '+12 em Atletismo; some os 3 m de deslocamento à mão'),
  'as09-escudo-balistico-led': { resumo: 'Resistência a dano balístico 10', numeros: resiste(['Balístico'], 10) },
  'as01-agrupador-ritualistico': { resumo: 'Segura até quatro componentes ou catalisadores com uma mão só', numeros: {} },
  'as01-amuleto-sinalizador': { resumo: 'Dá sinal quando uma criatura do elemento dele chega a alcance longo', numeros: {} },
  'as02-elmo-do-colosso': { resumo: 'Resistência a dano 10', numeros: resiste(['Dano'], 10) },
  'as02-a-antena': { resumo: '+3 na DT dos rituais', numeros: { dtRituais: 3 } },
  'as03-camiseta-psikolera': { resumo: '+2d8 de Sangue nos ataques enquanto estiver machucado', numeros: {} },
  'as03-armadura-de-guevara': { resumo: 'Resistência a Sangue 10 e a balístico, impacto e perfuração 5; vulnerável a Morte', numeros: resiste(['Balístico', 'Impacto', 'Perfuração'], 5) },
}
PASSIVOS['as03-armadura-de-guevara'].numeros.resiste!.Sangue = 10
/** Defesa a mais da Armadura de Guevara: 1 por semana com ela, até 10. */
export const SEMANAS_DA_ARMADURA = 10
const emUso = (agente: Agente, id: string) => agente.inventory.items.find((i) => i.equipped && i.catalogId === id)
const ehDeSangue = (r: Ritual) => semAcento(r.element).trim() === 'sangue'

/** O que os itens em uso somam nos ataques. */
export function doItemNoAtaque(agente: Agente): { nome: string; efeito: Efeito }[] {
  const camiseta = emUso(agente, 'as03-camiseta-psikolera')
  if (!camiseta || agente.resources.pv.current > calcular(agente).pv.max / 2) return []
  return [{ nome: camiseta.name || 'Camiseta', efeito: { danoExtra: { dados: '2d8', tipo: 'Sangue' } } }]
}

/** E o que somam nos rituais: o Cajado só serve a ocultista que conhece um ritual de Sangue. */
export function doItemNoRitual(agente: Agente, ritual: Ritual): { nome: string; e: NoRitual }[] {
  const cajado = ehDeSangue(ritual) && emUso(agente, 'as07-cajado-da-cruz-de-sangue')
  if (!cajado || !semAcento(agente.info.class).includes('ocultista') || !agente.rituals.list.some(ehDeSangue)) return []
  return [{ nome: cajado.name || 'Cajado', e: { custo: -1, dt: 1, maisDados: 1 } }]
}

const temMod = (item: Item, id: string) => item.mods.some((m) => m.catalogId === id)

/** Quantas perícias o item deixa escolher. */
export function periciasPorEscolher(item: Item): number {
  if (item.kind !== 'geral') return 0
  return +(item.catalogId === 'utensilio' || item.catalogId === 'vestimenta') + +temMod(item, 'acessorio-funcao-adicional')
}

/** O bônus de cada perícia escolhida: +2, e +5 na primeira do item aprimorado. */
export const bonusDaEscolha = (item: Item, i: number) => (i === 0 && temMod(item, 'acessorio-aprimorado') && !PASSIVOS[item.catalogId]?.numeros.pericias ? 5 : 2)

const ELEMENTO_DA_PROTECAO: Record<string, string> = {
  'protecao-profetica': 'Conhecimento',
  'protecao-voltaica': 'Energia',
  'protecao-repulsiva': 'Morte',
  'protecao-regenerativa': 'Sangue',
}

const juntar = (a: Record<string, number> = {}, b: Record<string, number> = {}, como: (x: number, y: number) => number) => {
  const r = { ...a }
  for (const [k, v] of Object.entries(b)) r[k] = k in r ? como(r[k], v) : v
  return r
}

/** O que o item soma quando está em uso; null = nada que a ficha conte. */
export function numerosDoItem(item: Item): Numeros | null {
  const n: Numeros = { ...PASSIVOS[item.catalogId]?.numeros }
  const doItem = n.pericias
  if (item.catalogId === 'as03-armadura-de-guevara' && item.charge) n.defesa = Math.min(SEMANAS_DA_ARMADURA, item.charge)
  // Aprimorado: um dos bônus de +2 vira +5. Vai para a primeira perícia do item.
  if (doItem && temMod(item, 'acessorio-aprimorado')) {
    const [primeira] = Object.keys(doItem)
    n.pericias = { ...doItem, [primeira]: Math.max(5, doItem[primeira]) }
  }
  item.skillBonus.slice(0, periciasPorEscolher(item)).forEach((p, i) => {
    if (p) n.pericias = juntar(n.pericias, { [p]: bonusDaEscolha(item, i) }, Math.max)
  })
  for (const m of item.mods) {
    const e = modificacaoPorId(m.catalogId)?.efeitos
    if (!e || m.catalogId.startsWith('arma-')) continue
    if (e.atributo) n.atributosMais = juntar(n.atributosMais, { [e.atributo[0]]: e.atributo[1] }, (a, b) => a + b)
    if (e.pv) n.pv = (n.pv ?? 0) + e.pv
    if (e.pe) n.pe = (n.pe ?? 0) + e.pe
    if (e.dt) n.dtRituais = (n.dtRituais ?? 0) + e.dt
    if (m.catalogId === 'acessorio-defesa') n.defesa = (n.defesa ?? 0) + 5
    if (m.catalogId === 'acessorio-escudo-mental') n.mental = Math.max(n.mental ?? 0, 10)
    if (m.catalogId === 'protecao-blindada') n.resiste = juntar(n.resiste, resiste(FISICOS, 5).resiste, Math.max)
    if (m.catalogId === 'protecao-cinetica') n.resiste = juntar(n.resiste, { Dano: /pesada/.test(item.catalogId) ? 5 : 2 }, Math.max)
    if (m.catalogId === 'protecao-lepida') n.pericias = juntar(n.pericias, { atletismo: 10 }, Math.max)
    if (m.catalogId === 'protecao-sombria') n.pericias = juntar(n.pericias, { furtividade: 5 }, Math.max)
    const elemento = ELEMENTO_DA_PROTECAO[m.catalogId] ?? (m.catalogId === 'acessorio-protecao-elemental' ? m.element : '')
    if (PARANORMAIS.includes(elemento)) n.resiste = juntar(n.resiste, { [elemento]: 10 }, Math.max)
  }
  return Object.keys(n).length ? n : null
}

/** O item ganha o botão "Em uso": tem o que somar, ou pede uma perícia. As armas têm o "Equipar" delas. */
export const podeUsarSempre = (item: Item) => !item.weapon && (item.kind === 'protecao' || periciasPorEscolher(item) > 0 || Object.hasOwn(PASSIVOS, item.catalogId) || numerosDoItem(item) !== null)

/** Em poucas palavras, o que o item soma. */
export function resumoDoItem(item: Item): string {
  const daEscolha = item.skillBonus.slice(0, periciasPorEscolher(item)).flatMap((p, i) => (p ? [`+${bonusDaEscolha(item, i)} em ${nomePericia(p)}`] : []))
  const dosMods = item.mods.flatMap((m) => {
    const c = modificacaoPorId(m.catalogId)
    return c && c.alvo !== 'arma' && (c.efeitos?.atributo || c.efeitos?.pv || c.efeitos?.pe || c.efeitos?.dt || c.efeitos?.resistencia || c.efeitos?.rd || c.id === 'acessorio-defesa' || /^protecao-(cinetica|lepida|sombria)$/.test(c.id)) ? [c.resumo.split(';')[0]] : []
  })
  return [PASSIVOS[item.catalogId]?.resumo, ...daEscolha, ...dosMods].filter(Boolean).join('; ')
}

const VESTIMENTAS = new Set(['vestimenta', 'as01-amuleto-sinalizador', 'as02-elmo-do-colosso', 'as03-camiseta-psikolera', 'medidor-de-condicao-vertebral', 'as05-faixas-da-videncia', 'as05-joias-da-mente', 'as05-tenis-lepidos', 'casaco-de-lodo', 'jaqueta-de-verissimo', 'traje-de-mergulho', 'traje-espacial', 'as07-pe-de-coelho', 'as07-terco-maculado'])
/** Quem veste mais de duas vestimentas não recebe os bônus das outras (Livro de Regras, p. 64). */
export const vestimentasEmUso = (agente: Agente) => agente.inventory.items.filter((i) => i.equipped && VESTIMENTAS.has(i.catalogId)).length

const nivel = (agente: Agente) => (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))

/** Itens em uso, cada um com o que soma. Dois itens na mesma perícia não acumulam: só o maior aparece. */
export function efeitosDosItens(agente: Agente): { nome: string; numeros: Numeros }[] {
  const lista = agente.inventory.items.flatMap((i) => {
    const numeros = i.equipped && (!i.weapon || Object.hasOwn(PASSIVOS, i.catalogId)) ? numerosDoItem(i) : null
    if (!numeros) return []
    const { VIG = 0, FOR = 0, PRE = 0 } = numeros.atributosMais ?? {}
    // Só Carisma diz que não dá PE: Vigor aumenta os PV, Força a carga, e Presença a DT dos rituais.
    return [{ nome: i.name || 'Item', numeros: { ...numeros, pericias: { ...numeros.pericias }, pv: (numeros.pv ?? 0) + VIG * nivel(agente), carga: (numeros.carga ?? 0) + FOR, dtRituais: (numeros.dtRituais ?? 0) + PRE } }]
  })
  for (const { chave } of PERICIAS) {
    const com = lista.filter((x) => x.numeros.pericias[chave]).sort((a, b) => b.numeros.pericias[chave] - a.numeros.pericias[chave])
    for (const x of com.slice(1)) delete x.numeros.pericias[chave]
  }
  return lista
}

