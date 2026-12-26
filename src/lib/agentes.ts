import { calcular } from './calculos'
import { agenteSchema, type Agente } from './esquema'

/** Agente novo com os recursos atuais cheios (PV, SAN e PE no máximo). */
export function criarAgente(parcial: Record<string, unknown> = {}): Agente {
  const agente = agenteSchema.parse(parcial)
  const c = calcular(agente)
  agente.resources.pv.current = c.pv.max
  agente.resources.san.current = c.san.max
  agente.resources.pe.current = c.pe.max
  return agente
}

/** Minúsculas e sem acentos, para comparar textos. */
export const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Compara textos ignorando acentos e maiúsculas (para filtros). */
export function contemTexto(texto: string, busca: string): boolean {
  return semAcento(texto).includes(semAcento(busca.trim()))
}

export function ordenarPorNome<T>(lista: T[], nome: (item: T) => string): T[] {
  return [...lista].sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR', { numeric: true }))
}
