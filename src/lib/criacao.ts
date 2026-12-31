// Criação de ficha passo a passo: as escolhas do jogador, o que falta escolher e a ficha pronta.
// Funções puras (testadas em criacao.test.ts); a tela é `src/paginas/Criar.svelte`.
// Regras do livro básico; quantidades por classe em `catalogo/criacao.ts`.

import { aplicarEscolhas, aprenderFixos, escolhasAbertas, faltamEscolher, sabe, sabeUsar } from './aprendizados'
import { anotarTreinos } from './habilidadesAutomaticas'
import { circuloDoNex } from './interludio'
import { z } from 'zod'
import { criarAgente } from './agentes'
import { nivelDoNex, limitesDaPatente } from './calculos'
import {
  ITENS,
  PODERES,
  RITUAIS,
  habilidadeDoCatalogo,
  itemDoCatalogo,
  ritualDoCatalogo,
  type ItemCatalogo,
  type PoderCatalogo,
  type RitualCatalogo,
} from './catalogo'
import {
  CRIACAO_CLASSES,
  NEX_ATRIBUTO,
  NEX_PODER,
  NEX_TRILHA,
  NEX_VERSATILIDADE,
  PARES_ORIGEM,
  PERICIA_FIXA_ORIGEM,
  PERICIAS_ORIGEM,
  type CriacaoDaClasse,
} from './catalogo/criacao'
import type { Passo } from './criacaoPassos'
import { ataqueDaArma } from './equipar'
import type { Agente, Habilidade } from './esquema'
import {
  ATRIBUTOS,
  CHAVES_PERICIAS,
  CLASSES,
  LIMITES_CREDITO,
  NOMES_CLASSES,
  OPCOES_NEX,
  PATENTES,
  PERICIAS,
  nomePericia,
  type Atributo,
  type ClasseCalculo,
  type Patente,
} from './regras'
import { NEX_AFINIDADE, VALORES_AFINIDADE, temaDaAfinidade } from './temas'

// ---------- Escolhas ----------

const atributos = (padrao: number) =>
  z
    .object(Object.fromEntries(ATRIBUTOS.map((a) => [a, z.number().int().min(0).max(20).catch(padrao)])) as Record<Atributo, z.ZodCatch<z.ZodNumber>>)
    .catch(() => Object.fromEntries(ATRIBUTOS.map((a) => [a, padrao])) as Record<Atributo, number>)
const texto = () => z.string().catch('')
const lista = () => z.array(z.string()).catch(() => [])
const pericias = () => lista().transform((l) => [...new Set(l)].filter((p) => CHAVES_PERICIAS.includes(p)))

/** Rascunho da criação. Guardado no aparelho: o que vier estragado volta ao padrão. */
export const escolhasSchema = z.object({
  nome: texto(),
  jogador: texto(),
  nex: z.number().refine((v) => OPCOES_NEX.includes(v)).catch(5),
  /** Mostra as classes do homebrew. */
  naoOficial: z.boolean().catch(false),
  origem: texto(),
  /** Perícias da origem, quando é o jogador que escolhe ('' = falta escolher). */
  periciasOrigem: lista(),
  classe: z.enum(['', ...NOMES_CLASSES]).catch(''),
  /** Escolha em cada par de perícias da classe, na ordem de `opcoes`. */
  opcoesClasse: lista(),
  /** Atributos iniciais, antes dos aumentos por NEX. */
  base: atributos(1),
  aumentos: atributos(0),
  /** Atributos digitados à mão, sem conta de pontos. */
  atributosLivres: z.boolean().catch(false),
  /** Perícias à escolha (fora as da origem e as fixas da classe). */
  pericias: pericias(),
  grau35: pericias(),
  grau70: pericias(),
  perito: pericias(),
  trilha: texto(),
  /** Elemento da afinidade, a partir do NEX 50%. */
  afinidade: z.enum(VALORES_AFINIDADE).catch(''),
  /** Poder de cada vaga: chave da vaga → id do catálogo. */
  poderes: z.record(z.string(), z.string()).catch(() => ({})),
  rituais: lista(),
  /** O que as habilidades ensinam: chave de `escolhasAbertas` → um id por vaga ('' = falta). */
  aprendidos: z.record(z.string(), z.array(z.string())).catch(() => ({})),
  patente: z.enum(PATENTES).catch('Recruta'),
  itens: z
    .array(z.object({ id: z.string(), qtd: z.number().int().min(1).max(99), equipado: z.boolean() }))
    .catch(() => []),
  aparencia: texto(),
  personalidade: texto(),
  historico: texto(),
  objetivo: texto(),
})
export type Escolhas = z.output<typeof escolhasSchema>

