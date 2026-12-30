// PE (ou PD, com Determinação) temporários: são gastos antes dos da ficha (puro, testado). Os da cena acabam com
// ela e saem primeiro; os outros ficam até gastar. Livro de Regras, p. 32 a 35, 115 e 150; Sobrevivendo ao Horror, p. 22 e 104.

import type { Agente } from './esquema'

/** Parte da cena em que eles ficam. Fichas da conta gravadas antes podem não ter os campos. */
type Cena = Partial<Pick<Agente['scene'], 'tempPe' | 'lastingPe'>>

export const totalDePontos = (cena: Cena | undefined): number => (cena?.tempPe ?? 0) + (cena?.lastingPe ?? 0)

/** Quanto sai de cada lugar, nesta ordem: da cena, dos que ficam e da ficha. `resta` = o que sobra na ficha. */
export function gastarPontos(cena: Cena | undefined, atual: number, quanto: number) {
  const custo = Math.max(0, quanto)
  const daCena = Math.min(cena?.tempPe ?? 0, custo)
  const dosQueFicam = Math.min(cena?.lastingPe ?? 0, custo - daCena)
  const temporarios = daCena + dosQueFicam
  const daFicha = Math.min(Math.max(0, atual), custo - temporarios)
  return { daCena, dosQueFicam, temporarios, daFicha, resta: atual - daFicha }
}
