// Passar de nível: compara a ficha pronta com o que as regras dão no NEX escolhido, diz o que falta
// escolher e soma as escolhas à ficha. Funções puras (testadas em nivel.test.ts); a tela é
// `src/paginas/PassarNivel.svelte`. Nada do que a ficha já tem é apagado.
// As quantidades por classe ficam em `catalogo/criacao.ts`; as regras de escolha, em `criacao.ts`.

import { anotarTreinos } from './habilidadesAutomaticas'
import { z } from 'zod'
import { semAcento } from './agentes'
import { aplicarEscolhas, aprenderFixos, escolhasAbertas, faltamEscolher } from './aprendizados'
import { calcular, cargaMaxima, nivelDoNex } from './calculos'
import { PODERES, ritualDoCatalogo, type PoderCatalogo } from './catalogo'
import { CRIACAO_CLASSES, NEX_ATRIBUTO, NEX_PODER, NEX_TRILHA, NEX_VERSATILIDADE } from './catalogo/criacao'
import {
  ORIGEM_COM_PARANORMAL,
  SOMA_INICIAL,
  aumentosDoNex,
  circuloMaximo,
  conferirPoder,
  cotaRituaisDe,
  ehTreinamento,
  habilidadeEscolhida,
  peDaDedicacao,
  poderPorId,
  podeRepetir,
  poderesPara,
  ritualPorId,
  trilhasDaClasse,
  type SituacaoRequisito,
  type VagaPoder,
} from './criacao'
import type { Agente, Habilidade } from './esquema'
import { nomeSimples } from './gasto'
import { nomeDaHabilidade } from './habilidadesClasse'
import type { PassoNivel } from './nivelPassos'
import { ehSobrevivente } from './sobrevivente'
import { ATRIBUTOS, CHAVES_PERICIAS, NOMES_CLASSES, OPCOES_NEX, type Atributo, type ClasseCalculo } from './regras'
import { NEX_AFINIDADE, VALORES_AFINIDADE, temaDaAfinidade } from './temas'

// ---------- Escolhas ----------

const pericias = () => z.array(z.string()).catch(() => []).transform((l) => [...new Set(l)].filter((p) => CHAVES_PERICIAS.includes(p)))

/** Trilha que não está no catálogo: os poderes dela entram à mão, pela ficha. */
export const TRILHA_DE_FORA = 'outra'

/** Rascunho da subida, guardado no aparelho: o que vier estragado volta ao padrão. */
export const subidaSchema = z.object({
  /** NEX da ficha quando a subida começou. */
  de: z.number(),
  para: z.number().refine((v) => OPCOES_NEX.includes(v)),
  classe: z.enum(NOMES_CLASSES),
  /** Nome no catálogo, TRILHA_DE_FORA ou '' (falta escolher). */
  trilha: z.string().catch(''),
  /** Escolher também o que parece ter ficado para trás nos NEX anteriores. */
  completar: z.boolean().catch(false),
  aumentos: z
    .object(Object.fromEntries(ATRIBUTOS.map((a) => [a, z.number().int().min(0).max(5).catch(0)])) as Record<Atributo, z.ZodCatch<z.ZodNumber>>)
    .catch(() => semAumentos()),
  /** Perícias treinadas agora ou, com Treinamento em Perícia, que sobem um grau. */
  treino: pericias(),
  grau35: pericias(),
  grau70: pericias(),
  /** Poder de cada vaga: chave da vaga → id do catálogo. */
  poderes: z.record(z.string(), z.string()).catch(() => ({})),
  /** Habilidades que a classe ou a trilha dá e a pessoa não quer adicionar. */
  recusados: z.array(z.string()).catch(() => []),
  rituais: z.array(z.string()).catch(() => []),
  /** O que as habilidades ensinam: chave de `escolhasAbertas` → um id por vaga ('' = falta). */
  aprendidos: z.record(z.string(), z.array(z.string())).catch(() => ({})),
  afinidade: z.enum(VALORES_AFINIDADE).catch(''),
})
export type Subida = z.output<typeof subidaSchema>
const semAumentos = () => ({ AGI: 0, FOR: 0, INT: 0, PRE: 0, VIG: 0 })

/** Os NEX para onde a ficha pode subir. */
/** O sobrevivente sobe por estágio, em outra janela. */
export const podePassarDeNivel = (agente: Agente) => !ehSobrevivente(agente) && nexAcima(agente.nex).length > 0
export const nexAcima = (nex: number) => OPCOES_NEX.filter((n) => n > nex)

