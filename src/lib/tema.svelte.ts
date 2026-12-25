// Tema em uso. O do site fica guardado neste aparelho; a página de uma ficha com tema próprio usa o dela.
import { ficha, navegacao } from './estado.svelte'
import { ehTema, TEMA_PADRAO, type Tema } from './temas'

/** A mesma chave é lida pelo script do `index.html`, para a página já abrir na cor certa. */
const CHAVE = 'ficha-op:tema'

function lerTema(): Tema {
  try {
    const v = localStorage.getItem(CHAVE)
    return ehTema(v) ? v : TEMA_PADRAO
  } catch {
    return TEMA_PADRAO
  }
}

class EstadoTema {
  site = $state<Tema>(lerTema())
  /** Janela de escolha do tema do site aberta. */
  escolhendo = $state(false)
  /** O da ficha aberta, na página dela ou ao lado do mapa. */
  daFicha = $derived<Tema>(ficha.agente?.theme || this.site)
  /** O tema da tela inteira agora. */
  atual = $derived<Tema>(navegacao.rota.pagina === 'ficha' ? this.daFicha : this.site)

  mudarSite(t: Tema) {
    this.site = t
    try {
      localStorage.setItem(CHAVE, t)
    } catch {
      // Navegador sem armazenamento: o tema vale só até fechar a página.
    }
  }
}

export const tema = new EstadoTema()

// Outra aba do site mudou o tema.
window.addEventListener('storage', (e) => {
  if (e.key === CHAVE && ehTema(e.newValue)) tema.site = e.newValue
})
