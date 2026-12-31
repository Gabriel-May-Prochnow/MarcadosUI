// Cena de furtividade (Sobrevivendo ao Horror, p. 92 e 93): cada personagem tem uma visibilidade, que as ações
// e o acaso mudam; no fim da rodada, quem está à mostra é visto. Puro, testado no Vitest.

import type { UsosDaCena } from './poderesDeCena'

/** No fim da rodada, quem chega nisto é visto. */
export const VISTO = 3
/** Com a visibilidade do grupo, a soma que entrega todos os que já têm alguma. */
export const VISTO_DO_GRUPO = 5
export const DT_FURTIVIDADE = 15

export const ACOES_FURTIVAS = [
  { chave: 'comum', nome: 'Ação comum', explica: 'Andar, conversar, procurar algo. Visibilidade +1.' },
  { chave: 'discreta', nome: 'Ação discreta', explica: 'O mesmo com cuidado: metade do deslocamento e −1d20 nos testes. Visibilidade igual.' },
  { chave: 'chamativa', nome: 'Ação chamativa', explica: 'Correr, atacar, conjurar. Visibilidade +2.' },
  { chave: 'esconder', nome: 'Esconder-se', explica: 'Só se esconder, com Furtividade. Se passar, visibilidade −1.' },
  { chave: 'distrair', nome: 'Distrair', explica: 'Enganação. Se passar, −1 em você ou num aliado; se falhar, +1 em você. Uma vez por rodada, e a cada uso a DT sobe 5.' },
  { chave: 'chamar', nome: 'Chamar atenção', explica: 'Visibilidade +2 em você e −1 num aliado.' },
] as const
export type AcaoFurtiva = (typeof ACOES_FURTIVAS)[number]['chave']
export const TIPOS_FURTIVAS = ACOES_FURTIVAS.map((a) => a.chave) as unknown as [AcaoFurtiva, ...AcaoFurtiva[]]
export const nomeDaFurtiva = (c: AcaoFurtiva) => ACOES_FURTIVAS.find((a) => a.chave === c)!.nome
/** A perícia da ação; '' = sem teste. */
export const periciaDaFurtiva = (c: AcaoFurtiva) => (c === 'esconder' ? 'furtividade' : c === 'distrair' ? 'enganacao' : '')

export interface Escondido {
  ficha: string
  nome: string
  visibilidade: number
  agiu: boolean
  visto: boolean
}

export interface FeitoFurtivo {
  id: string
  rodada: number
  nome: string
  texto: string
  total: number | null
  passou: boolean | null
}

export interface Furtividade extends UsosDaCena {
  tipo: 'furtividade'
  id: string
  nome: string
  dt: number
  /** Conta também a soma do grupo. */
  grupo: boolean
  rodada: number
  /** Distrações já feitas na cena, e se já houve uma nesta rodada. */
  distracoes: number
  distraiu: boolean
  /** O que o algoz fez nesta rodada; '' = ainda não rolou. */
  evento: string
  /** Quem está cara a cara com o algoz (evento 1 e 2). */
  perto: string | null
  quem: Escondido[]
  feitos: FeitoFurtivo[]
}

export function novaFurtividade(d: Pick<Furtividade, 'id' | 'nome' | 'dt' | 'grupo'> & { quem: { ficha: string; nome: string; visibilidade?: number }[] }): Furtividade {
  return { ...d, tipo: 'furtividade', rodada: 1, distracoes: 0, distraiu: false, evento: '', perto: null, quem: d.quem.map((q) => ({ ...q, visibilidade: q.visibilidade ?? 0, agiu: false, visto: false })), feitos: [] }
}

/** Muito Sorrateiro tira 1d4 no começo; Atacar das Sombras, 1. */
export const visibilidadeInicial = (jeitos: string[], d4: () => number) => 0 - (jeitos.includes('muito sorrateiro') ? d4() : 0) - (jeitos.includes('atacar das sombras') ? 1 : 0)

/** Só fica abaixo de zero quem já começou assim. */
export const somarVisibilidade = (f: Furtividade, ficha: string, soma: number) => {
  const q = f.quem.find((x) => x.ficha === ficha)
  if (q) q.visibilidade = Math.max(Math.min(0, q.visibilidade), Math.min(99, q.visibilidade + soma))
}
export const doGrupo = (f: Pick<Furtividade, 'quem'>) => f.quem.reduce((s, q) => s + q.visibilidade, 0)
export const dtDaFurtiva = (f: Furtividade, acao: AcaoFurtiva) => f.dt + (acao === 'distrair' ? 5 * f.distracoes : 0)