// ---------- O que a ficha já tem ----------

/** A classe escrita na ficha; se ela não diz nada conhecido, a usada nas contas. */
export function classeDaFicha(agente: Agente): ClasseCalculo {
  const escrita = semAcento(agente.info.class)
  return NOMES_CLASSES.find((c) => escrita.includes(semAcento(c))) ?? agente.info.classCalc
}

/** O poder do catálogo que uma habilidade da ficha é, pelo id ou pelo nome (fichas do C.R.I.S.). */
export function reconhecer(h: Habilidade, classe: ClasseCalculo): PoderCatalogo | undefined {
  const porId = h.catalogId ? poderPorId(h.catalogId) : undefined
  if (porId) return porId
  const nome = nomeDaHabilidade(h)
  if (!nome) return undefined
  const iguais = PODERES.filter((p) => nomeSimples(p.nome) === nome)
  return iguais.find((p) => p.classe === classe) ?? iguais[0]
}

export function trilhaDaFicha(agente: Agente, classe: ClasseCalculo): string {
  const escrita = semAcento(agente.info.track.trim())
  const naClasse = semAcento(agente.info.class)
  const trilhas = trilhasDaClasse(classe)
  const pelaEscrita = trilhas.find((t) => (escrita ? escrita.includes(semAcento(t.nome)) : naClasse.includes(semAcento(t.nome))))
  if (pelaEscrita) return pelaEscrita.nome
  if (escrita) return TRILHA_DE_FORA
  // "Arcano Égide Paranormal": o que vem depois da classe é uma trilha que o catálogo não tem.
  if (naClasse.replace(semAcento(classe), '').replace(/[^a-z]/g, '')) return TRILHA_DE_FORA
  // Sem nada escrito, os poderes contam: a trilha com mais deles (a Versatilidade dá só o primeiro de outra).
  const tem = agente.abilities.map((h) => reconhecer(h, classe)).filter((p) => p?.tipo === 'trilha')
  const contagem = trilhas.map((t) => ({ nome: t.nome, n: tem.filter((p) => p!.classe === classe && p!.trilha === t.nome).length }))
  const [mais, segunda] = contagem.sort((a, b) => b.n - a.n)
  return mais && mais.n > (segunda?.n ?? 0) ? mais.nome : ''
}

export function novaSubida(agente: Agente, para = nexAcima(agente.nex)[0]): Subida {
  const classe = classeDaFicha(agente)
  return subidaSchema.parse({ de: agente.nex, para, classe, trilha: trilhaDaFicha(agente, classe), afinidade: agente.affinity })
}

// ---------- O que falta ----------

/** `novas` vêm da subida; `antes` é o que parece ter ficado para trás e só conta se a pessoa quiser completar. */
export interface Conta {
  novas: number
  antes: number
  /** Quantas a pessoa escolhe agora. */
  total: number
}

export type ListaDePericias = 'treino' | 'grau35' | 'grau70'

export interface PoderRecebido {
  poder: PoderCatalogo
  motivo: string
  /** De um NEX que a ficha já tinha passado. */
  antigo: boolean
}

export interface Situacao {
  atributos: Record<Atributo, number>
  aumentos: Conta
  treino: Conta
  /** Quantas de `treino` podem ir para perícia já treinada (Treinamento em Perícia, do NEX 35% em diante). */
  treinoEmTreinada: number
  grau35: Conta
  grau70: Conta
  vagas: VagaPoder[]
  /** Habilidades da classe e da trilha que entram sem escolha. */
  recebidos: PoderRecebido[]
  /** Habilidades e poderes que parecem faltar de antes, tenha a pessoa pedido para completar ou não. */
  poderesAntes: number
  rituais: Conta & { doCirculo: [number, number, number, number]; circuloMaximo: number }
  escolherTrilha: boolean
  escolherAfinidade: boolean
}

const TETO = (nex: number) => (nex >= 70 ? 15 : nex >= 35 ? 10 : 5)
const cruza = (s: Subida, nex: number) => s.de < nex && s.para >= nex
const conta = (s: Subida, novas: number, antes: number): Conta => ({ novas, antes: Math.max(0, antes), total: novas + (s.completar ? Math.max(0, antes) : 0) })

