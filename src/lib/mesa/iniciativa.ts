// Ordem de iniciativa da cena. Puro, testado no Vitest.

import type { Cena, Iniciativa } from './cena'

/** Do maior para o menor; quem ainda não tem valor fica no fim. Empates mantêm a ordem de entrada. */
function ordenar(ini: Iniciativa) {
  ini.ordem.sort((a, b) => (b.valor ?? -Infinity) - (a.valor ?? -Infinity) || 0)
}

/** Põe os tokens na ordem, começando a contagem se preciso; quem já está nela continua como estava. */
export function porNaIniciativa(cena: Cena, ids: string[]) {
  cena.iniciativa ??= { rodada: 1, vez: null, ordem: [] }
  for (const id of ids) if (!cena.iniciativa.ordem.some((o) => o.id === id)) cena.iniciativa.ordem.push({ id, valor: null })
}

export function definirIniciativa(ini: Iniciativa, id: string, valor: number | null) {
  const item = ini.ordem.find((o) => o.id === id)
  if (!item) return
  item.valor = valor
  ordenar(ini)
}

/** Tira da ordem; se era a vez dele, passa para o seguinte. */
export function tirarDaIniciativa(ini: Iniciativa, ids: string[]) {
  if (ini.vez && ids.includes(ini.vez)) {
    const i = ini.ordem.findIndex((o) => o.id === ini.vez)
    const seguinte = [...ini.ordem.slice(i), ...ini.ordem.slice(0, i)].find((o) => !ids.includes(o.id))
    if (seguinte && ini.ordem.indexOf(seguinte) < i) ini.rodada++
    ini.vez = seguinte?.id ?? null
  }
  ini.ordem = ini.ordem.filter((o) => !ids.includes(o.id))
}

/** Passa a vez (1) ou volta (-1). Ao dar a volta na lista, a rodada muda. */
export function passarVez(ini: Iniciativa, sentido: 1 | -1) {
  const n = ini.ordem.length
  if (!n) return
  const atual = ini.ordem.findIndex((o) => o.id === ini.vez)
  if (atual < 0) {
    if (sentido === 1) ini.vez = ini.ordem[0].id
    return
  }
  const novo = atual + sentido
  if (novo < 0 && ini.rodada === 1) {
    ini.vez = null
    return
  }
  if (novo < 0) ini.rodada--
  if (novo >= n) ini.rodada++
  ini.vez = ini.ordem[(novo + n) % n].id
}
