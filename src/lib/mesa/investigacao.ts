// Cena de investigação (Livro de Regras, p. 80 e 81): a urgência dá as rodadas, e em cada uma cada personagem
// procura pistas, facilita, ajuda ou faz outra coisa. Puro, testado no Vitest.

export const URGENCIAS = [
  { nome: 'Muito baixa', rodadas: 6 },
  { nome: 'Baixa', rodadas: 5 },
  { nome: 'Média', rodadas: 4 },
  { nome: 'Alta', rodadas: 3 },
  { nome: 'Muito alta', rodadas: 2 },
] as const

export const ACOES = [
  { chave: 'procurar', nome: 'Procurar pistas', explica: 'Escolha uma perícia e diga como a usa.' },
  { chave: 'facilitar', nome: 'Facilitar', explica: 'Se passar, cada aliado ganha +2 no próximo teste de procurar pistas.' },
  { chave: 'ajudar', nome: 'Ajudar alguém', explica: 'Teste contra DT 10: se passar, a pessoa ganha +1, e mais +1 a cada 10 pontos.' },
  { chave: 'outra', nome: 'Outra coisa', explica: 'Uma habilidade, um item ou uma ideia. O mestre diz o que acontece.' },
] as const
export type TipoAcao = (typeof ACOES)[number]['chave']
export const TIPOS_ACAO = ACOES.map((a) => a.chave) as unknown as [TipoAcao, ...TipoAcao[]]
export const nomeDaAcao = (tipo: TipoAcao) => ACOES.find((a) => a.chave === tipo)!.nome

export const DT_AJUDAR = 10
export const BONUS_FACILITAR = 2
/** Com a regra opcional, cada tantas falhas em procurar pistas tiram uma rodada. */
export const FALHAS_POR_RODADA = 3
export const LETRAS_COMO = 300

export interface AcaoInvestigacao {
  id: string
  ficha: string
  nome: string
  tipo: TipoAcao
  /** '' = sem perícia. */
  pericia: string
  /** O que a pessoa descreveu. */
  como: string
  /** Em `ajudar`, a ficha de quem é ajudado. */
  alvo: string | null
}

export interface FeitoInvestigacao extends AcaoInvestigacao {
  rodada: number
  /** Null = sem teste. */
  total: number | null
  passou: boolean | null
}

export interface Investigacao {
  id: string
  nome: string
  /** O que acontece quando o tempo acaba; só o mestre lê. */
  evento: string
  rodadas: number
  rodada: number
  /** Regra opcional das três falhas. */
  tresFalhas: boolean
  falhas: number
  quem: { ficha: string; nome: string }[]
  /** Quantas ações cada ficha ainda tem nesta rodada. */
  acoes: Record<string, number>
  /** Fichas com o +2 de facilitar à espera do próximo teste. */
  facilitado: string[]
  /** Bônus de ajuda à espera do próximo teste. */
  ajuda: Record<string, number>
  /** Ações à espera do mestre. */
  pedidos: AcaoInvestigacao[]
  feitos: FeitoInvestigacao[]
}

export function novaInvestigacao(dados: Pick<Investigacao, 'id' | 'nome' | 'evento' | 'rodadas' | 'tresFalhas' | 'quem'>): Investigacao {
  return { ...dados, rodada: 1, falhas: 0, acoes: Object.fromEntries(dados.quem.map((q) => [q.ficha, 1])), facilitado: [], ajuda: {}, pedidos: [], feitos: [] }
}

/** Rodadas disponíveis, já sem as que as falhas tiraram. */
export const rodadasDisponiveis = (i: Pick<Investigacao, 'rodadas' | 'falhas' | 'tresFalhas'>) => Math.max(1, i.rodadas - (i.tresFalhas ? Math.floor(i.falhas / FALHAS_POR_RODADA) : 0))

/** O tempo acabou: a rodada de agora já passou do que havia. */
export const acabou = (i: Investigacao) => i.rodada > rodadasDisponiveis(i)
export const todosAgiram = (i: Investigacao) => !i.pedidos.length && i.quem.every((q) => !i.acoes[q.ficha])
export const podeAgir = (i: Investigacao, ficha: string) => !acabou(i) && (i.acoes[ficha] ?? 0) > i.pedidos.filter((p) => p.ficha === ficha).length

/** A pessoa escolheu o que fazer; fica à espera do mestre. */
export function pedirAcao(i: Investigacao, acao: AcaoInvestigacao): boolean {
  if (!podeAgir(i, acao.ficha) || (acao.tipo !== 'outra' && !acao.pericia)) return false
  if (acao.tipo === 'ajudar' && (acao.alvo === acao.ficha || !i.quem.some((q) => q.ficha === acao.alvo))) return false
  i.pedidos.push(acao)
  return true
}

/** O que soma ao teste desta ação. Só o teste de procurar pistas usa o que os outros prepararam. */
export function bonusDaAcao(i: Investigacao, a: Pick<AcaoInvestigacao, 'ficha' | 'tipo'>): number {
  return a.tipo === 'procurar' ? (i.facilitado.includes(a.ficha) ? BONUS_FACILITAR : 0) + (i.ajuda[a.ficha] ?? 0) : 0
}

export const bonusDaAjuda = (total: number) => (total >= DT_AJUDAR ? 1 + Math.floor((total - DT_AJUDAR) / 10) : 0)

/** O mestre resolveu a ação: gasta a vez da pessoa e aplica o que ela conseguiu. */
export function resolverAcao(i: Investigacao, id: string, r: { total: number | null; passou: boolean | null }) {
  const a = i.pedidos.find((p) => p.id === id)
  if (!a) return
  i.pedidos = i.pedidos.filter((p) => p !== a)
  i.acoes[a.ficha] = Math.max(0, (i.acoes[a.ficha] ?? 0) - 1)
  i.feitos.push({ ...a, ...r, rodada: i.rodada })
  if (a.tipo === 'procurar') {
    if (r.total !== null) {
      i.facilitado = i.facilitado.filter((f) => f !== a.ficha)
      delete i.ajuda[a.ficha]
    }
    // Ideia sem chance não é teste: gasta a ação, mas não conta como falha.
    if (r.total !== null && r.passou === false) i.falhas++
  } else if (a.tipo === 'facilitar' && r.passou) i.facilitado = i.quem.map((q) => q.ficha).filter((f) => f !== a.ficha || i.facilitado.includes(f))
  else if (a.tipo === 'ajudar' && r.passou && a.alvo) i.ajuda[a.alvo] = (i.ajuda[a.alvo] ?? 0) + Math.max(1, bonusDaAjuda(r.total ?? DT_AJUDAR))
}

/** O mestre devolve a ação para a pessoa escolher outra. */
export function devolverAcao(i: Investigacao, id: string) {
  i.pedidos = i.pedidos.filter((p) => p.id !== id)
}

/** Investigador, por exemplo, pode pagar para agir de novo. */
export function maisUmaAcao(i: Investigacao, ficha: string) {
  i.acoes[ficha] = (i.acoes[ficha] ?? 0) + 1
}

export function proximaRodada(i: Investigacao) {
  i.rodada++
  i.pedidos = []
  i.acoes = Object.fromEntries(i.quem.map((q) => [q.ficha, 1]))
}
