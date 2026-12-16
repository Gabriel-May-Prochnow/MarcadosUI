// Estado global da interface (runas do Svelte 5).
// Os componentes leem e alteram `ficha.agente` diretamente; o salvamento automático fica em Ficha.svelte.

import { calcular, type Calculado } from './calculos'
import type { Agente } from './esquema'
import { adicionarRolagem, limparRolagens, listarRolagens, type Rolagem } from './armazenamento'

// ---------- Rota (hash) ----------

export type Rota = { pagina: 'lista' } | { pagina: 'ficha'; id: string }

function lerRota(): Rota {
  const m = location.hash.match(/^#\/agente\/([^/?#]+)/)
  return m ? { pagina: 'ficha', id: decodeURIComponent(m[1]) } : { pagina: 'lista' }
}

export const navegacao = $state({ rota: lerRota() })
window.addEventListener('hashchange', () => {
  navegacao.rota = lerRota()
})

export function irPara(rota: Rota) {
  location.hash = rota.pagina === 'ficha' ? `#/agente/${encodeURIComponent(rota.id)}` : '#/'
}

// ---------- Ficha aberta ----------

class EstadoFicha {
  agente = $state<Agente | null>(null)
  calc = $derived<Calculado | null>(this.agente ? calcular(this.agente) : null)
}

export const ficha = new EstadoFicha()

// ---------- Avisos (toasts) ----------

export interface Aviso {
  id: number
  tipo: 'rolagem' | 'erro' | 'info'
  titulo: string
  texto?: string
  rolagem?: Rolagem
}

let proximoAviso = 1
export const avisos = $state<Aviso[]>([])

export function avisar(aviso: Omit<Aviso, 'id'>, duracaoMs = 6000) {
  const id = proximoAviso++
  avisos.push({ ...aviso, id })
  if (avisos.length > 4) avisos.shift()
  setTimeout(() => fecharAviso(id), duracaoMs)
}

export function fecharAviso(id: number) {
  const i = avisos.findIndex((a) => a.id === id)
  if (i >= 0) avisos.splice(i, 1)
}

// ---------- Log de rolagens ----------

export const log = $state({ aberto: false, carregado: false, rolagens: [] as Rolagem[] })

export async function carregarLog() {
  if (log.carregado) return
  log.rolagens = await listarRolagens()
  log.carregado = true
}

export async function registrarRolagem(rolagem: Omit<Rolagem, 'createdAt' | 'sheetId' | 'characterName'>) {
  const agente = ficha.agente
  const completa: Rolagem = {
    ...rolagem,
    sheetId: agente?.id ?? '',
    characterName: agente?.info.name || 'Agente sem nome',
    createdAt: new Date().toISOString(),
  }
  avisar({ tipo: 'rolagem', titulo: completa.label, rolagem: completa })
  try {
    const salva = await adicionarRolagem(completa)
    if (log.carregado) {
      log.rolagens.push(salva)
      if (log.rolagens.length > 300) log.rolagens.shift()
    }
  } catch (e) {
    console.error('Falha ao salvar rolagem', e)
  }
}

export async function apagarLog() {
  await limparRolagens()
  log.rolagens = []
}
