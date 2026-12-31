// O sorteio do acaso e o Sentido Premonitório, iguais na investigação, na perseguição e na furtividade: quem
// pressente paga PE por rodada e vê antes o que vem.

import { rolarExpressao } from '../dados'
import type { SalaDoJogo } from './jogo.svelte'
import { CUSTO_MANTER, type PoderDaCena, type Sorteio, type UsosDaCena } from './poderesDeCena'

type Pagar = Pick<SalaDoJogo, 'pontos' | 'perder'>

export const sortear = (dados: string): Sorteio => ({ d: rolarExpressao(dados).total, quem: Math.random(), onde: Math.random() })

/** Começou outra rodada: quem pressente paga para continuar, e o próximo acaso já fica sorteado para ele. */
export function manterSentidos(c: UsosDaCena, sala: Pagar) {
  for (const f of c.sentindo ?? []) {
    if (sala.pontos(f) < CUSTO_MANTER) c.sentindo = c.sentindo!.filter((x) => x !== f)
    else void sala.perder(f, 'pe', CUSTO_MANTER)
  }
}
/** O sorteio da vez: o que alguém já pressentiu ou um novo. */
export function sorteioDaVez(c: UsosDaCena, dados: string): Sorteio {
  const s = c.previsto ?? sortear(dados)
  c.previsto = c.sentindo?.length ? sortear(dados) : null
  return s
}
/** Liga, desliga ou paga o que é igual nas três cenas. Falso = não era isto, ou faltou PE. */
export function pressentir(c: UsosDaCena, sala: Pagar, ficha: string, p: PoderDaCena, dados: string): boolean {
  if (p.chave === 'parar de sentir') c.sentindo = c.sentindo?.filter((f) => f !== ficha)
  else if (p.chave === 'sentido premonitorio') {
    c.sentindo = [...(c.sentindo ?? []), ficha]
    c.previsto ??= sortear(dados)
    void sala.perder(ficha, 'pe', p.custo)
  } else return false
  return true
}
