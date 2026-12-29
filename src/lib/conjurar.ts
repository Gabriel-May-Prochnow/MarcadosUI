// Quanto custa e o que muda ao conjurar um ritual com os poderes da ficha (puro, testado).
// Os que valem sempre (Mestre em Elemento, Ritual Potente...) estão em `habilidadesAutomaticas.ts`; aqui ficam
// os escolhidos na hora. Quem gasta é `usarRitual`, em `rolagens.ts`. Livro de Regras, p. 33 a 35.

import { achar } from './efeitoRolagem'
import type { Agente, Ritual } from './esquema'
import { custoDoRitual, recursoDoGasto, type FormaRitual } from './gasto'
import { efeitosNoRitual } from './habilidadesAutomaticas'

interface OpcaoDoRitual {
  id: string
  /** Habilidade que dá a opção, como em `nomeDaHabilidade`. */
  habilidade: string
  nome: string
  rotulo: string
  dica: string
  /** PE a mais. */
  custo: number
  texto: string
}

const OPCOES: OpcaoDoRitual[] = [
  { id: 'ampliar', habilidade: 'ampliar ritual', nome: 'Ampliar Ritual', rotulo: 'Ampliar', dica: 'Alcance um passo maior ou área em dobro.', custo: 2, texto: 'Ampliar Ritual: alcance um passo maior ou área em dobro' },
  { id: 'acelerar', habilidade: 'acelerar ritual', nome: 'Acelerar Ritual', rotulo: 'Ação livre', dica: 'Uma vez por rodada.', custo: 4, texto: 'Acelerar Ritual: ação livre' },
  { id: 'camuflar', habilidade: 'camuflar ocultismo', nome: 'Camuflar Ocultismo', rotulo: 'Escondido', dica: 'Sem gestos nem componentes à vista.', custo: 2, texto: 'Camuflar Ocultismo: sem sinais à vista' },
  { id: 'discreto', habilidade: 'poker face', nome: 'Poker Face', rotulo: 'Discreto', dica: 'Não conta como ação chamativa.', custo: 1, texto: 'Poker Face: não é ação chamativa' },
  { id: 'vida', habilidade: 'poder do flagelo', nome: 'Poder do Flagelo', rotulo: 'Pagar com Vida', dica: '2 de Vida por PE, que só voltam com descanso.', custo: 0, texto: 'Poder do Flagelo' },
  { id: 'vida-falta', habilidade: 'poder do flagelo', nome: 'Poder do Flagelo', rotulo: 'Vida só no que faltar', dica: '2 de Vida por PE, que só voltam com descanso.', custo: 0, texto: 'Poder do Flagelo' },
]
const EXCLUSIVAS = ['vida', 'vida-falta']

export const opcoesDoRitual = (agente: Agente) => OPCOES.filter((o) => achar(agente, o.habilidade))

export function alternarOpcaoDoRitual(marcadas: string[], id: string): string[] {
  if (marcadas.includes(id)) return marcadas.filter((x) => x !== id)
  return [...marcadas.filter((x) => !(EXCLUSIVAS.includes(id) && EXCLUSIVAS.includes(x))), id]
}

export interface ContaDoRitual {
  /** O custo em PE, que também entra na DT do teste de Ocultismo. */
  custo: number
  /** Quanto dele sai do PE e quanto da Vida. */
  pe: number
  pv: number
  /** Soma aos dados do ritual. */
  dano: number
  /** Soma à DT de quem resiste. */
  dt: number
  /** Soma ao limite de PE por turno, só para rituais. */
  limite: number
  textos: string[]
  /** O que já veio somado: "Mestre em Elemento: −1 PE". */
  automaticos: string[]
}

export function contaDoRitual(agente: Agente, ritual: Ritual, forma: FormaRitual, opcoes: string[] = []): ContaDoRitual {
  const usadas = opcoesDoRitual(agente).filter((o) => opcoes.includes(o.id))
  const auto = efeitosNoRitual(agente, ritual)
  const custo = Math.max(0, custoDoRitual(ritual, forma) + auto.custo) + usadas.reduce((t, o) => t + o.custo, 0)
  const tem = Math.max(0, agente.resources[recursoDoGasto(agente).chave].current) + agente.scene.tempPe
  const comVida = usadas.some((o) => o.id === 'vida') ? custo : usadas.some((o) => o.id === 'vida-falta') ? Math.max(0, custo - tem) : 0
  return {
    custo,
    pe: custo - comVida,
    pv: comVida * 2,
    dano: auto.dano,
    dt: auto.dt,
    limite: auto.limite,
    textos: usadas.filter((o) => !EXCLUSIVAS.includes(o.id) || comVida).map((o) => o.texto),
    automaticos: auto.textos,
  }
}