/** Poderes de escolha que a ficha já tem: de classe, gerais, paranormais e o da Versatilidade. */
function escolhidosAntes(reconhecidos: PoderCatalogo[], trilha: string) {
  const conte = (f: (p: PoderCatalogo) => boolean) => reconhecidos.filter(f).length
  const transcender = conte((p) => p.nome === 'Transcender')
  const paranormais = conte((p) => p.tipo === 'paranormal') - (reconhecidos.some((p) => p.id === ORIGEM_COM_PARANORMAL) ? 1 : 0)
  // Quem anota o Transcender e o poder que veio dele gastou uma vaga só.
  const comuns = conte((p) => (p.tipo === 'classe' && p.nome !== 'Transcender') || p.tipo === 'geral') + Math.max(transcender, paranormais)
  const versatil = trilha && trilha !== TRILHA_DE_FORA ? Math.min(1, conte((p) => p.tipo === 'trilha' && p.trilha !== trilha)) : 0
  return comuns + versatil
}

export function situacaoDe(agente: Agente, s: Subida): Situacao {
  const regra = CRIACAO_CLASSES[s.classe]
  const reconhecidos = agente.abilities.map((h) => reconhecer(h, s.classe)).filter((p) => !!p)
  const nomes = new Set([...agente.abilities.map(nomeDaHabilidade), ...reconhecidos.map((p) => nomeSimples(p.nome))])
  const tem = (p: PoderCatalogo) => nomes.has(nomeSimples(p.nome))

  // Atributos
  const soma = ATRIBUTOS.reduce((t, a) => t + agente.attributes[a], 0)
  const aumentos = conta(s, aumentosDoNex(s.para) - aumentosDoNex(s.de), SOMA_INICIAL + aumentosDoNex(s.de) - soma)
  const atributos = Object.fromEntries(ATRIBUTOS.map((a) => [a, agente.attributes[a] + s.aumentos[a]])) as Record<Atributo, number>

  // Poderes de escolha
  const vagas: VagaPoder[] = []
  const dadas = NEX_PODER.filter((n) => s.de >= n).length + (s.de >= NEX_VERSATILIDADE ? 1 : 0)
  const vagasAntes = Math.max(0, dadas - escolhidosAntes(reconhecidos, s.trilha))
  if (s.completar) {
    const versatil = s.de >= NEX_VERSATILIDADE && !reconhecidos.some((p) => p.tipo === 'trilha' && p.trilha !== s.trilha)
    for (let i = 0; i < vagasAntes; i++) {
      const tipo = versatil && !i ? 'versatilidade' : 'poder'
      vagas.push({ chave: `antes-${i}`, nex: s.de, tipo, titulo: tipo === 'poder' ? `Poder de ${s.classe}, de antes` : 'Versatilidade, de antes' })
    }
  }
  for (const nex of NEX_PODER) if (cruza(s, nex)) vagas.push({ chave: String(nex), nex, tipo: 'poder', titulo: `Poder de ${s.classe}` })
  if (cruza(s, NEX_VERSATILIDADE)) vagas.push({ chave: 'versatilidade', nex: NEX_VERSATILIDADE, tipo: 'versatilidade', titulo: 'Versatilidade' })
  vagas.sort((a, b) => a.nex - b.nex)
  const escolhidos = vagas.map((v) => ({ v, p: poderPorId(s.poderes[v.chave] ?? '') })).filter((x) => x.p)

  // Habilidades da classe e da trilha
  const daClasse = regra.habilidades.map(([id, nex]) => ({ poder: poderPorId(id)!, nex, motivo: `${s.classe}, NEX ${nex}%`, completar: s.completar }))
  // Quem escolhe a trilha só agora recebe também os poderes dela dos NEX já passados.
  const trilhaNova = !trilhaDaFicha(agente, s.classe)
  const daTrilha = (trilhasDaClasse(s.classe).find((t) => t.nome === s.trilha)?.poderes ?? []).map((poder) => ({
    poder,
    nex: poder.nex!,
    motivo: `${s.trilha}, NEX ${poder.nex}%`,
    completar: s.completar || trilhaNova,
  }))
  const faltam = [...daClasse, ...daTrilha].filter((x) => x.nex <= s.para && !tem(x.poder)).sort((a, b) => a.nex - b.nex)
  const recebidos = faltam.filter((x) => x.nex > s.de || x.completar).map((x) => ({ poder: x.poder, motivo: x.motivo, antigo: x.nex <= s.de }))

  // Perícias
  const treinamentos = escolhidos.filter((x) => ehTreinamento(x.p!.id)).length
  const treinadas = CHAVES_PERICIAS.filter((p) => agente.skills[p].training > 0).length
  const esperadas = 2 + regra.fixas.length + regra.opcoes.length + regra.livres + agente.attributes.INT
  const treino = conta(s, s.aumentos.INT + 2 * treinamentos, Math.min(esperadas, CHAVES_PERICIAS.length) - treinadas)
  const graus = CHAVES_PERICIAS.reduce((t, p) => t + Math.max(0, agente.skills[p].training / 5 - 1), 0)
  const grausEsperados = (regra.grau + agente.attributes.INT) * ((s.de >= 35 ? 1 : 0) + (s.de >= 70 ? 1 : 0))
  const grausAntes = grausEsperados - graus
  const aSubir = Math.min(regra.grau + atributos.INT, treinadas + s.treino.length)
  const grau35 = conta(s, cruza(s, 35) ? aSubir : 0, s.de < 70 ? grausAntes : 0)
  const grau70 = conta(s, cruza(s, 70) ? aSubir : 0, s.de < 70 ? 0 : grausAntes)

  // Rituais
  const cota = cotaRituaisDe(s.classe, s.para)
  const cotaAntes = cotaRituaisDe(s.classe, s.de)
  const aprender = escolhidos.filter((x) => x.p!.id === 'aprender-ritual').map((x) => circuloDoAprender(x.v.nex))
  const lista = agente.rituals.list
  const doCirculo = [1, 2, 3, 4].map((c) => {
    const deAntes = cotaAntes?.doCirculo[c - 1] ?? 0
    const novos = (cota?.doCirculo[c - 1] ?? 0) - deAntes + aprender.filter((x) => x >= c).length
    return novos + (s.completar ? Math.max(0, deAntes - lista.filter((r) => r.circle >= c).length) : 0)
  }) as [number, number, number, number]
  const rituais = {
    ...conta(s, (cota?.total ?? 0) - (cotaAntes?.total ?? 0) + aprender.length, (cotaAntes?.total ?? 0) - lista.length),
    doCirculo,
    circuloMaximo: Math.max(cota ? circuloMaximo(s.para) : 0, ...aprender),
  }

  return {
    atributos,
    aumentos,
    treino,
    treinoEmTreinada: s.para >= 35 ? 2 * treinamentos : 0,
    grau35,
    grau70,
    vagas,
    recebidos,
    poderesAntes: vagasAntes + faltam.filter((x) => x.nex <= s.de && !(trilhaNova && x.poder.tipo === 'trilha')).length,
    rituais,
    escolherTrilha: s.para >= NEX_TRILHA && !s.trilha,
    escolherAfinidade: s.para >= NEX_AFINIDADE && !agente.affinity,
  }
}

