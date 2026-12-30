// Escudo do Mestre: o resumo de cada ficha da campanha (funções puras, testadas no Vitest).
// Nada daqui é salvo: é recalculado a partir da ficha a cada mudança, como o resto dos derivados.

import { rotuloDoNex } from './sobrevivente'
import { totalDePontos } from './pontosTemporarios'
import { calcular } from './calculos'
import { condicoesDaFicha, nomeCondicao } from './condicoes'
import type { Agente, ChaveRecurso } from './esquema'
import { totalTemporaria } from './vidaTemporaria'

export interface RecursoEscudo {
  chave: ChaveRecurso
  rotulo: string
  atual: number
  max: number
  /** Vida temporária, ou PE (PD) temporários. */
  temporarios?: number
}

export interface ResumoEscudo {
  nome: string
  classe: string
  nex: number
  /** "NEX 40%" ou "Estágio 2". */
  rotuloNex: string
  recursos: RecursoEscudo[]
  defesa: number
  bloqueio: number
  esquiva: number
  /** Resistências, imunidades e vulnerabilidades, em frases curtas. */
  resistencias: string[]
  protecao: string
  morrendo: boolean
  enlouquecendo: boolean
  marcasMorte: number
  marcasLoucura: number
  /** Nomes das outras condições ligadas. */
  condicoes: string[]
}

/** Texto curto de cada entrada de `extras.resistencias` (objeto tipo → valor) e das listas do C.R.I.S. */
function resistenciasDosExtras(extras: Record<string, unknown>): string[] {
  const saida: string[] = []
  const r = extras.resistencias
  if (r && typeof r === 'object' && !Array.isArray(r)) {
    for (const [tipo, valor] of Object.entries(r as Record<string, unknown>)) {
      if (valor === null || valor === undefined || valor === '' || valor === 0) continue
      saida.push(`${tipo} ${String(valor)}`)
    }
  }
  const lista = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : [])
  const imunes = lista(extras.imunidades)
  const vulneraveis = lista(extras.vulnerabilidades)
  if (imunes.length) saida.push(`Imune: ${imunes.join(', ')}`)
  if (vulneraveis.length) saida.push(`Vulnerável: ${vulneraveis.join(', ')}`)
  return saida
}

const comTemporarios = (quantos: number) => (quantos ? { temporarios: quantos } : {})

export function resumoEscudo(agente: Agente): ResumoEscudo {
  const calc = calcular(agente)
  const chaves: { chave: ChaveRecurso; rotulo: string }[] = agente.optionalRules.determination
    ? [
        { chave: 'pv', rotulo: 'PV' },
        { chave: 'pd', rotulo: 'PD' },
      ]
    : [
        { chave: 'pv', rotulo: 'PV' },
        { chave: 'san', rotulo: 'SAN' },
        { chave: 'pe', rotulo: 'PE' },
      ]
  const texto = agente.resistances.trim()
  return {
    nome: agente.info.name || 'Agente sem nome',
    classe: agente.info.class || agente.info.classCalc,
    nex: agente.nex,
    rotuloNex: rotuloDoNex(agente),
    recursos: chaves.map(({ chave, rotulo }) => ({
      chave,
      rotulo,
      atual: agente.resources[chave].current,
      max: calc[chave].max,
      ...comTemporarios(chave === 'pv' ? totalTemporaria(agente.scene.tempPv) : chave === 'san' ? 0 : totalDePontos(agente.scene)),
    })),
    defesa: calc.defesa,
    bloqueio: calc.bloqueio,
    esquiva: calc.esquiva,
    resistencias: [...(texto ? [texto] : []), ...resistenciasDosExtras(agente.extras)],
    protecao: agente.protection.trim(),
    morrendo: agente.conditions.dying,
    enlouquecendo: agente.conditions.maddening,
    marcasMorte: agente.conditions.deathMarks.filter(Boolean).length,
    marcasLoucura: agente.conditions.madnessMarks.filter(Boolean).length,
    condicoes: condicoesDaFicha({ active: agente.conditions.active }).map(nomeCondicao),
  }
}

/** Novo valor atual de um recurso depois de um ajuste do mestre: entre 0 e o máximo, como na ficha. */
export function ajustarAtual(atual: number, delta: number, max: number): number {
  return Math.max(0, Math.min(max, Math.trunc(atual + delta)))
}
