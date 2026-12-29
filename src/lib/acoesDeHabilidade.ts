// Habilidades que fazem algo na própria ficha ao serem usadas: curar, dar PE temporários, cortar o dano pela
// metade ou valer até o fim da cena (puro, testado). Quem mexe na ficha é `rolagens.ts`.
// Livro de Regras, p. 24 a 35 e 114 a 116; Homebrews 1.1.

import { achar, nomeDaHabilidade, vezes } from './efeitoRolagem'
import type { Agente, Habilidade } from './esquema'
import { custoDaHabilidade } from './gasto'
import { dadosDoFurtivo } from './opcoesDeRolagem'

export type BotaoDaHabilidade = { rotulo: string; custo: number } & (
  | { faz: 'cura'; dados: string; recurso: 'pv' | 'san' | 'pe'; quem: 'alguem' | 'outra' | 'mim' }
  | { faz: 'temporarios'; dados: string; /** O máximo que a habilidade dá por cena. */ limite?: number }
  /** `forca`: quantas vezes o efeito conta. */
  | { faz: 'cena'; forca: number }
  /** Pergunta o dano sofrido. */
  | { faz: 'metade' }
)

export interface AcaoDaHabilidade {
  dica: string
  botoes: BotaoDaHabilidade[]
}

const nivel = (agente: Agente) => (agente.nex >= 99 ? 20 : Math.max(1, Math.floor(agente.nex / 5)))
const limitePe = (agente: Agente) => agente.peLimitOverride ?? nivel(agente)
const temporarios = (dados: string | number, limite?: number): BotaoDaHabilidade => ({ rotulo: `+${dados} PE`, custo: 0, faz: 'temporarios', dados: String(dados), limite })
const metade = (dica: string) => (_: Agente, h: Habilidade): AcaoDaHabilidade => ({ dica, botoes: [{ rotulo: 'Metade', custo: custoDaHabilidade(h) || 2, faz: 'metade' }] })
const cena = (dica: string, custoPadrao: number) => (_: Agente, h: Habilidade): AcaoDaHabilidade => ({ dica, botoes: [{ rotulo: 'Usar', custo: custoDaHabilidade(h) || custoPadrao, faz: 'cena', forca: 1 }] })

const ACOES: Record<string, (agente: Agente, h: Habilidade) => AcaoDaHabilidade> = {
  paramedico(agente, h) {
    const mais = agente.nex >= 99 ? 3 : agente.nex >= 65 ? 2 : agente.nex >= 40 ? 1 : 0
    const extra = achar(agente, 'tecnica medicinal') && agente.attributes.INT > 0 ? `+${agente.attributes.INT}` : ''
    const base = custoDaHabilidade(h) || 2
    return {
      dica: 'Você ou um aliado ao lado, com kit de medicina. Ação padrão.',
      botoes: Array.from({ length: mais + 1 }, (_, i) => ({ rotulo: `${2 + i}d10${extra}`, custo: base + i, faz: 'cura' as const, dados: `${2 + i}d10${extra}`, recurso: 'pv' as const, quem: 'alguem' as const })),
    }
  },
  acalentar: ({ attributes }) => {
    const dados = `1d6${attributes.PRE > 0 ? `+${attributes.PRE}` : ''}`
    return { dica: 'Sanidade de quem você acalmou.', botoes: [{ rotulo: dados, custo: 0, faz: 'cura', dados, recurso: 'san', quem: 'outra' }] }
  },
  'sadismo paranormal': () => ({ dica: 'Ao ficar machucado, uma vez por cena.', botoes: [{ rotulo: '+1d6 PE', custo: 0, faz: 'cura', dados: '1d6', recurso: 'pe', quem: 'mim' }] }),
  'duro de matar': (agente, h) => metade(agente.nex >= 85 ? 'Qualquer dano. Gasta a reação.' : 'Dano não paranormal. Gasta a reação.')(agente, h),
  'abracar a dor': metade('Dano não paranormal. Gasta a reação.'),
  'gladiador paranormal': (agente) => ({ dica: `Ao acertar em corpo a corpo. Até ${limitePe(agente)} por cena.`, botoes: [temporarios(2, limitePe(agente))] }),
  'potencial reaproveitado': (agente) => ({ dica: 'Ao passar num teste de resistência, uma vez por rodada.', botoes: [temporarios(vezes(agente, 'potencial reaproveitado') > 1 ? 3 : 2)] }),
  'absorver agonia': () => ({ dica: 'Ao zerar inimigos com um ritual: o círculo dele.', botoes: [1, 2, 3, 4].map((c) => ({ ...temporarios(c), rotulo: `${c}º` })) }),
  'vislumbres do passado': () => ({ dica: 'Se passar no teste de Intelecto, DT 10.', botoes: [temporarios('1d4')] }),
  sanguessuga: (agente) => ({ dica: 'Ao acertar um Ataque Furtivo. Dá o mesmo de Vida temporária, que fica com você.', botoes: [temporarios(dadosDoFurtivo(agente.nex))] }),
  'sentido tatico': cena('Intelecto na Defesa, em Fortitude, Reflexos e Vontade.', 2),
  'discurso motivador': (agente, h) => {
    const base = custoDaHabilidade(h) || 4
    return {
      dica: 'Você e os aliados em alcance curto. Cada aliado soma o dado na ficha dele.',
      botoes: [1, ...(agente.nex >= 65 ? [2] : [])].map((forca) => ({ rotulo: `+${forca}d20`, custo: base * forca, faz: 'cena' as const, forca })),
    }
  },
  'tracado conjuratorio': cena('Um símbolo de 1,5 m no chão, com uma ação completa. Vale só dentro dele: +2 em Ocultismo, nas resistências e na DT dos seus rituais.', 1),
  'encarar a morte': cena('Em cenas de ação, o limite de PE por turno é maior.', 0),
  'campo protetor': cena('Ao usar esquiva: +5 na Defesa. Tire no começo do seu próximo turno.', 1),
  resgate: cena('Ao curar um aliado: +5 na Defesa para os dois. Tire no começo do seu próximo turno.', 0),
}

/** null = a habilidade só gasta PE, ou nada. */
export const acaoDaHabilidade = (agente: Agente, h: Habilidade): AcaoDaHabilidade | null => ACOES[nomeDaHabilidade(h)]?.(agente, h) ?? null