export const novasEscolhas = (): Escolhas => escolhasSchema.parse({})

// ---------- Catálogo por id ----------

const PODER_POR_ID = new Map(PODERES.map((p) => [p.id, p]))
const RITUAL_POR_ID = new Map(RITUAIS.map((r) => [r.id, r]))
const ITEM_POR_ID = new Map(ITENS.map((i) => [i.id, i]))
export const poderPorId = (id: string): PoderCatalogo | undefined => PODER_POR_ID.get(id)
export const ritualPorId = (id: string): RitualCatalogo | undefined => RITUAL_POR_ID.get(id)
export const itemPorId = (id: string): ItemCatalogo | undefined => ITEM_POR_ID.get(id)

// ---------- Origem ----------

export interface Origem {
  nome: string
  poder: PoderCatalogo
  /** null = o jogador escolhe as duas. */
  pericias: [string, string] | null
  /** Perícia certa quando só a outra é à escolha (guardada em `periciasOrigem[1]`). */
  fixa?: string
  /** Pares entre os quais se escolhe um. */
  pares?: { pericias: [string, string]; quando?: string }[]
}

export const ORIGENS: Origem[] = PODERES.filter((p) => p.tipo === 'origem' && p.origem)
  .map((p) => ({ nome: p.origem!, poder: p, pericias: PERICIAS_ORIGEM[p.origem!] ?? null, fixa: PERICIA_FIXA_ORIGEM[p.origem!], pares: PARES_ORIGEM[p.origem!] }))
  .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

export const origemDe = (e: Escolhas): Origem | undefined => ORIGENS.find((o) => o.nome === e.origem)

// ---------- Classe ----------

export const criacaoDaClasse = (e: Escolhas): CriacaoDaClasse | null => (e.classe ? CRIACAO_CLASSES[e.classe] : null)

