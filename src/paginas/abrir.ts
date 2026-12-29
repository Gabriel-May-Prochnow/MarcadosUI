// Cada página do site é um arquivo à parte, baixado quando abre: quem vem ver uma ficha não espera pela mesa.
// O `sw.js` guarda todas neste aparelho logo depois da primeira visita.

import type { Component } from 'svelte'
import type { Rota } from '../lib/estado.svelte'

export type PaginaSeparada = Exclude<Rota['pagina'], 'lista'>
/** Cada página usa só o que é dela. */
type Pagina = Component<{ id: string; codigo: string; passo: string }>

const PAGINAS: Record<PaginaSeparada, () => Promise<{ default: unknown }>> = {
  ficha: () => import('./Ficha.svelte'),
  criar: () => import('./Criar.svelte'),
  nivel: () => import('./PassarNivel.svelte'),
  campanhas: () => import('./Campanhas.svelte'),
  campanha: () => import('./Campanha.svelte'),
  convite: () => import('./Convite.svelte'),
  mesa: () => import('./Mesa.svelte'),
}

const abertas = new Map<PaginaSeparada, Promise<Pagina>>()

export function abrirPagina(pagina: PaginaSeparada): Promise<Pagina> {
  let p = abertas.get(pagina)
  if (!p) {
    p = PAGINAS[pagina]().then((m) => m.default as Pagina)
    // Depois de uma falha, a próxima vez tenta de novo.
    p.catch(() => abertas.delete(pagina))
    abertas.set(pagina, p)
  }
  return p
}
