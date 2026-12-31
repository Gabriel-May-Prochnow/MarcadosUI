// Acha no catálogo o ritual de uma ficha (puro). À parte para não criar ciclo de importação.

import { RITUAIS } from './catalogo/rituais'
import type { RitualCatalogo } from './catalogo/tipos'
import type { Ritual } from './esquema'
import { semAcento } from './texto'

let porId: Map<string, RitualCatalogo> | undefined
let porNome: Map<string, RitualCatalogo> | undefined

/** O do catálogo; pelo nome nas fichas vindas do C.R.I.S. */
export function ritualNoCatalogo(r: Pick<Ritual, 'catalogId' | 'name'>): RitualCatalogo | undefined {
  porId ??= new Map(RITUAIS.map((x) => [x.id, x]))
  porNome ??= new Map(RITUAIS.map((x) => [semAcento(x.nome), x]))
  return porId.get(r.catalogId) ?? porNome.get(semAcento(r.name).trim())
}
