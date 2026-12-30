// Rituais com teste de resistência na mesa: o que a ficha de quem conjura diz deles. Puro, testado no Vitest.

import { semAcento } from '../agentes'
import { RITUAIS } from '../catalogo/rituais'
import type { RitualCatalogo } from '../catalogo/tipos'
import type { ParteDano } from '../dados'
import type { Agente, Ritual } from '../esquema'
import { FORMAS_RITUAL, formasDoRitual, nomeDaForma } from '../gasto'
import { efeitosNoRitual } from '../habilidadesAutomaticas'
import { TIPOS_DANO } from '../regras'
import { dtDoExplosivo, EXPLOSIVOS } from '../usosDeItem'
import { lerAlcance, type ChaveAlcance } from './alcance'
import type { ChaveResistencia } from './sala.svelte'

export interface RitualNaMesa {
  chave: ChaveResistencia
  dt: number
  /** O que leva quem passa; 'confira' = cada ritual diz o seu, e o mestre decide. */
  passa: 'metade' | 'nada' | 'confira'
  /** Tipos em que o dano se divide por igual; '' = não se sabe. */
  tipos: string[]
  /** Até onde vai; null nos rituais de área, em que o alvo não é um token. */
  alcance: ChaveAlcance | null
}

const CHAVES: ChaveResistencia[] = ['fortitude', 'reflexos', 'vontade']

/** "Vontade parcial", "Reflexos reduz à metade", "Fortitude anula". Null = sem teste que dê para ler. */
export function lerResistencia(texto: string): Pick<RitualNaMesa, 'chave' | 'passa'> | null {
  const t = semAcento(texto)
  // Com dois ("Vontade parcial, Fortitude parcial"), a mesa não sabe qual vale.
  const [chave, outra] = CHAVES.filter((c) => t.includes(c))
  if (!chave) return null
  return { chave, passa: outra ? 'confira' : /anula|evita|desacredita/.test(t) ? 'nada' : 'metade' }
}

let porId: Map<string, RitualCatalogo> | undefined
let porNome: Map<string, RitualCatalogo> | undefined

/** O do catálogo; pelo nome nas fichas vindas do C.R.I.S. */
export function ritualNoCatalogo(r: Pick<Ritual, 'catalogId' | 'name'>): RitualCatalogo | undefined {
  porId ??= new Map(RITUAIS.map((x) => [x.id, x]))
  porNome ??= new Map(RITUAIS.map((x) => [semAcento(x.nome), x]))
  return porId.get(r.catalogId) ?? porNome.get(semAcento(r.name).trim())
}

/** Os rituais e os explosivos da ficha que pedem teste, pelo nome que aparece na rolagem. */
export function rituaisDaFicha(agente: Agente, dtDaFicha: number): Map<string, RitualNaMesa> {
  const lista = new Map<string, RitualNaMesa>()
  for (const r of agente.rituals.list) {
    const lida = lerResistencia(r.resistance)
    if (!lida) continue
    const c = ritualNoCatalogo(r)
    // Especialista em Elemento e outros que mudam a DT só de alguns rituais.
    const dt = dtDaFicha + efeitosNoRitual(agente, r).dt
    const alcance = r.target.trim() && !r.area.trim() ? lerAlcance(r.range) : null
    for (const forma of formasDoRitual(r)) {
      if (c?.semTeste?.includes(forma)) continue
      const doLivro = typeof c?.tipoDano === 'object' ? c.tipoDano[FORMAS_RITUAL.indexOf(forma)] : c?.tipoDano
      const elemento = c && TIPOS_DANO.includes(r.element) ? r.element : ''
      lista.set(nomeDaForma(r, forma), { chave: lida.chave, dt, passa: c?.testeEspecial ? 'confira' : lida.passa, tipos: (doLivro ?? elemento).split(' + '), alcance })
    }
  }
  // Os explosivos também pedem teste. Entram todos: o que explodiu já saiu do inventário.
  for (const x of Object.values(EXPLOSIVOS)) lista.set(x.nome, { chave: x.chave, dt: dtDoExplosivo(agente, x), passa: 'metade', tipos: x.tipos, alcance: null })
  return lista
}

/** A DT que só esta conjuração tem a mais (catalisador, símbolo) viaja no fim do detalhe da rolagem. */
export const escreverDt = (aMais: number) => (aMais ? ` · DT +${aMais}` : '')
export const lerDt = (detalhe: string) => Number(/ · DT \+(\d+)$/.exec(detalhe)?.[1] ?? 0)

/** O dano separado por tipo, em partes iguais; a primeira leva a sobra. */
export function partesDoRitual(total: number, tipos: string[]): ParteDano[] {
  const cada = Math.floor(total / tipos.length)
  return tipos.map((tipo, i) => ({ tipo, valor: i ? cada : total - cada * (tipos.length - 1) }))
}
