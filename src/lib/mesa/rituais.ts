// Rituais com teste de resistência na mesa: o que a ficha de quem conjura diz deles. Puro, testado no Vitest.

import { semAcento } from '../agentes'
import type { ParteDano } from '../dados'
import type { Agente } from '../esquema'
import { FORMAS_RITUAL, formasDoRitual, nomeDaForma } from '../gasto'
import { efeitosNoRitual } from '../habilidadesAutomaticas'
import { ELEMENTO_OPRESSOR, TIPOS_DANO } from '../regras'
import { dadosContraElemento, ritualNoAlvo, type RitualNoAlvo } from '../rituaisNoAlvo'
import { areaDoRitual } from '../rituaisDeArea'
import { ritualNoCatalogo } from '../ritualNoCatalogo'
import { achar } from '../efeitoRolagem'
import { rituaisComSelos } from '../selos'
import { chaveDaArea } from '../especiais'
import { ITENS_DE_AREA, ITENS_NO_ALVO } from '../itensNaMesa'
import { dtDoPoder, PODERES_NO_ALVO } from '../poderesNoAlvo'
import { dtDoItemNaMesa } from '../usosDeItem'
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
  /** '' = não se sabe. */
  elemento?: string
  /** O que ele faz em quem é atingido, além do dano. */
  noAlvo?: RitualNoAlvo
  /** Ritual de área, pelo id do catálogo. */
  area?: { id: string; forma: number; /** Metros a mais no raio. */ mais?: number }
  /** Item usado em alguém: o perigo que ele é (`especiais.ts`). */
  especial?: string
}

/** d20 a mais ou a menos de quem resiste a um ritual deste elemento. */
export const dadosContraRitual = (elemento: string, proprios: string[]) => dadosContraElemento(elemento, proprios, ELEMENTO_OPRESSOR)

const CHAVES: ChaveResistencia[] = ['fortitude', 'reflexos', 'vontade']

/** "Vontade parcial", "Reflexos reduz à metade", "Fortitude anula". Null = sem teste que dê para ler. */
export function lerResistencia(texto: string): Pick<RitualNaMesa, 'chave' | 'passa'> | null {
  const t = semAcento(texto)
  // Com dois ("Vontade parcial, Fortitude parcial"), a mesa não sabe qual vale.
  const [chave, outra] = CHAVES.filter((c) => t.includes(c))
  if (!chave) return null
  return { chave, passa: outra ? 'confira' : /anula|evita|desacredita/.test(t) ? 'nada' : 'metade' }
}

/** Os rituais e os explosivos da ficha que pedem teste, pelo nome que aparece na rolagem. */
export function rituaisDaFicha(agente: Agente, dtDaFicha: number): Map<string, RitualNaMesa> {
  const lista = new Map<string, RitualNaMesa>()
  for (const r of rituaisComSelos(agente)) {
    const c = ritualNoCatalogo(r)
    const noAlvo = (forma: number) => (c ? ritualNoAlvo(c.id, forma) : null)
    const lida = lerResistencia(r.resistance)
    const area = (forma: number) => (c && areaDoRitual(c.id, forma) ? { id: c.id, forma } : null)
    if (!lida && ![0, 1, 2].some((f) => noAlvo(f) || area(f))) continue
    // Especialista em Elemento e outros que mudam a DT só de alguns rituais.
    const dt = dtDaFicha + efeitosNoRitual(agente, r).dt
    const alcance = r.target.trim() && !r.area.trim() ? lerAlcance(r.range) : null
    for (const forma of formasDoRitual(r)) {
      const alvo = noAlvo(FORMAS_RITUAL.indexOf(forma))
      const noMapa = area(FORMAS_RITUAL.indexOf(forma))
      if (!alvo && !noMapa && (!lida || c?.semTeste?.includes(forma))) continue
      const doLivro = typeof c?.tipoDano === 'object' ? c.tipoDano[FORMAS_RITUAL.indexOf(forma)] : c?.tipoDano
      const elemento = c && TIPOS_DANO.includes(r.element) ? r.element : ''
      lista.set(nomeDaForma(r, forma), { chave: lida?.chave ?? alvo?.pericia ?? 'fortitude', dt, passa: c?.testeEspecial || !lida ? 'confira' : lida.passa, tipos: (doLivro ?? elemento).split(' + '), alcance, elemento: r.element, ...(alvo ? { noAlvo: alvo } : {}), ...(noMapa ? { area: noMapa } : {}) })
    }
  }
  // Os explosivos também pedem teste. Entram todos: o que explodiu já saiu do inventário.
  const mais = achar(agente, 'fogo amigo') ? 6 : 0
  const deItem = { chave: 'fortitude' as const, passa: 'confira' as const, tipos: [''], alcance: null }
  for (const [id, x] of Object.entries(ITENS_DE_AREA)) lista.set(x.nome, { ...deItem, dt: dtDoItemNaMesa(agente, id, x), area: { id, forma: 0, ...(mais && x.area.partes ? { mais } : {}) } })
  for (const [id, x] of Object.entries(ITENS_NO_ALVO)) {
    const dt = dtDoItemNaMesa(agente, id, x)
    lista.set(x.nome, { ...deItem, dt, alcance: x.alcance ?? null, especial: chaveDaArea(x.nome, x.partes.replace('DT', String(dt)), x.lembrete ?? '', '') })
  }
  for (const [nome, x] of Object.entries(PODERES_NO_ALVO)) {
    const dt = x.dt === null ? 0 : dtDoPoder(agente)
    lista.set(nome, { ...deItem, dt, alcance: x.alcance ?? null, especial: chaveDaArea(nome, x.partes.replace('DT', String(dt)), x.lembrete ?? '', '') })
  }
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
