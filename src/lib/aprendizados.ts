// O que uma habilidade ensina para sempre (puro, testado): rituais, poderes e proficiências. O que é certo entra
// sozinho; o que a pessoa escolhe vira uma vaga, preenchida na criação, em "Passar de nível" ou no cartão da habilidade.
// `learned` guarda, em cada habilidade, os ids do que ela já ensinou ('' = já estava na ficha).

import { PODERES, RITUAIS, ritualDoCatalogo, type PoderCatalogo, type RitualCatalogo } from './catalogo'
import { conferirPoder, habilidadeEscolhida, type SituacaoRequisito } from './criacao'
import { nomeDaHabilidade } from './efeitoRolagem'
import { novoItem, type Agente, type Habilidade } from './esquema'
import { circuloDoNex } from './interludio'
import { elementoDoMonstro } from './monstruoso'
import { semAcento } from './texto'

export type VagaRitual = { tipo: 'ritual'; /** Do círculo tal ao tal. */ de: number; ate: number; elemento?: string }
/** `classe`: de outra classe; `origem`: de outra origem; `trilha`: transcender ou o começo de outra trilha de ocultista. */
export type VagaPoderEnsinado = { tipo: 'poder'; quais: 'classe' | 'origem' | 'trilha' }
export type VagaEnsinada = VagaRitual | VagaPoderEnsinado
export type Fixo = { tipo: 'ritual'; id: string } | { tipo: 'poder'; id: string } | { tipo: 'proficiencia'; nome: string }
interface Ensino {
  fixos?: Fixo[]
  vagas?: VagaEnsinada[]
}

const ritual = (id: string) => (): Ensino => ({ fixos: [{ tipo: 'ritual', id }] })
const prof = (...nomes: string[]) => (): Ensino => ({ fixos: nomes.map((nome) => ({ tipo: 'proficiencia', nome })) })
const circulo = (de: number, ate = de, elemento?: string): VagaRitual => ({ tipo: 'ritual', de, ate, ...(elemento ? { elemento } : {}) })
const poder = (quais: VagaPoderEnsinado['quais']) => (): Ensino => ({ vagas: [{ tipo: 'poder', quais }] })
const NOMES_ELEMENTO = { sangue: 'Sangue', morte: 'Morte', conhecimento: 'Conhecimento', energia: 'Energia' }

export const ENSINAM: Record<string, (a: Agente) => Ensino> = {
  // Rituais certos
  'canalizar o medo': ritual('canalizar-o-medo'),
  'medo tangivel': ritual('medo-tangivel'),
  'paralinguistica ampliada': ritual('compreensao-paranormal'),
  'conhecendo o medo': ritual('conhecendo-o-medo'),
  'presenca do medo': ritual('presenca-do-medo'),
  'lamina do medo': ritual('lamina-do-medo'),
  'lamina maldita': ritual('amaldicoar-arma'),
  'pente amaldicoado': ritual('amaldicoar-arma'),
  'ser aterrorizante': (a) => {
    const e = elementoDoMonstro(a)
    if (!e) return {}
    if (e === 'conhecimento') return { vagas: [circulo(4, 4, 'Conhecimento')] }
    return { fixos: [{ tipo: 'ritual', id: { sangue: 'forma-monstruosa', morte: 'fim-inevitavel', energia: 'deflagracao-de-energia' }[e] }] }
  },
  'ser apavorante': (a) => {
    const e = elementoDoMonstro(a)
    return e ? { fixos: [{ tipo: 'ritual', id: { sangue: 'vinculo-de-sangue', conhecimento: 'controle-mental', morte: 'distorcao-temporal', energia: 'teletransporte' }[e] }] } : {}
  },
  'ser rasgado': (a) => (elementoDoMonstro(a) === 'morte' ? { fixos: [{ tipo: 'ritual', id: 'cicatrizacao' }] } : {}),
  // Rituais à escolha
  'ser mutilado': (a) => {
    const e = elementoDoMonstro(a)
    return e ? { vagas: [circulo(4, 4, NOMES_ELEMENTO[e])] } : {}
  },
  'saber ampliado': (a) => ({ vagas: [1, 2, 3, 4].filter((c) => c <= circuloDoNex(a.nex)).map((c) => circulo(c)) }),
  'grimorio ritualistico': (a) => ({
    vagas: [...Array.from({ length: Math.max(0, a.attributes.INT) }, () => circulo(1, 2)), ...[3, 4].filter((c) => c <= circuloDoNex(a.nex)).map((c) => circulo(c))],
  }),
  'aprender ritual': (a) => ({ vagas: [circulo(1, a.nex >= 75 ? 3 : a.nex >= 45 ? 2 : 1)] }),
  iniciado: () => ({ vagas: [circulo(1)] }),
  // Poderes
  'especialista diletante': poder('classe'),
  'expansao de conhecimento': poder('classe'),
  flashback: poder('origem'),
  'ele me ensina': poder('trilha'),
  'especialista tatico': () => ({ fixos: [{ tipo: 'poder', id: 'as09-tatica-de-abordagem' }] }),
  // Proficiências
  'armamento pesado': prof('Armas pesadas'),
  'protecao pesada': prof('Proteções pesadas'),
  'balistica avancada': prof('Armas táticas de fogo'),
  'ninja urbano': prof('Armas táticas de ataque corpo a corpo e de disparo'),
  'mira de elite': prof('Armas de fogo de balas longas'),
  arquearia: prof('Armas de disparo'),
  'treinamento com arsenal': (a) => prof(sabe(a.proficiencies, 'Armas táticas') ? 'Armas pesadas' : 'Armas táticas', sabe(a.proficiencies, 'Proteções leves') ? 'Proteções pesadas' : 'Proteções leves')(),
}

