// Cena de investigação (Livro de Regras, p. 80 e 81): a urgência dá as rodadas, e em cada uma cada personagem
// procura pistas, facilita, ajuda ou faz outra coisa. Com o Sobrevivendo ao Horror (p. 81 a 83), três ações a mais
// e eventos no começo da rodada. Puro, testado no Vitest.

import { CAUSALIDADE_SEMPRE, poderDoSentido, usou, type PoderDaCena, type Sorteio, type UsosDaCena } from './poderesDeCena'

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
  { chave: 'obstinada', nome: 'Busca obstinada', explica: 'Procurar pistas com +1d20, mas perde 1d4 de Sanidade por vez que já usou, contando esta.', horror: true },
  { chave: 'recapitular', nome: 'Recapitular', explica: 'Conte em voz alta o que o grupo já sabe. Intelecto, DT 15: se passar, uma pista nova. Só funciona uma vez.', horror: true },
  { chave: 'compartilhar', nome: 'Compartilhar', explica: 'Explique uma pista a alguém, que testa Intelecto, DT 15: se passar, o mestre diz o que importa nela. Só funciona uma vez.', horror: true },
  { chave: 'resolver', nome: 'Cuidar do imprevisto', explica: 'Gasta a ação para resolver o que surgiu.', horror: true },
  { chave: 'outra', nome: 'Outra coisa', explica: 'Uma habilidade, um item ou uma ideia. O mestre diz o que acontece.' },
] as const satisfies readonly { chave: string; nome: string; explica: string; horror?: boolean }[]
export type TipoAcao = (typeof ACOES)[number]['chave']
export const TIPOS_ACAO = ACOES.map((a) => a.chave) as unknown as [TipoAcao, ...TipoAcao[]]
export const nomeDaAcao = (tipo: TipoAcao) => ACOES.find((a) => a.chave === tipo)!.nome

export const DT_AJUDAR = 10
export const DT_INTELECTO = 15
export const DT_COMPLICACAO = 20
/** Testadas com Intelecto, sem perícia. */
export const COM_INTELECTO: TipoAcao[] = ['recapitular', 'compartilhar']
const COM_ALVO: TipoAcao[] = ['ajudar', 'compartilhar']
export const temAlvo = (t: TipoAcao) => COM_ALVO.includes(t)
export const procura = (t: TipoAcao) => t === 'procurar' || t === 'obstinada'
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
  /** Em `ajudar` e `compartilhar`, a ficha da outra pessoa. */
  alvo: string | null
  /** Junta a habilidade que vale nesta ação (`poderJunto`). */
  poder?: boolean
}

/** Um evento do Sobrevivendo ao Horror em curso. */
export interface Imprevisto {
  /** O número na tabela. */
  d: number
  nome: string
  texto: string
  /** A quem aconteceu, e o atributo ferido. */
  ficha?: string
  atributo?: string
  /** Já rolado por todos, ou já resolvido. */
  feito: boolean
  /** Em que rodada surgiu. */
  rodada?: number
  /** O que deu o teste de todos. */
  resultado?: string
}

export interface FeitoInvestigacao extends AcaoInvestigacao {
  rodada: number
  /** Null = sem teste. */
  total: number | null
  passou: boolean | null
  /** O que mais custou ou aconteceu. */
  nota?: string
}

export interface Investigacao extends UsosDaCena {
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
  /** Com as ações e os eventos do Sobrevivendo ao Horror. */
  horror?: boolean
  imprevistos?: Imprevisto[]
  /** Números que já saíram: cada evento só acontece uma vez. */
  sairam?: number[]
  /** A rodada em que já se sorteou. */
  sorteada?: number
  /** Fichas que já acharam alguma pista. */
  acharam?: string[]
  /** Quem deu uma rodada a mais (Método Investigativo). */
  metodo?: string
}

export function novaInvestigacao(dados: Pick<Investigacao, 'id' | 'nome' | 'evento' | 'rodadas' | 'tresFalhas' | 'quem' | 'horror' | 'metodo'>): Investigacao {
  return { ...dados, rodadas: dados.rodadas + (dados.metodo ? 1 : 0), rodada: 1, falhas: 0, acoes: Object.fromEntries(dados.quem.map((q) => [q.ficha, 1])), facilitado: [], ajuda: {}, pedidos: [], feitos: [] }
}

/** Rodadas disponíveis, já sem as que as falhas tiraram. */
export const rodadasDisponiveis = (i: Pick<Investigacao, 'rodadas' | 'falhas' | 'tresFalhas'>) => Math.max(1, i.rodadas - (i.tresFalhas ? Math.floor(i.falhas / FALHAS_POR_RODADA) : 0))

/** O tempo acabou: a rodada de agora já passou do que havia. */
export const acabou = (i: Investigacao) => i.rodada > rodadasDisponiveis(i)
export const todosAgiram = (i: Investigacao) => !i.pedidos.length && i.quem.every((q) => !i.acoes[q.ficha])
export const podeAgir = (i: Investigacao, ficha: string) => !acabou(i) && (i.acoes[ficha] ?? 0) > i.pedidos.filter((p) => p.ficha === ficha).length