/** Aprender Ritual dá um ritual de 1º círculo, até o 2º no NEX 45% e até o 3º no 75%. */
const circuloDoAprender = (nex: number) => (nex >= 75 ? 3 : nex >= 45 ? 2 : 1)

/** O que cada NEX dá, em poucas palavras, para mostrar antes de escolher. */
export function ganhosDoNex(classe: ClasseCalculo, nex: number): string[] {
  const r: string[] = []
  const anterior = OPCOES_NEX[OPCOES_NEX.indexOf(nex) - 1] ?? 0
  if (nex === NEX_TRILHA) r.push('Trilha')
  if (NEX_PODER.includes(nex)) r.push(`Poder de ${classe}`)
  if (NEX_ATRIBUTO.includes(nex)) r.push('Aumento de atributo')
  if (nex === 35 || nex === 70) r.push('Grau de treinamento')
  if ([40, 65, 99].includes(nex)) r.push('Poder da trilha')
  for (const [id, n] of CRIACAO_CLASSES[classe].habilidades) if (n === nex) r.push(poderPorId(id)!.nome)
  if (nex === NEX_VERSATILIDADE) r.push('Versatilidade', 'Afinidade')
  if ([25, 55, 85].includes(nex) && CRIACAO_CLASSES[classe].rituais) r.push(`Rituais de ${circuloMaximo(nex)}º círculo`)
  const rituais = (cotaRituaisDe(classe, nex)?.total ?? 0) - (cotaRituaisDe(classe, anterior)?.total ?? 0)
  if (rituais) r.push(rituais === 1 ? '1 ritual' : `${rituais} rituais`)
  return r
}

