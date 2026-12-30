// Cobertura, camuflagem e dano massivo (Livro de Regras, p. 88 e 89). Puro, testado no Vitest.

export interface Protecao {
  cobertura: boolean
  /** Chance de o ataque falhar, em %. */
  camuflagem: 0 | 20 | 50
}

export const SEM_PROTECAO: Protecao = { cobertura: false, camuflagem: 0 }

type Conta = { valor: number; motivos: string[] }

export const comCobertura = (d: Conta, p: Protecao): Conta => (p.cobertura ? { valor: d.valor + 5, motivos: [...d.motivos, '+5, cobertura'] } : d)

/** O d10 rolado junto do ataque manda errar? */
export const naoViu = (p: Protecao, d10: number): boolean => d10 <= p.camuflagem / 10

/** "tirou 2 no d10", ou vazio sem camuflagem. */
export const contaDaCamuflagem = (p: Protecao, d10: number): string => (p.camuflagem ? `Camuflagem${p.camuflagem === 50 ? ' total' : ''}: ${d10} no d10, ${naoViu(p, d10) ? 'errou' : 'não atrapalhou'}` : '')

/** A DT da Fortitude contra um golpe que leva pelo menos metade da Vida e não derruba. Null = não há teste. */
export function dtDoDanoMassivo(max: number, dano: number, sobrou: number): number | null {
  if (max <= 0 || sobrou <= 0 || dano * 2 < max) return null
  return 15 + 2 * Math.floor(dano / 10)
}