/** O que pede que alguém gaste a ação para resolver. */
export const aResolver = (i: Pick<Investigacao, 'imprevistos'>) => i.imprevistos?.find((x) => (x.d === 3 || x.d === 11) && !x.feito) ?? null

/** As ações que esta cena oferece agora. */
export function acoesDaInvestigacao(i: Investigacao): TipoAcao[] {
  const ja = (t: TipoAcao) => i.feitos.some((f) => f.tipo === t && f.passou)
  const outros = i.quem.length > 1
  return ACOES.map((a) => a.chave).filter((c) => {
    if (c === 'ajudar') return outros
    if (c === 'resolver') return !!aResolver(i)
    if (c === 'obstinada') return !!i.horror
    if (c === 'recapitular') return !!i.horror && !ja(c)
    if (c === 'compartilhar') return !!i.horror && outros && !ja(c)
    return true
  })
}

/** Sem perícia: a ideia solta, o que é de Intelecto e a interrupção, que só pede a ação. */
export const pedePericia = (i: Pick<Investigacao, 'imprevistos'>, t: TipoAcao) => t !== 'outra' && !COM_INTELECTO.includes(t) && !(t === 'resolver' && aResolver(i)?.d === 3)

/** A pessoa escolheu o que fazer; fica à espera do mestre. */
export function pedirAcao(i: Investigacao, acao: AcaoInvestigacao): boolean {
  if (!podeAgir(i, acao.ficha) || !acoesDaInvestigacao(i).includes(acao.tipo) || (pedePericia(i, acao.tipo) && !acao.pericia)) return false
  if (temAlvo(acao.tipo) && (acao.alvo === acao.ficha || !i.quem.some((q) => q.ficha === acao.alvo))) return false
  i.pedidos.push(acao)
  return true
}

/** O que soma ao teste desta ação. Só o teste de procurar pistas usa o que os outros prepararam. */
export function bonusDaAcao(i: Investigacao, a: Pick<AcaoInvestigacao, 'ficha' | 'tipo'>): number {
  return procura(a.tipo) ? (i.facilitado.includes(a.ficha) ? BONUS_FACILITAR : 0) + (i.ajuda[a.ficha] ?? 0) : 0
}

/** O que os eventos em curso e a própria ação mudam no teste desta ficha. */
export function ajusteDaAcao(i: Investigacao, ficha: string, tipo: TipoAcao, atributo: string): { dados: number; soma: number; motivos: string[] } {
  const r = { dados: tipo === 'obstinada' ? 1 : 0, soma: 0, motivos: [] as string[] }
  for (const x of i.imprevistos ?? []) {
    if (x.d === 9 && x.ficha === ficha) (r.dados--, r.motivos.push('distração: −1d20'))
    if (x.d === 11 && !x.feito && tipo !== 'resolver') (r.dados--, r.motivos.push('complicação: −1d20'))
    if (x.d === 10 && x.ficha === ficha && x.atributo === atributo) ((r.soma -= 2), r.motivos.push('ferimento: −2'))
    if (x.d === 12) ((r.soma += 2), r.motivos.push('auxílio: +2'))
  }
  return r
}

/** Causalidade Fortuita: DT 5 menor até achar uma pista; com afinidade, sempre. */
export const descontoDaDt = (i: Investigacao, a: Pick<AcaoInvestigacao, 'ficha' | 'tipo'>, jeitos: string[]) => (procura(a.tipo) && jeitos.includes('causalidade fortuita') && (jeitos.includes(CAUSALIDADE_SEMPRE) || !i.acharam?.includes(a.ficha)) ? 5 : 0)

export const bonusDaAjuda = (total: number) => (total >= DT_AJUDAR ? 1 + Math.floor((total - DT_AJUDAR) / 10) : 0)