/** Textos do que parece faltar de antes, para a pessoa decidir se quer completar. */
export function faltaDeAntes(agente: Agente, s: Subida): string[] {
  const x = situacaoDe(agente, { ...s, completar: false })
  const r: string[] = []
  if (x.aumentos.antes) r.push(plural(x.aumentos.antes, 'ponto de atributo', 'pontos de atributo'))
  if (x.treino.antes) r.push(plural(x.treino.antes, 'perícia treinada', 'perícias treinadas'))
  const graus = x.grau35.antes + x.grau70.antes
  if (graus) r.push(plural(graus, 'grau de treinamento', 'graus de treinamento'))
  if (x.poderesAntes) r.push(plural(x.poderesAntes, 'poder ou habilidade', 'poderes ou habilidades'))
  if (x.rituais.antes) r.push(plural(x.rituais.antes, 'ritual', 'rituais'))
  return r
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

// ---------- Regras de cada escolha ----------

export const podeAumentarAtributo = (agente: Agente, s: Subida, a: Atributo) =>
  usados(s.aumentos) < situacaoDe(agente, s).aumentos.total && agente.attributes[a] + s.aumentos[a] < 5
const usados = (a: Record<Atributo, number>) => ATRIBUTOS.reduce((t, k) => t + a[k], 0)

/** Treino da perícia depois das escolhas. */
export function treinoNovo(agente: Agente, s: Subida, pericia: string): number {
  const vezes = [s.treino, s.grau35, s.grau70].filter((l) => l.includes(pericia)).length
  return Math.max(agente.skills[pericia].training, Math.min(TETO(s.para), agente.skills[pericia].training + 5 * vezes))
}

/** Dá para marcar a perícia nesta coluna? (Quem já está marcada sempre pode ser desmarcada.) */
export function podeMarcar(agente: Agente, s: Subida, x: Situacao, lista: ListaDePericias, pericia: string): boolean {
  if (s[lista].length >= x[lista].total) return false
  const inicial = agente.skills[pericia].training
  const atual = treinoNovo(agente, s, pericia)
  if (lista === 'treino') {
    if (!inicial) return true
    return atual < TETO(s.para) && s.treino.filter((p) => agente.skills[p].training > 0).length < x.treinoEmTreinada
  }
  if (!atual) return false
  return atual < (lista === 'grau35' && !s.grau70.includes(pericia) ? 10 : TETO(s.para))
}

/** Já tem o poder e a afinidade com o elemento dele: pode escolher de novo para ganhar o efeito de afinidade. */
function repetePelaAfinidade(agente: Agente, s: Subida, vaga: VagaPoder, p: PoderCatalogo, vezes: number): boolean {
  const el = temaDaAfinidade(agente.affinity || s.afinidade)
  return p.tipo === 'paranormal' && vezes === 1 && vaga.nex >= NEX_AFINIDADE && !!el && semAcento(p.elemento ?? '').includes(el)
}

/** Quantas vezes o agente já tem o poder, contando as outras vagas. */
function vezesQueTem(agente: Agente, s: Subida, vaga: VagaPoder) {
  const nomes = agente.abilities.map(nomeDaHabilidade)
  const ids = agente.abilities.map((h) => h.catalogId)
  const outros = Object.entries(s.poderes).filter(([k]) => k !== vaga.chave).map(([, id]) => id)
  return (p: PoderCatalogo) => {
    const nome = nomeSimples(p.nome)
    return nomes.filter((n, i) => ids[i] === p.id || n === nome).length + outros.filter((id) => id === p.id).length
  }
}

export function opcoesDeVaga(agente: Agente, s: Subida, vaga: VagaPoder): PoderCatalogo[] {
  const vezes = vezesQueTem(agente, s, vaga)
  return poderesPara(s, vaga, (p) => {
    const n = vezes(p)
    return n > 0 && !podeRepetir(p.id) && !repetePelaAfinidade(agente, s, vaga, p, n)
  })
}

export const ehSegundaVez = (agente: Agente, s: Subida, vaga: VagaPoder, p: PoderCatalogo) =>
  !podeRepetir(p.id) && vezesQueTem(agente, s, vaga)(p) > 0

export function requisitoDaVaga(agente: Agente, s: Subida, p: PoderCatalogo, vaga: VagaPoder): SituacaoRequisito {
  if (!p.requisitos) return 'ok'
  const x = situacaoDe(agente, s)
  const outros = Object.entries(s.poderes).filter(([k]) => k !== vaga.chave).map(([, id]) => poderPorId(id))
  const poderes = [...agente.abilities.map((h) => reconhecer(h, s.classe)), ...x.recebidos.map((r) => r.poder), ...outros].filter((q) => !!q)
  return conferirPoder(p, { atributos: x.atributos, treino: (pericia) => treinoNovo(agente, s, pericia), nex: vaga.nex, poderes })
}

/** Rituais que a ficha já tem, como ids do catálogo. */
export const temRitual = (agente: Agente, id: string) => {
  const r = ritualPorId(id)
  return !!r && agente.rituals.list.some((x) => x.catalogId === id || semAcento(x.name.trim()) === semAcento(r.nome))
}

/** Círculos com mais rituais escolhidos do que o NEX dá. */
export function circulosPassados(s: Subida, x: Situacao): number[] {
  const circulos = s.rituais.map((id) => ritualPorId(id)?.circulo ?? 1)
  return [2, 3, 4].filter((c) => circulos.filter((n) => n >= c).length > x.rituais.doCirculo[c - 1])
}

/** Tira do rascunho o que deixou de valer depois de mudar NEX, classe, trilha ou outra escolha. */
export function arrumarSubida(agente: Agente, escolhas: Subida): Subida {
  const s = { ...escolhas }
  if (!nexAcima(agente.nex).includes(s.para)) s.para = nexAcima(agente.nex)[0]
  if (s.para < NEX_TRILHA || (s.trilha !== TRILHA_DE_FORA && !trilhasDaClasse(s.classe).some((t) => t.nome === s.trilha))) s.trilha = ''
  if (agente.affinity) s.afinidade = agente.affinity
  else if (s.para < NEX_AFINIDADE) s.afinidade = ''
  if (!situacaoDe(agente, s).aumentos.total) s.aumentos = semAumentos()
  const poderes: Record<string, string> = {}
  for (const v of situacaoDe(agente, s).vagas) {
    const id = s.poderes[v.chave]
    if (id && opcoesDeVaga(agente, s, v).some((p) => p.id === id)) poderes[v.chave] = id
  }
  s.poderes = poderes
  const x = situacaoDe(agente, s)
  if (!x.treino.total) s.treino = []
  if (!x.treinoEmTreinada) s.treino = s.treino.filter((p) => !agente.skills[p].training)
  const treinada = (p: string) => agente.skills[p].training > 0 || s.treino.includes(p)
  s.grau35 = x.grau35.total ? s.grau35.filter(treinada) : []
  s.grau70 = x.grau70.total ? s.grau70.filter(treinada) : []
  s.rituais = x.rituais.total ? s.rituais.filter((id) => !temRitual(agente, id) && (ritualPorId(id)?.circulo ?? 9) <= x.rituais.circuloMaximo) : []
  return s
}

/** Passos que têm algo para fazer nesta subida. */
export function passosDaSubida(x: Situacao, /** Alguma habilidade deixa aprender algo. */ ensinam = false): PassoNivel[] {
  const r: PassoNivel[] = ['nivel']
  if (x.aumentos.total) r.push('atributos')
  if (x.treino.total || x.grau35.total || x.grau70.total) r.push('pericias')
  if (x.vagas.length || x.recebidos.length || x.rituais.total || x.escolherTrilha || x.escolherAfinidade || ensinam) r.push('poderes')
  return [...r, 'revisao']
}

export interface PendenciaNivel {
  passo: PassoNivel
  texto: string
}

/** O que falta escolher ou passou do limite. Nada disto impede de subir: a mesa pode ter outra regra. */
export function pendenciasDaSubida(agente: Agente, s: Subida): PendenciaNivel[] {
  const x = situacaoDe(agente, s)
  const r: PendenciaNivel[] = []
  const quantos = (passo: PassoNivel, tem: number, limite: number, um: string, varios: string, onde = '') => {
    if (tem < limite) r.push({ passo, texto: `Falta escolher ${plural(limite - tem, um, varios)}${onde}` })
    else if (tem > limite) r.push({ passo, texto: `Há ${plural(tem - limite, um, varios)} a mais${onde}` })
  }
  // Com todos os atributos em 5 não há onde usar o aumento.
  const espaco = ATRIBUTOS.reduce((t, a) => t + Math.max(0, 5 - agente.attributes[a]), 0)
  quantos('atributos', usados(s.aumentos), Math.min(x.aumentos.total, espaco), 'aumento de atributo', 'aumentos de atributo')
  quantos('pericias', s.treino.length, x.treino.total, 'perícia para treinar', 'perícias para treinar')
  const depois = s.de >= 35 ? '' : ' no NEX 35%'
  quantos('pericias', s.grau35.length, x.grau35.total, 'perícia', 'perícias', ` para subir de grau${depois}`)
  quantos('pericias', s.grau70.length, x.grau70.total, 'perícia', 'perícias', ` para subir de grau${s.de >= 70 ? '' : ' no NEX 70%'}`)
  if (x.escolherTrilha) r.push({ passo: 'poderes', texto: 'Escolher a trilha' })
  if (x.escolherAfinidade && !s.afinidade) r.push({ passo: 'poderes', texto: 'Escolher um elemento para a afinidade, ou ficar sem' })
  for (const v of x.vagas) {
    const p = poderPorId(s.poderes[v.chave] ?? '')
    if (!p) r.push({ passo: 'poderes', texto: `Escolher: ${v.titulo}${v.chave.startsWith('antes') ? '' : `, NEX ${v.nex}%`}` })
    else if (requisitoDaVaga(agente, s, p, v) === 'falta') r.push({ passo: 'poderes', texto: `${p.nome} pede ${p.requisitos}` })
  }
  quantos('poderes', s.rituais.length, x.rituais.total, 'ritual', 'rituais')
  for (const e of escolhasDaSubida(agente, s)) {
    const n = faltamEscolher(e, s.aprendidos)
    if (n) r.push({ passo: 'poderes', texto: `Escolher o que ${e.nome} ensina${n > 1 ? `: faltam ${n}` : ''}` })
  }
  for (const c of circulosPassados(s, x)) r.push({ passo: 'poderes', texto: `Há rituais de ${c}º círculo ou maior a mais para o NEX` })
  return r
}

/** O que as habilidades deixam aprender com o nível novo. */
export const escolhasDaSubida = (agente: Agente, s: Subida) => escolhasAbertas(passarDeNivel(agente, { ...s, aprendidos: {} }), agente)

/** O que o site não faz sozinho e a pessoa precisa lembrar. */
export function lembretesDaSubida(s: Subida): string[] {
  const r: string[] = []
  const daTrilha = [10, 40, 65, 99].filter((n) => cruza(s, n))
  if (s.trilha === TRILHA_DE_FORA && daTrilha.length)
    r.push(`A sua trilha não está no catálogo: adicione na parte Poderes da ficha o que ela dá no NEX ${daTrilha.map((n) => `${n}%`).join(' e ')}.`)
  if (s.classe === 'Holista' && [25, 55, 85].some((n) => cruza(s, n)))
    r.push('Expansão de Repertório: escolha mais um atributo na parte Perícias da ficha.')
  return r
}

// ---------- Ficha com o nível novo ----------

/** Soma as escolhas à ficha. `descricao`: texto do catálogo guardado na conta. */
export function passarDeNivel(agente: Agente, escolhas: Subida, descricao: (id: string) => string = () => ''): Agente {
  const s = arrumarSubida(agente, escolhas)
  const x = situacaoDe(agente, s)
  const novo = structuredClone(agente)

  // Antes de subir o treino: o que o poder treinou não vira +2.
  anotarTreinos(novo)
  novo.nex = s.para
  novo.info.classCalc = s.classe
  if (!novo.info.class.trim()) novo.info.class = s.classe
  if (s.trilha && s.trilha !== TRILHA_DE_FORA && s.trilha !== trilhaDaFicha(agente, s.classe)) novo.info.track = s.trilha
  novo.attributes = x.atributos
  for (const p of CHAVES_PERICIAS) novo.skills[p].training = treinoNovo(agente, s, p)
  if (s.afinidade && s.afinidade !== agente.affinity) {
    novo.affinity = s.afinidade
    novo.theme = temaDaAfinidade(s.afinidade) ?? novo.theme
  }

  for (const h of novo.abilities)
    if (reconhecer(h, s.classe)?.id === 'dedicacao')
      for (const a of h.automation) if (a.target === 'pe.max' && !a.perNex && a.flat === peDaDedicacao(agente.nex)) a.flat = peDaDedicacao(s.para)
  for (const r of x.recebidos)
    if (!s.recusados.includes(r.poder.id)) novo.abilities.push(habilidadeEscolhida(s.classe, s.para, r, descricao(r.poder.id)))
  for (const v of x.vagas) {
    const poder = poderPorId(s.poderes[v.chave] ?? '')
    if (!poder) continue
    const h = habilidadeEscolhida(s.classe, s.para, { poder, motivo: '', vaga: v.chave }, descricao(poder.id))
    if (ehSegundaVez(agente, s, v, poder)) {
      // A segunda vez dá só o efeito de afinidade, sem repetir o bônus do poder.
      h.title += ' (Afinidade)'
      h.automation = h.automation.slice(poder.automacao?.length ?? 0)
    }
    novo.abilities.push(h)
  }
  for (const id of s.rituais) novo.rituals.list.push({ ...ritualDoCatalogo(ritualPorId(id)!), description: descricao(id) })
  const novas = novo.abilities.filter((h) => !agente.abilities.some((x) => x.id === h.id))
  // O ritual de Aprender Ritual já está na conta dos rituais deste passo a passo.
  for (const h of novas) if (h.catalogId === 'aprender-ritual') h.learned = ['']
  aprenderFixos(novo, novas, descricao)
  aplicarEscolhas(novo, escolhasAbertas(novo, agente), s.aprendidos, descricao)

  anotarTreinos(novo)
  ajustarNumeros(agente, novo)
  return novo
}

/**
 * Números digitados à mão (as fichas do C.R.I.S. têm muitos) sobem o mesmo tanto que a conta das regras.
 * Quando o resultado é igual ao da conta, o número volta a ser automático.
 */
export function ajustarNumeros(
  agente: Agente,
  novo: Agente,
  // Com a classe de agora nos dois lados, a diferença é só o que o nível deu.
  antes = calcular({ ...agente, info: { ...agente.info, classCalc: novo.info.classCalc } }),
) {
  const somar = (valor: number | null, de: number, para: number) => (valor === null || valor + para - de === para ? null : valor + para - de)
  novo.peLimitOverride = somar(agente.peLimitOverride, antes.nivel, nivelDoNex(novo.nex))
  let depois = calcular(novo)
  // Dedicação sem a conta na habilidade (fichas do C.R.I.S.): o que ela dá está no número digitado.
  const dedicacao = agente.abilities.find((h) => reconhecer(h, novo.info.classCalc)?.id === 'dedicacao')
  const peDeFora = dedicacao && !dedicacao.automation.some((a) => a.target === 'pe.max') ? peDaDedicacao(novo.nex) - peDaDedicacao(agente.nex) : 0
  for (const r of ['pv', 'san', 'pe'] as const) novo.resources[r].maxOverride = somar(agente.resources[r].maxOverride, antes[r].calculado, depois[r].calculado)
  if (agente.resources.pe.maxOverride !== null && peDeFora) novo.resources.pe.maxOverride = (novo.resources.pe.maxOverride ?? depois.pe.calculado) + peDeFora
  novo.defense.blockOverride = somar(agente.defense.blockOverride, antes.bloqueioCalculado, depois.bloqueioCalculado)
  novo.defense.evadeOverride = somar(agente.defense.evadeOverride, antes.esquivaCalculada, depois.esquivaCalculada)
  novo.rituals.dt = somar(agente.rituals.dt, antes.dtRituaisCalculada, depois.dtRituaisCalculada)
  novo.inventory.maxLoadOverride = somar(agente.inventory.maxLoadOverride, cargaMaxima(agente.attributes.FOR), cargaMaxima(novo.attributes.FOR))
  // A Determinação parte dos máximos de Sanidade e Esforço em uso, já ajustados.
  depois = calcular(novo)
  novo.resources.pd.maxOverride = somar(agente.resources.pd.maxOverride, antes.pd.calculado, depois.pd.calculado)
  depois = calcular(novo)

  // O que o máximo ganhou entra também no atual.
  const original = calcular(agente)
  for (const r of ['pv', 'san', 'pe', 'pd'] as const) {
    if (r === 'pd' && !agente.optionalRules.determination) continue
    const ganho = depois[r].max - original[r].max
    const atual = agente.resources[r].current
    novo.resources[r].current = ganho >= 0 ? atual + ganho : Math.min(atual, Math.max(0, depois[r].max))
  }
}
