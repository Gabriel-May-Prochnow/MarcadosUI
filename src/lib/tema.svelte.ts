// Tema em uso. O do site fica guardado neste aparelho; a página de uma ficha ou
// de uma campanha com tema próprio usa o dela.
import { ficha, navegacao } from './estado.svelte'
import { ehTema, temaDaAfinidade, TEMA_PADRAO, type Afinidade, type Tema } from './temas'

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
  /** O da campanha aberta (página dela, convite ou mesa), escolhido pelo mestre. */
  #daCampanha = $state<Tema | ''>('')
  /** Quem pôs o tema da campanha por último. Sem runa: ao desmontar, o Svelte lê o valor antigo das runas. */
  #dono: symbol | null = null
  /** O da página, sem contar o de uma ficha. */
  daPagina = $derived<Tema>(this.#daCampanha || this.site)
  /** O da ficha aberta, na página dela ou ao lado do mapa. */
  daFicha = $derived<Tema>(ficha.agente?.theme || this.daPagina)
  /** O tema da tela inteira agora. */
  atual = $derived<Tema>(navegacao.rota.pagina === 'ficha' ? this.daFicha : this.daPagina)

  /** Usa o tema de uma campanha enquanto a página dela está aberta; devolve como parar (para um `$effect`). */
  usarDaCampanha(t: Tema | '') {
    const eu = (this.#dono = Symbol())
    this.#daCampanha = t
    // A próxima página pode ter posto o dela antes de esta sair.
    return () => {
      if (this.#dono === eu) this.#daCampanha = ''
    }
  }

  /** O tema do site antes de uma afinidade mudá-lo, para voltar se a pessoa desistir dela. */
  #antesDaAfinidade: Tema | null = null

  /** Escolher uma afinidade muda o tema do site (pedido do usuário); desistir dela traz de volta o de antes. */
  seguirAfinidade(de: Afinidade, para: Afinidade) {
    const antes = temaDaAfinidade(de)
    const novo = temaDaAfinidade(para)
    if (novo === antes) return
    // Se a pessoa trocou o tema à mão no meio do caminho, é esse que volta.
    if (!antes || this.site !== antes) this.#antesDaAfinidade = this.site
    if (novo) this.mudarSite(novo)
    else if (this.#antesDaAfinidade) this.mudarSite(this.#antesDaAfinidade)
  }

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