/** O mestre resolveu a ação: gasta a vez da pessoa e aplica o que ela conseguiu. */
export function resolverAcao(i: Investigacao, id: string, r: { total: number | null; passou: boolean | null; nota?: string }) {
  const a = i.pedidos.find((p) => p.id === id)
  if (!a) return
  i.pedidos = i.pedidos.filter((p) => p !== a)
  i.acoes[a.ficha] = Math.max(0, (i.acoes[a.ficha] ?? 0) - 1)
  i.feitos.push({ ...a, ...r, rodada: i.rodada })
  if (procura(a.tipo)) {
    if (r.passou) i.acharam = [...new Set([...(i.acharam ?? []), a.ficha])]
    if (r.total !== null) {
      i.facilitado = i.facilitado.filter((f) => f !== a.ficha)
      delete i.ajuda[a.ficha]
    }
    // Ideia sem chance não é teste: gasta a ação, mas não conta como falha.
    if (r.total !== null && r.passou === false) i.falhas++
  } else if (a.tipo === 'resolver') {
    const x = aResolver(i)
    if (x && r.passou !== false) x.feito = true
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
  // Ninguém cuidou da interrupção: o tempo encurta.
  if (i.imprevistos?.some((x) => x.d === 3 && !x.feito)) i.rodadas--
  i.imprevistos = i.imprevistos?.filter((x) => x.d === 4 || x.d === 10 || (x.d === 11 && !x.feito))
  i.rodada++
  i.pedidos = []
  i.acoes = Object.fromEntries(i.quem.map((q) => [q.ficha, 1]))
}

// ---------- Eventos (Sobrevivendo ao Horror, p. 82) ----------

const ATRIBUTOS_FERIDOS = ['AGI', 'FOR', 'INT', 'PRE', 'VIG']
const SEM_EVENTO: Imprevisto = { d: 7, nome: 'Sem evento', texto: 'Nada acontece.', feito: true }

/** O que este sorteio traz agora. Repetido, ou de 6 a 8, nada. */
export function qualImprevisto(i: Investigacao, s: Sorteio): Imprevisto {
  if (i.sairam?.includes(s.d)) return SEM_EVENTO
  const q = i.quem[Math.min(i.quem.length - 1, Math.floor(s.quem * i.quem.length))]
  const e = (nome: string, texto: string, mais: Partial<Imprevisto> = {}): Imprevisto => ({ d: s.d, nome, texto, feito: false, ...mais })
  switch (s.d) {
    case 2: return e('Indício traumático', 'Algo horrível, sem pista nenhuma. Todos testam Presença, DT 15: quem falha perde uma ação no próximo interlúdio.')
    case 3: return e('Atenção inesperada', 'Alguém precisa gastar a ação para lidar com a interrupção. Se ninguém cuidar disso, há uma rodada a menos.')
    case 4: return e('Lembrança opressiva', 'Até o fim da cena, quem falha num teste de investigação perde 1 PE.')
    case 5: return e('Momento de tensão', 'Um susto: 1d4 de dano mental em cada um. Vontade, DT 15, evita.')
    case 9: return e('Distração', `${q.nome} se distrai com algo falso: −1d20 nos testes desta rodada.`, { ficha: q.ficha })
    case 10: {
      const atributo = ATRIBUTOS_FERIDOS[Math.min(4, Math.floor(s.onde * 5))]
      return e('Ferimento', `${q.nome} se machuca: −2 nos testes de ${atributo}. Passa com Medicina, DT 20, ou uma noite de sono.`, { ficha: q.ficha, atributo })
    }
    case 11: return e('Complicação', 'Todos ficam com −1d20 até alguém gastar a ação e passar num teste, DT 20, da perícia que o mestre aceitar.')
    case 12: return e('Auxílio inesperado', 'Uma informação útil: +2 nos testes de investigação desta rodada.')
    default: return SEM_EVENTO
  }
}

/** O sorteio aconteceu. `extra`: a mais, sem contar como o da rodada. */
export function surgir(i: Investigacao, s: Sorteio, extra = false): Imprevisto {
  const x = qualImprevisto(i, s)
  if (!extra) i.sorteada = i.rodada
  i.imprevistos = [...(i.imprevistos ?? []), { ...x, rodada: i.rodada }]
  if (x !== SEM_EVENTO) i.sairam = [...(i.sairam ?? []), x.d]
  return x
}

/** Eventos que o Método Investigativo ainda pode trocar por nada. */
export const aAnular = (i: Investigacao) => i.imprevistos?.findLast((x) => x.d !== 7 && !x.feito && x.rodada === i.rodada) ?? null

/** As habilidades que esta ficha pode usar agora, por botões. */
export function poderesDaInvestigacao(i: Investigacao, ficha: string, jeitos: string[]): PoderDaCena[] {
  const lista: PoderDaCena[] = []
  const tem = (n: string) => jeitos.includes(n)
  const fim = acabou(i)
  if (!fim && tem('pensamento agil') && !usou(i, ficha, 'pensamento agil', i.rodada)) lista.push({ chave: 'pensamento agil', nome: 'Pensamento Ágil', custo: 2, dica: 'Mais uma ação nesta rodada, para procurar pistas.' })
  if (!fim && tem('guiado pelo paranormal') && !usou(i, ficha, 'guiado pelo paranormal')) lista.push({ chave: 'guiado pelo paranormal', nome: 'Guiado pelo Paranormal', custo: 2, dica: 'Mais uma ação de investigação. Uma vez por cena.' })
  if (!fim && tem('uma ultima olhada') && !usou(i, ficha, 'uma ultima olhada') && i.rodada === rodadasDisponiveis(i)) lista.push({ chave: 'uma ultima olhada', nome: 'Uma Última Olhada', custo: 2, dica: 'Uma rodada a mais para o grupo. Uma vez por cena.' })
  if (!fim && tem('metodo investigativo') && aAnular(i)) lista.push({ chave: 'metodo investigativo', nome: 'Método Investigativo', custo: 2 + 2 * usou(i, ficha, 'metodo investigativo'), dica: `${aAnular(i)!.nome} vira nada. Cada uso na cena custa 2 a mais.` })
  // Só adianta com os eventos do suplemento.
  return i.horror && !fim ? [...lista, ...poderDoSentido(i, ficha, jeitos)] : lista
}