export const ensinoDe = (agente: Agente, h: Habilidade): Ensino | null => (h.temporary ? null : (ENSINAM[nomeDaHabilidade(h)]?.(agente) ?? null))

// ---------- O que a ficha já tem ----------

const PODER = new Map(PODERES.map((p) => [p.id, p]))
const RITUAL = new Map(RITUAIS.map((r) => [r.id, r]))
const chave = (s: string) => semAcento(s).trim()

/** A ficha já conhece o ritual, pelo id ou pelo nome. Os emprestados não contam. */
export const conheceRitual = (a: Agente, id: string) => a.rituals.list.some((r) => !r.temporary && (r.catalogId === id || chave(r.name) === chave(RITUAL.get(id)?.nome ?? '?')))
export const temPoder = (a: Agente, id: string) => a.abilities.some((h) => !h.temporary && (h.catalogId === id || nomeDaHabilidade(h) === chave(PODER.get(id)?.nome ?? '?')))

/** "Armas táticas de fogo" não é saber usar todas as táticas; quem sabe todas já sabe as de fogo. */
export function sabe(texto: string, nome: string): boolean {
  const lista = chave(texto).split(/[,;.\n]|\be\b(?= (?:armas|protec))/).map((x) => x.trim().replace(/^e /, ''))
  const n = chave(nome)
  return lista.some((x) => x === n || (n.startsWith('armas taticas de') && x === 'armas taticas'))
}
/** A arma está entre as que a pessoa sabe usar. */
export function sabeUsar(texto: string, arma: { proficiencia: string; tipoArma: string; municao?: string }): boolean {
  if (sabe(texto, `Armas ${arma.proficiencia}`)) return true
  const t = chave(texto)
  const tipo = chave(arma.tipoArma)
  if (tipo === 'disparo' && t.includes('armas de disparo')) return true
  if (tipo === 'arma de fogo' && t.includes('balas longas') && /balas longas/.test(chave(arma.municao ?? ''))) return true
  if (arma.proficiencia !== 'Táticas') return false
  return tipo === 'arma de fogo' ? t.includes('armas taticas de fogo') : (tipo === 'corpo a corpo' || tipo === 'disparo') && t.includes('armas taticas de ataque corpo a corpo')
}
const maisProficiencia = (texto: string, nome: string) => (sabe(texto, nome) ? texto : texto.trim() ? `${texto.trim().replace(/[.;,]$/, '')}; ${nome.toLowerCase()}` : nome)

// ---------- O que falta ----------

export const nomeDoFixo = (f: Fixo) => (f.tipo === 'ritual' ? (RITUAL.get(f.id)?.nome ?? f.id) : f.tipo === 'poder' ? (PODER.get(f.id)?.nome ?? f.id) : f.nome)
const marca = (f: Fixo) => (f.tipo === 'proficiencia' ? `prof:${chave(f.nome)}` : f.id)

