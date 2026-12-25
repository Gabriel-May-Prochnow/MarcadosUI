// Rascunho da criação passo a passo: estado de módulo, guardado no aparelho a cada mudança,
// para a pessoa poder fechar a página e continuar depois.

import { arrumar, escolhasSchema, novasEscolhas, type Escolhas } from '../lib/criacao'
import { tema } from '../lib/tema.svelte'

const CHAVE = 'ficha-op:criacao'

function ler(): { e: Escolhas; ate: number } {
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE) ?? 'null')
    if (guardado) return { e: arrumar(escolhasSchema.parse(guardado.e)), ate: Number(guardado.ate) || 0 }
  } catch (erro) {
    console.warn('Rascunho da criação não pôde ser lido', erro)
  }
  return { e: novasEscolhas(), ate: 0 }
}

/** `ate`: passo mais adiante já aberto; só até ele a tela marca o que falta. */
export const rascunho = $state(ler())

export const temRascunho = () => JSON.stringify(rascunho.e) !== JSON.stringify(novasEscolhas())

export function guardarRascunho() {
  try {
    if (temRascunho()) localStorage.setItem(CHAVE, JSON.stringify(rascunho))
    else localStorage.removeItem(CHAVE)
  } catch {
    // Sem espaço ou sem permissão: a criação segue, só não dá para continuar depois.
  }
}

export function recomecar() {
  Object.assign(rascunho, { e: novasEscolhas(), ate: 0 })
  guardarRascunho()
}

/** Aplica escolhas que mexem em outras (NEX, origem, classe, trilha, perícias, afinidade) e tira o que deixou de valer. */
export function escolher(mudanca: Partial<Escolhas>) {
  const antes = rascunho.e.afinidade
  rascunho.e = arrumar({ ...($state.snapshot(rascunho.e) as Escolhas), ...mudanca })
  tema.seguirAfinidade(antes, rascunho.e.afinidade)
}

/** Liga ou desliga um valor numa lista. */
export const alternar = (lista: string[], valor: string) =>
  lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]
