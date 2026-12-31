// Valores derivados da ficha. Funções puras: recebem o agente e devolvem números.
// Nada daqui é salvo; tudo é recalculado a cada mudança.

import { vidaTiradaPelosPerigos } from './perigos'
import { categoriaDoItem, espacosDoItem, numerosAutomaticos } from './habilidadesAutomaticas'
import { baseDoSobrevivente, ehSobrevivente } from './sobrevivente'
import { pacotesCheios } from './municao'
import type { Agente, ChaveRecurso } from './esquema'
import { ATRIBUTOS, CLASSES, LIMITES_PATENTE, PERICIAS, type AlvoAutomacao, type Atributo } from './regras'

export interface PericiaCalculada {
  atributo: Atributo
  /** Dados do teste: o atributo e o que as habilidades mudam. As condições ficam de fora (`condicoesNoTeste.ts`). */
  valorAtributo: number
  /** Dos dados, quantos não vêm do atributo: continuam valendo se ele for trocado. */
  dados: number
  bonus: number
  /** Habilidades que somam sozinhas: "Gatuno +5". */
  origens: string[]
}

export interface MaximoCalculado {
  /** Máximo em uso (override, se houver, ou o calculado). */
  max: number
  /** Máximo pelas regras, já com automações. */
  calculado: number
  manual: boolean
}

export interface Calculado {
  /** Dados de d20 a mais nos testes de perícia, já contados em cada uma. */
  dados: number
  nivel: number
  limitePe: number
  limitePeCalculado: number
  /** Resistência a dano mental das habilidades que somam sozinhas. */
  mental: number
  /** O que as habilidades seguram de dano: "Dano 2", "Sangue 10". */
  resistencias: string[]
  /** Os atributos de agora, com o que as habilidades somam por um tempo. */
  atributos: Record<Atributo, number>
  pv: MaximoCalculado
  san: MaximoCalculado
  pe: MaximoCalculado
  /** Determinação (Sobrevivendo ao Horror, p. 104): tabela da classe, com o que aumenta PE. O que aumenta Sanidade não conta. */
  pd: MaximoCalculado
  defesa: number
  bloqueio: number
  bloqueioCalculado: number
  esquiva: number
  esquivaCalculada: number
  cargaMax: number
  cargaAtual: number
  sobrecarregado: boolean
  deslocamentoQuadrados: number
  dtRituais: number
  dtRituaisCalculada: number
  /** Quantidade de itens nas categorias I, II, III e IV. */
  itensPorCategoria: [number, number, number, number]
  pericias: Record<string, PericiaCalculada>
}

/** NEX 5% = nível 1 ... 95% = 19; 99% = 20. */
export function nivelDoNex(nex: number): number {
  if (nex >= 99) return 20
  return Math.max(1, Math.floor(nex / 5))
}

/** Soma dos modificadores automáticos das habilidades para um alvo. */
export function bonusAutomacao(agente: Agente, alvo: AlvoAutomacao, nivel: number): number {
  let total = 0
  for (const habilidade of agente.abilities) {
    for (const auto of habilidade.automation) {
      if (auto.target === alvo) total += auto.perNex * nivel + auto.flat
    }
  }
  return total
}

/** PV, PE, SAN e PD máximos pela classe (sem automações nem override). */
export function maximosDaClasse(agente: Agente, nivel: number): Record<ChaveRecurso, number> {
  const c = CLASSES[agente.info.classCalc]
  const { VIG, PRE } = agente.attributes
  const daVida = baseDoSobrevivente(agente)
  if (daVida) return daVida
  const niveisExtras = nivel - 1
  return {
    pv: c.pvInicial + VIG + niveisExtras * (c.pvPorNex + VIG),
    pe: c.peInicial + PRE + niveisExtras * (c.pePorNex + PRE),
    san: c.sanInicial + niveisExtras * c.sanPorNex,
    pd: c.pdInicial + PRE + niveisExtras * (c.pdPorNex + PRE),
  }
}

function maximo(calculado: number, override: number | null): MaximoCalculado {
  const manual = override !== null
  return { max: manual ? override : calculado, calculado, manual }
}

export function cargaMaxima(forca: number): number {
  return forca <= 0 ? 2 : forca * 5
}