/** O que a habilidade dá sem escolher e ainda não está na ficha. */
export function fixosQueFaltam(a: Agente, h: Habilidade): Fixo[] {
  const fixos = ensinoDe(a, h)?.fixos ?? []
  // O Arsenal muda de proficiência conforme a ficha: depois de dada uma vez, acabou.
  if (h.learned.some((x) => !x || x.startsWith('prof:'))) return []
  return fixos.filter((f) => !h.learned.includes(marca(f)) && !(f.tipo === 'ritual' ? conheceRitual(a, f.id) : f.tipo === 'poder' ? temPoder(a, f.id) : sabe(a.proficiencies, f.nome)))
}

const cabeRitual = (v: VagaRitual, r: RitualCatalogo) => r.circulo >= v.de && r.circulo <= v.ate && (!v.elemento || r.elemento === v.elemento || r.elemento === 'Varia')

/** As vagas ainda sem escolha. O que já foi aprendido ocupa a primeira em que cabe. */
export function vagasQueFaltam(a: Agente, h: Habilidade): VagaEnsinada[] {
  const vagas = [...(ensinoDe(a, h)?.vagas ?? [])]
  for (const id of [...h.learned].sort((x, y) => Number(!x) - Number(!y))) {
    const r = RITUAL.get(id)
    const i = r ? vagas.findIndex((v) => v.tipo === 'ritual' && cabeRitual(v, r)) : 0
    if (i >= 0) vagas.splice(i, 1)
  }
  return vagas
}

/** Os nomes de `abilities` que o catálogo conhece, para conferir pré-requisitos. */
const poderesDe = (a: Agente) => a.abilities.flatMap((h) => PODER.get(h.catalogId) ?? PODERES.find((p) => chave(p.nome) === nomeDaHabilidade(h)) ?? [])
export const requisitoEnsinado = (a: Agente, p: PoderCatalogo): SituacaoRequisito =>
  conferirPoder(p, { atributos: a.attributes, treino: (x) => a.skills[x]?.training ?? 0, nex: a.nex, poderes: poderesDe(a) })

/** O poder serve nesta vaga (o pré-requisito é conferido à parte: avisa, não impede). */
export function servePoder(a: Agente, v: VagaPoderEnsinado, p: PoderCatalogo): boolean {
  if (v.quais === 'origem') return p.tipo === 'origem' && chave(p.origem ?? '') !== chave(a.info.origin)
  if (v.quais === 'trilha') return p.tipo === 'paranormal' || (p.tipo === 'trilha' && p.classe === 'Ocultista' && p.nex === 10 && chave(p.trilha ?? '') !== chave(a.info.track))
  // Um poder que as duas classes têm pertence à sua.
  return p.tipo === 'classe' && p.classe !== 'Sobrevivente' && p.classe !== a.info.classCalc && p.nome !== 'Transcender' && !PODERES.some((x) => x.tipo === 'classe' && x.classe === a.info.classCalc && x.nome === p.nome)
}
export function serve(a: Agente, v: VagaEnsinada, id: string): boolean {
  if (v.tipo === 'ritual') return !!RITUAL.get(id) && cabeRitual(v, RITUAL.get(id)!)
  return !!PODER.get(id) && servePoder(a, v, PODER.get(id)!)
}

const ORDINAL = (v: VagaRitual) => `${v.de === v.ate ? `${v.de}º` : `até ${v.ate}º`} círculo${v.elemento ? `, de ${v.elemento}` : ''}`
export const nomeDaVaga = (v: VagaEnsinada) =>
  v.tipo === 'ritual' ? `Ritual de ${ORDINAL(v)}` : { classe: 'Poder de outra classe', origem: 'Poder de outra origem', trilha: 'Poder paranormal ou começo de outra trilha' }[v.quais]

// ---------- Aprender ----------

type Descricao = (id: string) => string

