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

/** Compara textos ignorando acentos e maiúsculas (para filtros). */
export function contemTexto(texto: string, busca: string): boolean {
  const normalizar = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return normalizar(texto).includes(normalizar(busca.trim()))
}

export function ordenarPorNome<T>(lista: T[], nome: (item: T) => string): T[] {
  return [...lista].sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR', { numeric: true }))
}
