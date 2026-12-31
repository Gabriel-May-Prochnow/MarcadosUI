// As ações de cada turno na mesa (puro, testado): uma padrão e uma de movimento, mais as que poderes e rituais
// dão, menos as que as condições tiram. Só conta e avisa: nada impede a pessoa de agir.
// Livro de Regras, p. 86 e 87 (ações) e 312 (condições).

import { nomeCondicao } from './condicoes'

export type TipoDeAcao = 'padrao' | 'movimento'
/** `completa` = uma padrão e uma de movimento. */
export type AcaoDaVez = TipoDeAcao | 'completa'
export type Limite = 'cena' | 'rodada'

export const NOMES_DA_ACAO: Record<AcaoDaVez, string> = { padrao: 'ação padrão', movimento: 'ação de movimento', completa: 'ação completa' }

export type Contagem = Record<TipoDeAcao, number>
export const nenhuma = (): Contagem => ({ padrao: 0, movimento: 0 })
export const partesDaAcao = (acao: AcaoDaVez): TipoDeAcao[] => (acao === 'completa' ? ['padrao', 'movimento'] : [acao])

/** O que a execução do ritual gasta; null = reação, livre ou mais de um turno. */
export const acaoDoRitual = (execucao: string): AcaoDaVez | null => (/^complet/i.test(execucao) ? 'completa' : /^movimento/i.test(execucao) ? 'movimento' : /^padr/i.test(execucao) ? 'padrao' : null)

/** Com qualquer uma destas, não há ação nenhuma. */
const SEM_ACOES = ['atordoado', 'fascinado', 'inconsciente', 'pasmo', 'petrificado', 'surpreendido']

/** O que Velocidade Mortal, ligada na ficha, dá por turno. */
export function acoesDosEfeitos(efeitos: string[]): Contagem {
  const r = nenhuma()
  const forma = efeitos.find((e) => e.startsWith('ritual:velocidade-mortal:'))?.split(':')[2]
  if (forma) r[forma === '1' ? 'padrao' : 'movimento']++
  return r
}

export interface Restam extends Contagem {
  /** Condição que tirou ações; '' = nenhuma. */
  motivo: string
}

export function acoesQueRestam(gastas: Contagem, mais: Contagem, condicoes: string[] = []): Restam {
  const trava = condicoes.find((c) => SEM_ACOES.includes(c))
  if (trava) return { ...nenhuma(), motivo: `${nomeCondicao(trava)}: nenhuma ação` }
  const conta = (a: TipoDeAcao) => Math.max(0, 1 + mais[a] - gastas[a])
  const r = { padrao: conta('padrao'), movimento: conta('movimento') }
  if (!condicoes.includes('enjoado')) return { ...r, motivo: '' }
  // Enjoado: uma ou outra. O que veio a mais continua valendo.
  const usou = gastas.padrao + gastas.movimento > 0
  if (!usou) return { ...r, motivo: 'Enjoado: só uma das duas' }
  return { padrao: Math.min(r.padrao, mais.padrao), movimento: Math.min(r.movimento, mais.movimento), motivo: 'Enjoado: só uma das duas' }
}

/** A marca de uma habilidade já usada nesta cena, em `scene.effects`: some com "Fim da cena". */
const USOU = 'usou:'
export const marcaDeUso = (nome: string): string => USOU + nome
export const ehMarcaDeUso = (chave: string): boolean => chave.startsWith(USOU)
