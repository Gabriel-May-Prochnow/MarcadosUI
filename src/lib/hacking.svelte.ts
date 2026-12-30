// A cena de hacking em andamento, uma por ficha: pode durar sessões, então fica guardada neste aparelho.
import { ficha } from './estado.svelte'
import { novoHacking, type Hacking } from './hacking'

const CHAVE = 'ficha-op:hacking:'

class EstadoHacking {
  atual = $state<Hacking | null>(null)
  dona = ''
}
export const hacking = new EstadoHacking()

export function lerHacking(id: string) {
  if (hacking.dona === id) return
  hacking.dona = id
  hacking.atual = null
  try {
    const guardado = JSON.parse(localStorage.getItem(CHAVE + id) ?? 'null') as Hacking | null
    if (guardado && Array.isArray(guardado.feitos)) hacking.atual = { ...novoHacking(guardado.nome, guardado.max, 0), ...guardado }
  } catch {
    // Sem o guardado, começa do zero.
  }
}

export function guardarHacking() {
  if (!hacking.dona) return
  try {
    if (hacking.atual) localStorage.setItem(CHAVE + hacking.dona, JSON.stringify(hacking.atual))
    else localStorage.removeItem(CHAVE + hacking.dona)
  } catch {
    // Aparelho sem espaço: vale enquanto a página estiver aberta.
  }
}

/** Muda a cena só se ela ainda é a desta ficha: os dados 3D param um pouco depois. */
export function mudarHacking(id: string, mudar: (h: Hacking) => void) {
  if (hacking.dona !== id || !hacking.atual || ficha.agente?.id !== id) return
  mudar(hacking.atual)
  guardarHacking()
}