export function calcular(agente: Agente): Calculado {
  // O sobrevivente está no NEX 0%: PE por turno sempre 1.
  const nivel = ehSobrevivente(agente) ? 1 : nivelDoNex(agente.nex)
  const base = maximosDaClasse(agente, nivel)
  const res = agente.resources
  const pv = maximo(base.pv + bonusAutomacao(agente, 'pv.max', nivel) + numerosAutomaticos(agente).pv, res.pv.maxOverride)
  // Doença que tira da Vida máxima vale também sobre o número escrito à mão.
  pv.max = Math.max(0, pv.max - vidaTiradaPelosPerigos(agente))
  const auto = numerosAutomaticos(agente, res.pv.current <= pv.max / 2)

  const atributos = Object.fromEntries(ATRIBUTOS.map((a) => [a, agente.attributes[a] + auto.atributosMais[a]])) as Record<Atributo, number>

  const pericias: Record<string, PericiaCalculada> = {}
  for (const def of PERICIAS) {
    const p = agente.skills[def.chave]
    const daFicha = p?.attr ?? def.atributo
    const outro = auto.atributos[def.chave]
    const atributo = outro && atributos[outro] > atributos[daFicha] ? outro : daFicha
    const dados = auto.dados + (auto.dadosDe[def.chave] ?? 0)
    pericias[def.chave] = {
      atributo,
      valorAtributo: atributos[atributo] + dados,
      dados,
      bonus: (p?.training ?? 0) + (p?.other ?? 0) + (auto.pericias[def.chave] ?? 0),
      origens: auto.origens[def.chave] ?? [],
    }
  }

  const itensPorCategoria: [number, number, number, number] = [0, 0, 0, 0]
  let cargaAtual = 0
  for (const item of agente.inventory.items) {
    cargaAtual += (auto.leves && item.spaces === 0.5 ? 0.25 : espacosDoItem(agente, item)) * pacotesCheios(item)
    const categoria = categoriaDoItem(agente, item)
    if (categoria >= 1 && !item.offLimit) itensPorCategoria[categoria - 1] += item.qty
  }
  const cargaMax = agente.inventory.maxLoadOverride ?? cargaMaxima(agente.attributes.FOR + auto.carga) + auto.espacos

  const limitePeCalculado = nivel + auto.limitePe
  const limitePe = agente.peLimitOverride ?? limitePeCalculado
  // O que aumenta o limite de PE não aumenta a DT.
  const dtRituaisCalculada = 10 + (agente.peLimitOverride ?? nivel) + agente.attributes.PRE + auto.dtRituais

  const san = maximo(Math.max(0, base.san + bonusAutomacao(agente, 'san.max', nivel) - agente.sanityLost), res.san.maxOverride)
  const peAMais = bonusAutomacao(agente, 'pe.max', nivel) + auto.pe
  const pe = maximo(base.pe + peAMais, res.pe.maxOverride)
  const bloqueioCalculado = pericias.fortitude.bonus + auto.bloqueio
  const esquivaCalculada = Math.max(0, pericias.reflexos.bonus)

  return {
    nivel,
    limitePe,
    limitePeCalculado,
    mental: auto.mental,
    resistencias: [...Object.entries(auto.resiste).map(([tipo, valor]) => `${tipo} ${valor}`), ...auto.metade.map((tipo) => `${tipo}: metade`)],
    atributos,
    dados: auto.dados,
    pv,
    san,
    pe,
    pd: maximo(base.pd + peAMais, res.pd.maxOverride),
    defesa:
      10 +
      atributos.AGI +
      agente.defense.equip +
      agente.defense.other +
      bonusAutomacao(agente, 'defesa', nivel) +
      auto.defesa,
    bloqueio: agente.defense.blockOverride ?? bloqueioCalculado,
    bloqueioCalculado,
    esquiva: agente.defense.evadeOverride ?? esquivaCalculada,
    esquivaCalculada,
    cargaMax,
    cargaAtual,
    sobrecarregado: cargaAtual > cargaMax,
    deslocamentoQuadrados: Math.floor(agente.movement.meters / 1.5),
    dtRituais: agente.rituals.dt ?? dtRituaisCalculada,
    dtRituaisCalculada,
    itensPorCategoria,
    pericias,
  }
}

/** Limites de itens da patente, ou null se a patente não define limites. */
export function limitesDaPatente(patente: string): [number, number, number, number] | null {
  return LIMITES_PATENTE[patente as keyof typeof LIMITES_PATENTE] ?? null
}
