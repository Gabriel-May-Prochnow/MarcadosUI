// Folga da Ordem, entre uma missão e outra: um interesse pessoal, dois testes DT 20 e o que ele rende na
// missão seguinte (puro, testado; Sobrevivendo ao Horror, p. 95 e 96).

export const DT_FOLGA = 20

export const INTERESSES = [
  { chave: 'relacionamento', nome: 'Relacionamento', resumo: 'Duas perícias diferentes. Rende +1d6 para um teste' },
  { chave: 'trabalho', nome: 'Trabalho', resumo: 'Profissão ou a perícia do ofício, duas vezes. Rende um item a mais' },
  { chave: 'lazer', nome: 'Lazer', resumo: 'A perícia do passatempo, duas vezes. Aumenta o máximo de Esforço' },
] as const
export type Interesse = (typeof INTERESSES)[number]['chave']

export interface Folga {
  interesse: Interesse
  pericias: [string, string]
  /** Ações de interlúdio dedicadas ao interesse na última missão: +2 cada. */
  dedicadas: number
}
export const novaFolga = (): Folga => ({ interesse: 'relacionamento', pericias: ['atualidades', 'diplomacia'], dedicadas: 0 })

export interface ResultadoDaFolga {
  sucessos: number
  /** Dados de +1d6 para testes. */
  dados: number
  /** Muda o máximo de PE na missão. */
  pe: number
  /** Ficou um problema para resolver no interlúdio. */
  problema: boolean
  texto: string
}

/** `limitePe`: o que o desânimo tira do máximo de PE. Um 20 no dado melhora só quem passou nos dois. */
export function resultadoDaFolga(interesse: Interesse, testes: { total: number; natural: number }[], limitePe: number): ResultadoDaFolga {
  const sucessos = testes.filter((t) => t.total >= DT_FOLGA).length
  const vinte = testes.some((t) => t.natural === 20)
  const base = { sucessos, dados: 0, pe: 0, problema: false }
  if (sucessos === 1) return { ...base, texto: 'Um sucesso: nada muda.' }
  if (interesse === 'relacionamento') {
    if (!sucessos) return { ...base, problema: true, texto: 'Vocês se desentenderam: sem relaxar até gastar uma ação de interlúdio para resolver.' }
    return { ...base, dados: vinte ? 3 : 1, texto: vinte ? 'Guardou três bônus de +1d6.' : 'Guardou um bônus de +1d6.' }
  }
  if (interesse === 'trabalho') {
    if (!sucessos) return { ...base, problema: true, texto: 'Ficou um problema no trabalho: em cada interlúdio, role 1d4. No primeiro 1, gaste uma ação para resolver ou perca o interesse.' }
    return { ...base, texto: `Na próxima missão, leve um item a mais de categoria ${vinte ? 'II' : 'I'}.` }
  }
  if (!sucessos) return { ...base, pe: -limitePe, texto: `Desânimo: −${limitePe} no máximo de Esforço na próxima missão.` }
  return { ...base, pe: vinte ? 5 : 2, texto: `+${vinte ? 5 : 2} no máximo de Esforço na próxima missão.` }
}
