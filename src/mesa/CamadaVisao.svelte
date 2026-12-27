<script lang="ts">
  // O que os olhos do jogador não alcançam: escuro, ou só apagado onde ele já viu.
  import type { MapaNaCena } from '../lib/mesa/cena'
  import type { Vista } from '../lib/mesa/visao'
  import { Camada, mesmasVistas, pintarVista, SOBRA, type Lembranca } from './telas'

  interface Props {
    vistas: Vista[]
    /** null = não lembrar. */
    lembranca: Lembranca | null
    /** Muda quando o mapa ou o tamanho dele é outro. */
    mapa: string
    /** Onde está cada mapa da cena. */
    mapas: MapaNaCena[]
    largura: number
    altura: number
  }
  let { vistas, lembranca, mapa, mapas, largura, altura }: Props = $props()

  /** Quanto do escuro sai de cima do que já foi visto. */
  const JA_VISTO = 0.37

  let lugar: HTMLDivElement
  let camada: Camada
  let feita: { vistas: Vista[]; mapa: string; lembranca: Lembranca | null } | undefined

  $effect(() => {
    // A cena chega inteira a cada mudança do mestre: quase sempre a vista é a mesma.
    if (feita && feita.mapa === mapa && feita.lembranca === lembranca && mesmasVistas(feita.vistas, vistas)) return
    camada ??= new Camada(lugar)
    if (feita?.mapa !== mapa) camada.recomecar(largura, altura)
    else camada.cobrir()
    feita = { vistas, mapa, lembranca }
    const { g } = camada
    g.globalCompositeOperation = 'destination-out'
    if (lembranca) {
      lembranca.usar(mapa, largura, altura, mapas)
      g.globalAlpha = JA_VISTO
      g.drawImage(lembranca.tela, -SOBRA, -SOBRA, largura + SOBRA * 2, altura + SOBRA * 2)
      g.globalAlpha = 1
      // Entra para a próxima pintura; nesta, está à vista.
      lembranca.guardar(vistas)
    }
    for (const v of vistas) pintarVista(g, v)
    camada.mostrar()
  })
</script>

<div class="camada" bind:this={lugar} data-camada="visao" aria-hidden="true" style:inset="{-SOBRA}px"></div>
