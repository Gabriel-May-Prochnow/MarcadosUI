// Testes de perícia que o mestre pede aos personagens: um só para cada um, ou um teste estendido em grupo
// (Livro de Regras, p. 76 e 77). Puro, testado no Vitest; quem rola é o navegador do mestre, pela ficha.

import { PERICIAS } from '../regras'

/** Acabou em falha total ao chegar nestas falhas, antes dos sucessos pedidos. */
export const FALHAS_DO_ESTENDIDO = 3
/** Sucessos exigidos em cada complexidade. */
export const COMPLEXIDADES = [
  { nome: 'Baixa', sucessos: 3 },
  { nome: 'Média', sucessos: 5 },
  { nome: 'Alta', sucessos: 7 },
] as const
/** DTs mais usadas, para escolher num toque. */
export const DTS = [10, 15, 20, 25, 30] as const

export interface JogadaTeste {
  ficha: string
  pericia: string
  total: number
  /** Null = sem DT: o mestre decide pelo número. */
  passou: boolean | null
}

export interface PedidoTeste {
  id: string
  /** O que está em jogo ("Ouvir atrás da porta"). */
  motivo: string
  /** '' = cada um escolhe a sua. */
  pericia: string
  dt: number | null
  /** Os jogadores veem a DT e se passaram. */
  verDt: boolean
  /** Dados a mais (circunstância favorável) ou a menos. */
  ajuste: number
  /** Teste estendido: sucessos que o grupo precisa juntar. Null = um teste para cada um. */
  sucessos: number | null
  /** Rolado só para o mestre: os jogadores nem sabem que houve teste. */
  segredo: boolean
  quem: { ficha: string; nome: string }[]
  jogadas: JogadaTeste[]
}

/** 20 no dado passa sempre. */
export function passou(total: number, natural: number, dt: number | null): boolean | null {
  return dt === null ? null : natural === 20 || total >= dt
}

export function placar(p: Pick<PedidoTeste, 'jogadas'>): { sucessos: number; falhas: number } {
  const sucessos = p.jogadas.filter((j) => j.passou).length
  return { sucessos, falhas: p.jogadas.length - sucessos }
}

/** Null = ainda há quem jogue. */
export function fimDoTeste(p: PedidoTeste): 'feito' | 'sucesso' | 'falha' | null {
  if (p.sucessos === null) return p.quem.every((q) => p.jogadas.some((j) => j.ficha === q.ficha)) ? 'feito' : null
  const { sucessos, falhas } = placar(p)
  return sucessos >= p.sucessos ? 'sucesso' : falhas >= FALHAS_DO_ESTENDIDO ? 'falha' : null
}

/** É a hora de esta ficha rolar? No estendido, uma vez por rodada: ninguém joga de novo antes dos outros. */
export function podeRolar(p: PedidoTeste, ficha: string): boolean {
  if (fimDoTeste(p) || !p.quem.some((q) => q.ficha === ficha)) return false
  const vezes = (f: string) => p.jogadas.filter((j) => j.ficha === f).length
  return p.sucessos === null ? !vezes(ficha) : vezes(ficha) === Math.min(...p.quem.map((q) => vezes(q.ficha)))
}

/** Perícias que ainda servem. No estendido aberto, cada uma vale uma vez só para o grupo. */
export function periciasDoTeste(p: PedidoTeste): string[] {
  if (p.pericia) return [p.pericia]
  const usadas = p.sucessos === null ? [] : p.jogadas.map((j) => j.pericia)
  return PERICIAS.map((x) => x.chave).filter((c) => !usadas.includes(c))
}

/** O nome do pedido, para o título do cartão e o registro. */
export const tituloDoTeste = (p: Pick<PedidoTeste, 'motivo' | 'sucessos'>): string => p.motivo || (p.sucessos === null ? 'Teste' : 'Teste em grupo')

/** Tira quem saiu e, no estendido, não deixa a rodada presa em quem não vai jogar. */
export function semFicha(p: PedidoTeste, ficha: string): PedidoTeste {
  return { ...p, quem: p.quem.filter((q) => q.ficha !== ficha), jogadas: p.sucessos === null ? p.jogadas.filter((j) => j.ficha !== ficha) : p.jogadas }
}
