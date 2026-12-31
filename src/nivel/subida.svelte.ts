// Rascunho de "Passar de nível": a ficha como está na conta ou no aparelho e as escolhas da pessoa,
// guardadas no aparelho a cada mudança. A ficha só muda no fim, em `PassarNivel.svelte`.

import type { Agente } from '../lib/esquema'
import { arrumarSubida, escolhasDaSubida, novaSubida, passarDeNivel, situacaoDe, subidaSchema, type Subida } from '../lib/nivel'

const chave = (id: string) => `ficha-op:nivel:${id}`

class EstadoSubida {
  agente = $state.raw<Agente | null>(null)
  s = $state.raw<Subida | null>(null)
  /** Passo mais adiante já aberto: só até ele a tela marca o que falta. */
  ate = $state(0)
  x = $derived(this.agente && this.s ? situacaoDe(this.agente, this.s) : null)
  /** A ficha como vai ficar, sem as descrições. */
  novo = $derived(this.agente && this.s ? passarDeNivel(this.agente, this.s) : null)

  /** O que as habilidades deixam aprender com este nível. */
  ensinadas = $derived(this.agente && this.s ? escolhasDaSubida(this.agente, this.s) : [])

  /** Abre a ficha, com o rascunho guardado se ele ainda servir para o NEX dela. */
  abrir(agente: Agente) {
    let s = novaSubida(agente)
    let ate = 0
    try {
      const guardado = JSON.parse(localStorage.getItem(chave(agente.id)) ?? 'null')
      const lido = subidaSchema.safeParse(guardado?.s)
      if (lido.success && lido.data.de === agente.nex) {
        s = arrumarSubida(agente, lido.data)
        ate = Number(guardado.ate) || 0
      }
    } catch (erro) {
      console.warn('Rascunho de nível não pôde ser lido', erro)
    }
    this.agente = agente
    this.s = s
    this.ate = ate
  }

  escolher(mudanca: Partial<Subida>) {
    if (!this.agente || !this.s) return
    this.s = arrumarSubida(this.agente, { ...this.s, ...mudanca })
    this.guardar()
  }

  avancar(passo: number) {
    if (passo <= this.ate) return
    this.ate = passo
    this.guardar()
  }

  guardar() {
    if (!this.agente || !this.s) return
    try {
      localStorage.setItem(chave(this.agente.id), JSON.stringify({ s: this.s, ate: this.ate }))
    } catch {
      // Sem espaço ou sem permissão: segue, só não dá para continuar depois.
    }
  }

  /** Apaga o rascunho e começa de novo com a mesma ficha. */
  recomecar() {
    this.apagar()
    if (this.agente) this.abrir(this.agente)
  }

  apagar() {
    if (this.agente) localStorage.removeItem(chave(this.agente.id))
  }

  fechar() {
    this.agente = null
    this.s = null
  }
}

export const subida = new EstadoSubida()
