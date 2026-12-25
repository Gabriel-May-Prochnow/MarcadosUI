<script lang="ts">
  // Mapa do jogador quando há névoa ou visão por personagem: só as partes que o mestre já mandou.
  import type { MapaEmPedacos } from '../lib/mesa/pedacos'

  let { pedacos }: { pedacos: MapaEmPedacos } = $props()
  let mapa: HTMLDivElement
  let tampa: HTMLDivElement

  $effect(() => pedacos.ligar(mapa, tampa))
</script>

<div class="partes" bind:this={mapa}></div>
<!-- Por cima da grade e dos desenhos, como a névoa. -->
<div class="partes tampa" bind:this={tampa}></div>

<style>
  .partes {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .tampa {
    z-index: 2;
  }
</style>