export function trilhasDaClasse(classe: ClasseCalculo | ''): { nome: string; poderes: PoderCatalogo[] }[] {
  const mapa = new Map<string, PoderCatalogo[]>()
  for (const p of PODERES) {
    if (p.tipo !== 'trilha' || p.classe !== classe || !p.trilha || !p.nex) continue
    mapa.set(p.trilha, [...(mapa.get(p.trilha) ?? []), p])
  }
  return [...mapa]
    .map(([nome, poderes]) => ({ nome, poderes: poderes.sort((a, b) => a.nex! - b.nex!) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

// ---------- Atributos ----------

/** Soma dos cinco atributos iniciais: cinco 1 mais 4 pontos (baixar um para 0 devolve o ponto dele). */
export const SOMA_INICIAL = 9
export const MAXIMO_INICIAL = 3
const somar = (a: Record<Atributo, number>) => ATRIBUTOS.reduce((t, k) => t + a[k], 0)

export const aumentosDoNex = (nex: number) => NEX_ATRIBUTO.filter((n) => nex >= n).length
/** O sobrevivente não passou pelo treinamento de agente: um ponto a menos. */
export const somaInicial = (e: Escolhas) => SOMA_INICIAL - (e.classe === 'Sobrevivente' ? 1 : 0)
export const pontosRestantes = (e: Escolhas) => somaInicial(e) - somar(e.base)
export const aumentosRestantes = (e: Escolhas) => aumentosDoNex(e.nex) - somar(e.aumentos)

export function atributosFinais(e: Escolhas): Record<Atributo, number> {
  if (e.atributosLivres) return { ...e.base }
  return Object.fromEntries(ATRIBUTOS.map((a) => [a, e.base[a] + e.aumentos[a]])) as Record<Atributo, number>
}

export function podeMudarBase(e: Escolhas, a: Atributo, passo: 1 | -1): boolean {
  if (passo === 1) return e.base[a] < MAXIMO_INICIAL && pontosRestantes(e) > 0
  if (e.base[a] <= 0) return false
  // Só um atributo pode ficar em 0.
  return e.base[a] > 1 || !ATRIBUTOS.some((b) => b !== a && e.base[b] === 0)
}

export function podeAumentar(e: Escolhas, a: Atributo): boolean {
  return aumentosRestantes(e) > 0 && e.base[a] + e.aumentos[a] < 5
}

// ---------- Perícias ----------

export interface PericiasDaCriacao {
  origem: string[]
  classe: string[]
  /** Quantas o jogador escolhe além dessas. */
  livres: number
  /** Vieram da origem e também da classe: cada uma vira uma escolha a mais (já somada em `livres`). */
  repetidas: string[]
  /** Escolhas dadas pelo poder Treinamento em Perícia (já somadas em `livres`). */
  extras: number
  /** Quantas sobem de grau em NEX 35% e em 70%. */
  grau: number
  /** Todas as treinadas, na ordem da ficha. */
  treinadas: string[]
}

/** O par marcado, nas origens que oferecem pares. */
export const parEscolhido = (o: Origem, e: Pick<Escolhas, 'periciasOrigem'>) => o.pares?.find((x) => x.pericias.every((p) => e.periciasOrigem.includes(p)))?.pericias

export const ehTreinamento = (id: string) => id.endsWith('-treinamento-em-pericia')

export function periciasDaCriacao(e: Escolhas): PericiasDaCriacao {
  const o = origemDe(e)
  const origem = o ? [...new Set((o.pericias ?? parEscolhido(o, e) ?? (o.pares ? [] : o.fixa ? [o.fixa, e.periciasOrigem[1]] : e.periciasOrigem)).filter((p) => CHAVES_PERICIAS.includes(p)))].slice(0, 2) : []
  const c = criacaoDaClasse(e)
  const classe = c ? [...c.fixas, ...c.opcoes.map((par, i) => par.find((p) => p === e.opcoesClasse[i]) ?? '').filter(Boolean)] : []
  const int = atributosFinais(e).INT
  // Perícia que a origem já deu: escolhe-se outra no lugar.
  const repetidas = classe.filter((p) => origem.includes(p))
  const extras = vagasDePoder(e).filter((v) => ehTreinamento(e.poderes[v.chave] ?? '')).length * 2
  const livres = !c ? 0 : c.livres + int + repetidas.length + extras
  const todas = new Set([...origem, ...classe, ...e.pericias])
  return {
    origem,
    classe,
    livres,
    repetidas,
    extras,
    grau: !c ? 0 : c.grau + int,
    treinadas: PERICIAS.map((p) => p.chave).filter((p) => todas.has(p)),
  }
}

export function treinoDe(e: Escolhas, pericia: string, treinadas = periciasDaCriacao(e).treinadas): number {
  if (!treinadas.includes(pericia)) return 0
  return 5 + (e.nex >= 35 && e.grau35.includes(pericia) ? 5 : 0) + (e.nex >= 70 && e.grau70.includes(pericia) ? 5 : 0)
}

/** Completa as perícias à escolha com as sugeridas para a classe. */
export function sugerirPericias(e: Escolhas): string[] {
  const c = criacaoDaClasse(e)
  const { origem, classe, livres } = periciasDaCriacao(e)
  if (!c) return e.pericias
  const novas = [...e.pericias]
  for (const p of [...c.pericias, ...CHAVES_PERICIAS]) {
    if (novas.length >= livres) break
    if (![...origem, ...classe, ...novas].includes(p)) novas.push(p)
  }
  return novas
}

// ---------- Poderes ----------

export interface VagaPoder {
  chave: string
  nex: number
  tipo: 'poder' | 'versatilidade' | 'paranormal'
  titulo: string
}

export const ORIGEM_COM_PARANORMAL = 'tracos-do-outro-lado'

/** Poderes que o jogador escolhe até o NEX atual. */
export function vagasDePoder(e: Escolhas): VagaPoder[] {
  const vagas: VagaPoder[] = []
  const o = origemDe(e)
  if (o?.poder.id === ORIGEM_COM_PARANORMAL)
    vagas.push({ chave: 'origem', nex: 5, tipo: 'paranormal', titulo: `Poder paranormal da origem (${o.poder.nome})` })
  if (!e.classe) return vagas
  for (const nex of NEX_PODER) if (e.nex >= nex) vagas.push({ chave: String(nex), nex, tipo: 'poder', titulo: `Poder de ${e.classe}` })
  if (e.nex >= NEX_VERSATILIDADE)
    vagas.push({ chave: 'versatilidade', nex: NEX_VERSATILIDADE, tipo: 'versatilidade', titulo: 'Versatilidade' })
  return vagas.sort((a, b) => a.nex - b.nex)
}

export const podeRepetir = (id: string) => ehTreinamento(id) || id === 'aprender-ritual'

/** Poderes que cabem numa vaga. Os paranormais entram pelo Transcender; por isso ele não aparece sozinho. */
export function opcoesDaVaga(e: Escolhas, vaga: VagaPoder): PoderCatalogo[] {
  const usados = new Set(Object.entries(e.poderes).filter(([k]) => k !== vaga.chave).map(([, id]) => id))
  return poderesPara(e, vaga, (p) => usados.has(p.id) && !podeRepetir(p.id))
}

/** `usado`: poder que não pode ser escolhido de novo. */
export function poderesPara(e: { classe: ClasseCalculo | ''; trilha: string }, vaga: VagaPoder, usado: (p: PoderCatalogo) => boolean): PoderCatalogo[] {
  const outraClasse = e.classe ? CRIACAO_CLASSES[e.classe].versatilidade : undefined
  return PODERES.filter((p) => {
    if (usado(p)) return false
    if (p.tipo === 'paranormal') return true
    if (vaga.tipo === 'paranormal') return false
    if (p.tipo === 'geral') return true
    // A Versatilidade do Arcano e do Holista fala nos poderes e trilhas de Combatente e de Especialista.
    const daClasse = p.classe === e.classe || (vaga.tipo === 'versatilidade' && !!p.classe && p.classe === outraClasse)
    if (p.tipo === 'classe') return daClasse && p.nome !== 'Transcender'
    return vaga.tipo === 'versatilidade' && p.tipo === 'trilha' && daClasse && p.nex === NEX_TRILHA && p.trilha !== e.trilha
  })
}

export type SituacaoRequisito = 'ok' | 'falta' | 'conferir'

const SIGLAS: Record<string, Atributo> = { agi: 'AGI', for: 'FOR', int: 'INT', pre: 'PRE', vig: 'VIG' }
const GRAUS: Record<string, number> = { treinado: 5, veterano: 10, expert: 15 }
const PERICIA_POR_NOME = new Map(PERICIAS.map((p) => [p.nome.toLowerCase(), p.chave]))
const ELEMENTOS_PODER = ['conhecimento', 'energia', 'morte', 'sangue']

/** O que o agente tem na hora de receber o poder. */
export interface ParaRequisito {
  atributos: Record<Atributo, number>
  treino: (pericia: string) => number
  nex: number
  /** Os outros poderes dele. */
  poderes: PoderCatalogo[]
}

export function conferirRequisito(p: PoderCatalogo, e: Escolhas, vaga: VagaPoder): SituacaoRequisito {
  if (!p.requisitos) return 'ok'
  const { treinadas } = periciasDaCriacao(e)
  return conferirPoder(p, {
    atributos: atributosFinais(e),
    treino: (pericia) => treinoDe(e, pericia, treinadas),
    nex: vaga.nex,
    poderes: poderesDaFicha(e).filter((x) => x.vaga !== vaga.chave).map((x) => x.poder),
  })
}

/** Confere o pré-requisito de um poder. O que o site não sabe ler fica 'conferir'. */
export function conferirPoder(p: PoderCatalogo, { atributos: atr, treino, nex, poderes: outros }: ParaRequisito): SituacaoRequisito {
  if (!p.requisitos) return 'ok'

  const simples = (parte: string): SituacaoRequisito => {
    let m = parte.match(/^(agi|for|int|pre|vig) (\d)$/)
    if (m) return atr[SIGLAS[m[1]]] >= Number(m[2]) ? 'ok' : 'falta'
    m = parte.match(/^nex (\d+)%$/)
    if (m) return nex >= Number(m[1]) ? 'ok' : 'falta'
    m = parte.match(/^(conhecimento|energia|morte|sangue) (\d)$/)
    if (m) {
      const tem = outros.filter((x) => x.tipo === 'paranormal' && x.elemento?.toLowerCase().includes(m![1])).length
      if (tem >= Number(m[2])) return 'ok'
      // Poderes "Varia" contam como o elemento escolhido por quem joga.
      return outros.some((x) => x.tipo === 'paranormal' && !ELEMENTOS_PODER.some((el) => x.elemento?.toLowerCase().includes(el))) ? 'conferir' : 'falta'
    }
    m = parte.match(/^(treinado|veterano|expert) em (.+)$/)
    if (m) {
      const chave = PERICIA_POR_NOME.get(m[2])
      return chave ? (treino(chave) >= GRAUS[m[1]] ? 'ok' : 'falta') : 'conferir'
    }
    if (outros.some((x) => x.nome.toLowerCase() === parte)) return 'ok'
    return PODERES.some((x) => x.nome.toLowerCase() === parte) ? 'falta' : 'conferir'
  }
  /** "Vig 3 ou For 3", "treinado em Luta ou Pontaria", "treinado em Percepção e Tática". */
  const conferir = (parte: string): SituacaoRequisito => {
    for (const [junta, juntar] of [[' ou ', melhor], [' e ', pior]] as const) {
      if (!parte.includes(junta)) continue
      const verbo = parte.match(/^(treinado|veterano|expert) em /)?.[0] ?? ''
      return juntar(parte.split(junta).map((x, i) => simples(i && verbo && !x.startsWith(verbo) ? verbo + x : x)))
    }
    return simples(parte)
  }
  return pior(p.requisitos.toLowerCase().split(',').map((x) => conferir(x.trim())))
}

const pior = (l: SituacaoRequisito[]): SituacaoRequisito => (l.includes('falta') ? 'falta' : l.includes('conferir') ? 'conferir' : 'ok')
const melhor = (l: SituacaoRequisito[]): SituacaoRequisito => (l.includes('ok') ? 'ok' : l.includes('conferir') ? 'conferir' : 'falta')

export interface PoderDaFicha {
  poder: PoderCatalogo
  /** De onde veio, para mostrar na tela. */
  motivo: string
  /** Chave da vaga, quando foi escolhido. */
  vaga?: string
}

/** Tudo que a ficha vai ter em Habilidades, na ordem em que o agente recebe. */
export function poderesDaFicha(e: Escolhas): PoderDaFicha[] {
  const r: (PoderDaFicha & { nex: number })[] = []
  const o = origemDe(e)
  if (o) r.push({ poder: o.poder, motivo: `Origem: ${o.nome}`, nex: 0 })
  for (const [id, nex] of criacaoDaClasse(e)?.habilidades ?? []) {
    const poder = poderPorId(id)
    if (poder && e.nex >= nex) r.push({ poder, motivo: e.classe === 'Sobrevivente' ? 'Sobrevivente, 1º estágio' : `${e.classe}, NEX ${nex}%`, nex })
  }
  for (const poder of trilhasDaClasse(e.classe).find((t) => t.nome === e.trilha)?.poderes ?? [])
    if (e.nex >= poder.nex!) r.push({ poder, motivo: `${e.trilha}, NEX ${poder.nex}%`, nex: poder.nex! })
  for (const v of vagasDePoder(e)) {
    const poder = poderPorId(e.poderes[v.chave] ?? '')
    if (poder) r.push({ poder, motivo: `${v.titulo}, NEX ${v.nex}%`, nex: v.nex, vaga: v.chave })
  }
  return r.sort((a, b) => a.nex - b.nex).map(({ nex: _, ...x }) => x)
}

// ---------- Rituais ----------

/** Quantos rituais a classe dá: total e quantos podem ser de cada círculo ou acima dele. null = não aprende rituais neste NEX. */
export const cotaRituais = (e: Escolhas): CotaRituais | null => cotaRituaisDe(e.classe, e.nex)

export interface CotaRituais {
  total: number
  doCirculo: [number, number, number, number]
}

export function cotaRituaisDe(classe: ClasseCalculo | '', nex: number): CotaRituais | null {
  const rituais = classe && CRIACAO_CLASSES[classe].rituais
  if (!rituais) return null
  if (rituais === 'marcado') {
    // Dois de 1º círculo no NEX 10% e mais um em 20%, 30%... 90%, já com o 2º círculo em 30%, o 3º em 60% e o 4º em 90%.
    const pares = Math.floor(nex / 10)
    if (!pares) return null
    return { total: 1 + pares, doCirculo: [1 + pares, Math.max(0, pares - 2), Math.max(0, pares - 5), Math.max(0, pares - 8)] }
  }
  const nivel = nivelDoNex(nex)
  const total = 2 + nivel
  // Cada avanço de NEX dá um ritual de qualquer círculo já liberado (2º em 25%, 3º em 55%, 4º em 85%).
  return { total, doCirculo: [total, Math.max(0, nivel - 4), Math.max(0, nivel - 10), Math.max(0, nivel - 16)] }
}

export const circuloMaximo = circuloDoNex

/** Círculos com rituais demais para o NEX. */
export function circulosDemais(e: Escolhas): number[] {
  const cota = cotaRituais(e)
  if (!cota) return []
  const circulos = e.rituais.map((id) => ritualPorId(id)?.circulo ?? 1)
  return [2, 3, 4].filter((c) => circulos.filter((x) => x >= c).length > cota.doCirculo[c - 1])
}

// ---------- Equipamento ----------

export interface ResumoEquipamento {
  carga: number
  cargaMax: number
  porCategoria: [number, number, number, number]
  limites: [number, number, number, number] | null
  /** Itens que a classe não sabe usar. */
  semProficiencia: string[]
}

export function semProficiencia(e: Escolhas, i: ItemCatalogo): boolean {
  const daClasse = criacaoDaClasse(e)?.proficiencias
  if (!daClasse) return false
  const texto = montarAgente(e).proficiencies
  if (i.arma) return !sabeUsar(texto, i.arma)
  if (i.tipo !== 'protecao') return false
  return !sabe(texto, i.id === 'protecao-leve' ? 'Proteções leves' : 'Proteções pesadas')
}

export function resumoEquipamento(e: Escolhas): ResumoEquipamento {
  const porCategoria: [number, number, number, number] = [0, 0, 0, 0]
  let carga = 0
  const semProf: string[] = []
  for (const { id, qtd } of e.itens) {
    const i = itemPorId(id)
    if (!i) continue
    carga += i.espacos * qtd
    if (i.categoria >= 1) porCategoria[i.categoria - 1] += qtd
    if (semProficiencia(e, i)) semProf.push(i.nome)
  }
  const forca = atributosFinais(e).FOR
  return { carga, cargaMax: forca <= 0 ? 2 : forca * 5, porCategoria, limites: limitesDaPatente(e.patente), semProficiencia: semProf }
}

const CREDITO: Partial<Record<Patente, number>> = { Operador: 1, 'Agente especial': 1, 'Oficial de operações': 2, 'Agente de elite': 3 }

// ---------- Arrumar o rascunho ----------

/**
 * Tira do rascunho o que deixou de valer depois de mudar NEX, origem ou classe.
 * O que só passou da quantidade fica, e aparece nas pendências para a pessoa decidir.
 */
export function arrumar(e: Escolhas): Escolhas {
  const r = { ...e }
  // O sobrevivente está no NEX 0%, que a ficha guarda como 5%.
  if (r.classe === 'Sobrevivente') Object.assign(r, { nex: 5, patente: 'Mundano' })
  else if (r.patente === 'Mundano') r.patente = 'Recruta'
  const c = criacaoDaClasse(r)
  if (!trilhasDaClasse(r.classe).some((t) => t.nome === r.trilha) || r.nex < NEX_TRILHA) r.trilha = ''
  if (r.nex < NEX_AFINIDADE) r.afinidade = ''
  const poderes: Record<string, string> = {}
  for (const v of vagasDePoder(r)) {
    const id = r.poderes[v.chave]
    if (id && opcoesDaVaga(r, v).some((p) => p.id === id)) poderes[v.chave] = id
  }
  r.poderes = poderes
  r.opcoesClasse = c ? c.opcoes.map((par, i) => par.find((p) => p === e.opcoesClasse[i]) ?? '') : []
  const { origem, classe } = periciasDaCriacao(r)
  r.pericias = r.pericias.filter((p) => !origem.includes(p) && !classe.includes(p))
  const { treinadas } = periciasDaCriacao(r)
  r.grau35 = r.nex >= 35 ? r.grau35.filter((p) => treinadas.includes(p)) : []
  r.grau70 = r.nex >= 70 ? r.grau70.filter((p) => treinadas.includes(p)) : []
  r.perito = r.classe === 'Especialista' ? r.perito.filter((p) => podeSerPerito(p) && treinadas.includes(p)) : []
  r.rituais = cotaRituais(r) ? r.rituais.filter((id) => (ritualPorId(id)?.circulo ?? 9) <= circuloMaximo(r.nex)) : []
  r.itens = r.itens.filter((i) => itemPorId(i.id))
  return r
}

export const podeSerPerito = (pericia: string) => pericia !== 'luta' && pericia !== 'pontaria'

// ---------- Pendências ----------

export interface Pendencia {
  passo: Passo
  texto: string
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** O que falta ou passou do limite. Nada disto impede de criar a ficha: a mesa pode ter outra regra. */
export function pendencias(e: Escolhas): Pendencia[] {
  const r: Pendencia[] = []
  const falta = (passo: Passo, texto: string) => r.push({ passo, texto })
  const c = criacaoDaClasse(e)
  const o = origemDe(e)

  /** Conta de quantidade: avisa se falta ou se sobra. */
  const quantos = (passo: Passo, tem: number, limite: number, um: string, varios: string, onde = '') => {
    if (tem === limite) return
    falta(passo, tem < limite ? `Falta escolher ${plural(limite - tem, um, varios)}${onde}` : `Há ${plural(tem - limite, um, varios)} a mais${onde}`)
  }

  if (!e.nome.trim()) falta('inicio', 'Dar um nome ao agente')
  if (!o) falta('origem', 'Escolher a origem')
  else quantos('origem', periciasDaCriacao(e).origem.length, 2, 'perícia da origem', 'perícias da origem')
  if (!c) falta('classe', 'Escolher a classe')

  if (!e.atributosLivres) {
    const pontos = pontosRestantes(e)
    if (pontos > 0) falta('atributos', `Distribuir ${plural(pontos, 'ponto', 'pontos')} de atributo`)
    const aumentos = aumentosRestantes(e)
    if (aumentos > 0) falta('atributos', `Usar ${plural(aumentos, 'aumento', 'aumentos')} de atributo do NEX`)
    if (aumentos < 0) falta('atributos', `Há ${plural(-aumentos, 'aumento', 'aumentos')} de atributo a mais para o NEX`)
  }

  if (c) {
    const p = periciasDaCriacao(e)
    c.opcoes.forEach((par, i) => {
      if (!par.includes(e.opcoesClasse[i])) falta('pericias', `Escolher entre ${par.map(nomePericia).join(' e ')}`)
    })
    // Não dá para treinar mais perícias do que existem.
    const livres = Math.min(p.livres, CHAVES_PERICIAS.length - new Set([...p.origem, ...p.classe]).size)
    quantos('pericias', e.pericias.length, livres, 'perícia', 'perícias')
    const subir = Math.min(p.grau, p.treinadas.length)
    if (e.nex >= 35) quantos('pericias', e.grau35.length, subir, 'perícia', 'perícias', ' para subir de grau no NEX 35%')
    if (e.nex >= 70) quantos('pericias', e.grau70.length, subir, 'perícia', 'perícias', ' para subir de grau no NEX 70%')
    if (e.classe === 'Especialista') quantos('pericias', e.perito.length, 2, 'perícia', 'perícias', ' para a habilidade Perito')
    if (e.nex >= NEX_TRILHA && !e.trilha) falta('poderes', 'Escolher a trilha')
  }

  if (e.nex >= NEX_AFINIDADE && !e.afinidade) falta('poderes', 'Escolher um elemento para a afinidade, ou ficar sem')

  for (const v of vagasDePoder(e)) {
    const p = poderPorId(e.poderes[v.chave] ?? '')
    if (!p) falta('poderes', `Escolher: ${v.titulo}, NEX ${v.nex}%`)
    else if (conferirRequisito(p, e, v) === 'falta') falta('poderes', `${p.nome} pede ${p.requisitos}`)
  }
  const cota = cotaRituais(e)
  if (cota) {
    quantos('poderes', e.rituais.length, cota.total, 'ritual', 'rituais')
    for (const circulo of circulosDemais(e)) falta('poderes', `Há rituais de ${circulo}º círculo ou maior a mais para o NEX`)
  }

  for (const x of escolhasEnsinadas(e)) {
    const n = faltamEscolher(x, e.aprendidos)
    if (n) falta('poderes', `Escolher o que ${x.nome} ensina${n > 1 ? `: faltam ${n}` : ''}`)
  }

  const eq = resumoEquipamento(e)
  if (eq.limites)
    eq.porCategoria.forEach((n, i) => {
      if (n > eq.limites![i]) falta('equipamento', `Itens de categoria ${['I', 'II', 'III', 'IV'][i]}: ${n} de ${eq.limites![i]} da patente`)
    })
  if (eq.carga > eq.cargaMax) falta('equipamento', `Carga de ${eq.carga} espaços, acima do limite de ${eq.cargaMax}`)
  return r
}

/** O que a ficha não calcula sozinha e o jogador precisa lembrar. */
export function lembretes(e: Escolhas): string[] {
  const r: string[] = []
  const ids = poderesDaFicha(e).map((x) => x.poder.id)
  if (ids.includes('dedicacao'))
    r.push('Dedicação: o PE já entrou para o NEX atual e sobe junto quando você usar “Passar de nível” na ficha. O +1 no limite de PE por turno é ajustado na ficha.')
  if (ids.some(ehTreinamento) && e.nex >= 35)
    r.push('Treinamento em Perícia: aqui ele dá duas perícias novas. Para subir o grau de uma que já tem, mude na ficha.')
  if (ids.includes('hb-holista-estudo-individual')) r.push('Estudo Individual: escolha os atributos na parte Perícias da ficha.')
  if (ids.includes('hb-cartomante-poker-face')) r.push('Poker Face: treine Enganação na ficha, se ainda não tiver.')
  return r
}

// ---------- Ficha pronta ----------

/** Dedicação: +1 PE e mais 1 a cada NEX ímpar (15%, 25%...). */
export const peDaDedicacao = (nex: number) => Math.floor((nivelDoNex(nex) + 1) / 2)

/** Mudanças de números que dependem das escolhas (as fixas já vêm do catálogo). */
export function automacaoDaEscolha(classe: ClasseCalculo | '', nex: number, p: PoderDaFicha): Habilidade['automation'] {
  if (!classe) return []
  const { sanInicial, sanPorNex } = CLASSES[classe]
  // Metade da Sanidade inicial da classe.
  if (p.poder.id === ORIGEM_COM_PARANORMAL) return [{ target: 'san.max', perNex: 0, flat: -Math.ceil(sanInicial / 2) }]
  if (p.poder.id === 'dedicacao') return [{ target: 'pe.max', perNex: 0, flat: peDaDedicacao(nex) }]
  // Transcender: não recebe a Sanidade daquele aumento de NEX.
  if (p.poder.tipo === 'paranormal' && p.vaga !== 'origem') return [{ target: 'san.max', perNex: 0, flat: -sanPorNex }]
  return []
}

/** O poder como entra na lista de habilidades da ficha. */
export function habilidadeEscolhida(classe: ClasseCalculo | '', nex: number, p: PoderDaFicha, descricao: string): Habilidade {
  const h = habilidadeDoCatalogo(p.poder)
  const nota = p.poder.tipo === 'paranormal' && p.vaga !== 'origem' ? 'Recebido com Transcender.' : ''
  return {
    ...h,
    automation: [...h.automation, ...automacaoDaEscolha(classe, nex, p)],
    description: [nota, descricao].filter(Boolean).join('\n\n'),
  }
}

/** O que as habilidades escolhidas deixam aprender. */
export const escolhasEnsinadas = (e: Escolhas) => escolhasAbertas(montarAgente({ ...e, aprendidos: {} }))

/** Monta a ficha com as escolhas feitas até agora. `descricao`: texto do catálogo guardado na conta. */
export function montarAgente(escolhas: Escolhas, descricao: (id: string) => string = () => ''): Agente {
  const e = arrumar(escolhas)
  const { treinadas } = periciasDaCriacao(e)

  const abilities = poderesDaFicha(e).map((p) => habilidadeEscolhida(e.classe, e.nex, p, descricao(p.poder.id)))

  const items = e.itens.map(({ id, qtd, equipado }) => {
    const i = itemDoCatalogo(itemPorId(id)!)
    return { ...i, qty: qtd, equipped: equipado && (i.kind === 'arma' || i.kind === 'protecao' || !!i.weapon), description: descricao(id) }
  })
  const protecoes = items.filter((i) => i.equipped && i.kind === 'protecao')
  const limites = limitesDaPatente(e.patente)
  const credito = (CREDITO[e.patente] ?? 0) + (e.origem === 'Magnata' ? 1 : 0)

  const agente = criarAgente({
    info: { name: e.nome.trim(), player: e.jogador.trim(), origin: e.origem, class: e.classe, track: e.trilha, classCalc: e.classe || undefined, stage: e.classe === 'Sobrevivente' ? 1 : 0 },
    nex: e.nex,
    affinity: e.afinidade,
    theme: temaDaAfinidade(e.afinidade) ?? '',
    attributes: atributosFinais(e),
    classChoices: { expertSkills: e.perito },
    skills: Object.fromEntries(treinadas.map((p) => [p, { training: treinoDe(e, p, treinadas) }])),
    proficiencies: criacaoDaClasse(e)?.proficiencias ?? '',
    abilities,
    rituals: { list: e.rituais.map((id) => ({ ...ritualDoCatalogo(ritualPorId(id)!), description: descricao(id) })) },
    attacks: items.filter((i) => i.equipped && i.weapon).map((i) => ataqueDaArma(i)),
    defense: { equip: protecoes.reduce((t, i) => t + i.defense, 0) },
    protection: protecoes.map((i) => i.name).join(', '),
    inventory: {
      rank: e.patente,
      creditLimit: LIMITES_CREDITO[Math.min(credito, LIMITES_CREDITO.length - 1)],
      ...(limites ? { itemLimits: { I: limites[0], II: limites[1], III: limites[2], IV: limites[3] } } : {}),
      items,
    },
    description: { appearance: e.aparencia, personality: e.personalidade, history: e.historico, goal: e.objetivo },
  })
  aprenderFixos(agente, [...agente.abilities], descricao)
  aplicarEscolhas(agente, escolhasAbertas(agente), e.aprendidos, descricao)
  anotarTreinos(agente)
  return agente
}
