// Mudanças da ficha que ainda não chegaram à conta quando a página foi fechada ou escondida. Ficam neste
// aparelho até a conta confirmar; se a página fechou antes, entram na próxima vez que a ficha abrir.

import type { Agente } from './esquema'
import { aplicarMudancas, diferencas, type Mudanca } from './mesa/mudancas'

/** Só o dono muda, ou a gravação refaz. */
const DE_CONTROLE = ['ownerId', 'campaignId', 'sharing', 'updatedAt']
/** O que o mestre costuma mudar pela mesa e pelo Escudo. */
const DO_MESTRE = ['resources', 'conditions', 'sanityLost']
const ehDoMestre = ({ caminho }: Mudanca) => DO_MESTRE.includes(caminho[0]) || (caminho[0] === 'scene' && ['tempPv', 'tempPe', 'lastingPe'].includes(String(caminho[1])))
/** Depois disto, mudar a ficha sozinha seria uma surpresa. */
const VALIDADE = 7 * 24 * 60 * 60 * 1000

export interface NaoSalva {
  /** `updatedAt` da versão que não chegou. */
  quando: string
  mudancas: Mudanca[]
}

export function oQueMudou(antes: Agente, depois: Agente): Mudanca[] {
  return diferencas(antes, depois).filter((m) => !DE_CONTROLE.includes(m.caminho[0]))
}

/** A versão que veio de fora com as mudanças daqui por cima: no mesmo ponto vale a daqui. */
export function porCima(deFora: Agente, mudancas: Mudanca[]): Agente {
  const novo = structuredClone(deFora)
  aplicarMudancas(novo as unknown as Record<string, unknown>, mudancas)
  return novo
}

/** A ficha da conta com o que faltou salvar, ou null se não há nada a fazer. */
export function recuperar(daConta: Agente, n: NaoSalva, agora = Date.now()): Agente | null {
  if (daConta.updatedAt === n.quando || agora - Date.parse(n.quando) > VALIDADE) return null
  // Alguém mexeu depois: a Vida e as condições de agora valem mais que as de antes.
  const mudancas = daConta.updatedAt > n.quando ? n.mudancas.filter((m) => !ehDoMestre(m)) : n.mudancas
  return mudancas.length ? porCima(daConta, mudancas) : null
}

const chave = (uid: string, id: string) => `ficha-op:falta-salvar:${uid}:${id}`

export function guardarNaoSalva(uid: string, id: string, n: NaoSalva) {
  try {
    localStorage.setItem(chave(uid, id), JSON.stringify(n))
  } catch (e) {
    console.warn('Não deu para guardar a mudança neste aparelho', e)
  }
}

export function lerNaoSalva(uid: string, id: string): NaoSalva | null {
  try {
    return JSON.parse(localStorage.getItem(chave(uid, id)) ?? 'null')
  } catch {
    return null
  }
}

/** Com `quando`, só o que é até essa versão: uma mais nova ainda pode estar esperando. */
export function esquecerNaoSalva(uid: string, id: string, quando?: string) {
  if (quando === undefined || (lerNaoSalva(uid, id)?.quando ?? '') <= quando) localStorage.removeItem(chave(uid, id))
}