export function podeAgirFurtivo(f: Furtividade, ficha: string, acao?: AcaoFurtiva, alvo?: string | null): boolean {
  const eu = f.quem.find((q) => q.ficha === ficha)
  if (!eu || eu.agiu || eu.visto) return false
  if (acao === 'distrair') return !f.distraiu && f.quem.some((q) => q.ficha === alvo)
  if (acao === 'chamar') return alvo !== ficha && f.quem.some((q) => q.ficha === alvo)
  return true
}

/** A ação aconteceu; `passou` só conta nas que têm teste. */
export function agirFurtivo(f: Furtividade, ficha: string, acao: AcaoFurtiva, alvo: string | null, { esconde = 1, todos = false, ...r }: { id: string; total: number | null; passou: boolean | null; /** Quanto esconder-se tira. */ esconde?: number; /** Chamar atenção tira 2 de todos os outros. */ todos?: boolean }) {
  const eu = f.quem.find((q) => q.ficha === ficha)
  if (!eu) return
  eu.agiu = true
  const outro = f.quem.find((q) => q.ficha === alvo)
  if (acao === 'comum') somarVisibilidade(f, ficha, 1)
  else if (acao === 'chamativa') somarVisibilidade(f, ficha, 2)
  else if (acao === 'esconder') r.passou && somarVisibilidade(f, ficha, -esconde)
  else if (acao === 'distrair') {
    f.distracoes++
    f.distraiu = true
    if (r.passou) somarVisibilidade(f, alvo ?? ficha, -1)
    else somarVisibilidade(f, ficha, 1)
  } else if (acao === 'chamar') {
    somarVisibilidade(f, ficha, 2)
    if (todos) for (const q of f.quem) q !== eu && !q.visto && somarVisibilidade(f, q.ficha, -2)
    else if (outro) somarVisibilidade(f, outro.ficha, -1)
  }
  f.feitos.push({ ...r, rodada: f.rodada, nome: eu.nome, texto: `${nomeDaFurtiva(acao).toLowerCase()}${todos ? ' (todos os outros: −2)' : outro && outro !== eu ? ` (${outro.nome})` : ''}` })
}

/** O que o algoz faz com este d20. `sorte`: de 0 a 1, quem ele encontra. */
export function eventoFurtivo(f: Furtividade, d: number, sorte: number) {
  const aqui = f.quem.filter((q) => !q.visto)
  const q = aqui[Math.min(aqui.length - 1, Math.floor(sorte * aqui.length))]
  f.perto = null
  if (!q) return
  const todos = (n: number) => aqui.forEach((x) => somarVisibilidade(f, x.ficha, n))
  if (d <= 2) {
    f.perto = q.ficha
    f.evento = `O algoz chega muito perto de ${q.nome}: só ficando imóvel e em silêncio, com 1d6 de dano mental, não é descoberto.`
  } else if (d <= 5) (todos(2), (f.evento = 'O algoz vasculha tudo: +2 para todos.'))
  else if (d <= 8) (somarVisibilidade(f, q.ficha, 2), (f.evento = `O algoz salta na direção de ${q.nome}: +2.`))
  else if (d <= 15) (todos(1), (f.evento = 'O algoz continua a procurar: +1 para todos.'))
  else if (d <= 17) (somarVisibilidade(f, q.ficha, 1), (f.evento = `O algoz avança para o lado de ${q.nome}: +1.`))
  else if (d <= 19) f.evento = 'O algoz para por um momento. Nada muda.'
  else (somarVisibilidade(f, q.ficha, -1), (f.evento = `O algoz se distrai longe de ${q.nome}: −1.`))
}

/** Fim da rodada: marca quem foi visto e devolve os novos. */
export function fecharFurtiva(f: Furtividade): Escondido[] {
  const todos = f.grupo && doGrupo(f) >= VISTO_DO_GRUPO
  const vistos = f.quem.filter((q) => !q.visto && (q.visibilidade >= VISTO || (todos && q.visibilidade > 0)))
  for (const q of vistos) q.visto = true
  for (const q of f.quem) q.agiu = false
  f.rodada++
  f.distraiu = false
  f.evento = ''
  f.perto = null
  return vistos
}