export function aprenderFixo(a: Agente, h: Habilidade, f: Fixo, descricao: Descricao = () => '') {
  if (f.tipo === 'proficiencia') a.proficiencies = maisProficiencia(a.proficiencies, f.nome)
  else if (f.tipo === 'ritual') a.rituals.list.push({ ...ritualDoCatalogo(RITUAL.get(f.id)!), description: descricao(f.id) })
  else a.abilities.push(habilidadeEscolhida(a.info.classCalc, a.nex, { poder: PODER.get(f.id)!, motivo: '' }, descricao(f.id)))
  h.learned = [...h.learned, marca(f)]
}

/** Põe na ficha o que a pessoa escolheu para uma vaga. */
export function aprenderEscolhido(a: Agente, h: Habilidade, id: string, descricao: Descricao = () => '') {
  const r = RITUAL.get(id)
  const p = PODER.get(id)
  if (r) {
    const grimorio = nomeDaHabilidade(h) === 'grimorio ritualistico'
    a.rituals.list.push({ ...ritualDoCatalogo(r), description: descricao(id), grimoire: grimorio })
    if (grimorio && !a.inventory.items.some((i) => /^grimorio\b/.test(chave(i.name)))) a.inventory.items.push({ ...novoItem(), name: 'Grimório', spaces: 1 })
  } else if (p) {
    // O começo de uma trilha entra como habilidade, sem mudar a trilha da ficha.
    a.abilities.push(habilidadeEscolhida(a.info.classCalc, a.nex, { poder: p, motivo: '' }, descricao(id)))
  } else return
  h.learned = [...h.learned, id]
}

/** Dá tudo o que é certo, também do que acabou de ser aprendido. Devolve os nomes. */
export function aprenderFixos(a: Agente, novas: Habilidade[], descricao: Descricao = () => ''): string[] {
  const nomes: string[] = []
  const fila = [...novas]
  // Pela lista da ficha: numa ficha viva, é o objeto dela que muda.
  for (let h = fila.shift(); h; h = fila.shift()) {
    const antes = a.abilities.length
    const faltam = fixosQueFaltam(a, h)
    for (const f of faltam) {
      aprenderFixo(a, h, f, descricao)
      nomes.push(nomeDoFixo(f))
    }
    fila.push(...a.abilities.slice(antes))
  }
  return nomes
}

// ---------- Na criação e em "Passar de nível" ----------

export interface EscolhaAberta {
  /** Diz de qual habilidade é, também depois de montar a ficha de novo. */
  chave: string
  nome: string
  h: Habilidade
  vagas: VagaEnsinada[]
}
const igual = (a: VagaEnsinada, b: VagaEnsinada) => JSON.stringify(a) === JSON.stringify(b)

/** O que as habilidades deixam escolher. Com `antes`, só o que o nível novo trouxe: o resto espera no cartão da habilidade. */
export function escolhasAbertas(a: Agente, antes?: Agente): EscolhaAberta[] {
  const vistas: Record<string, number> = {}
  return a.abilities.flatMap((h) => {
    const velha = antes?.abilities.find((x) => x.id === h.id)
    const n = (vistas[h.catalogId] = (vistas[h.catalogId] ?? 0) + 1)
    const vagas = vagasQueFaltam(a, h)
    for (const v of velha ? vagasQueFaltam(antes!, velha) : []) {
      const i = vagas.findIndex((x) => igual(x, v))
      if (i >= 0) vagas.splice(i, 1)
    }
    return vagas.length ? [{ chave: velha ? h.id : `${h.catalogId}#${n}`, nome: h.title, h, vagas }] : []
  })
}

/** Aplica as escolhas do rascunho: em cada habilidade, uma por vaga, na ordem ('' = falta). */
export function aplicarEscolhas(a: Agente, abertas: EscolhaAberta[], aprendidos: Record<string, string[]>, descricao?: Descricao) {
  for (const { chave: c, h, vagas } of abertas)
    vagas.forEach((v, i) => {
      const id = aprendidos[c]?.[i]
      if (!id || !serve(a, v, id) || (v.tipo === 'ritual' ? conheceRitual(a, id) : temPoder(a, id))) return
      const total = a.abilities.length
      aprenderEscolhido(a, h, id, descricao)
      aprenderFixos(a, a.abilities.slice(total), descricao)
    })
}

/** Quantas vagas ainda estão sem escolha no rascunho. */
export const faltamEscolher = (x: EscolhaAberta, aprendidos: Record<string, string[]>) => x.vagas.filter((_, i) => !aprendidos[x.chave]?.[i]).length
