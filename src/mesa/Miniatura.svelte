<script lang="ts">
  // Imagem pequena de um mapa, token ou cena. Quem mostra a lista pede as miniaturas com `pedir`.
  import Icone from '../componentes/Icone.svelte'
  import { iniciais } from '../lib/mesa/cena'
  import type { Guardado, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, item, inteira = false }: { sala: SalaMestre; item: Guardado; /** Sem cortar as bordas. */ inteira?: boolean } = $props()
</script>

{#if item.imagem && item.video && sala.imagens[item.imagem]}
  <!-- svelte-ignore a11y_media_has_caption -->
  <video class:inteira src={sala.imagens[item.imagem]} muted preload="metadata"></video>
{:else if item.imagem && sala.miniaturas[item.imagem]}
  <img class:inteira src={sala.miniaturas[item.imagem]} alt="" draggable="false" />
{:else if item.modelo}
  <span class="bola" style:background={item.modelo.cor}>{iniciais(item.nome)}</span>
{:else}
  <Icone nome={item.imagem ? 'imagem' : 'mapa'} />
{/if}

<style>
  img,
  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .inteira {
    object-fit: contain;
  }
  .bola {
    display: grid;
    place-items: center;
    height: 80%;
    aspect-ratio: 1;
    border-radius: 50%;
    /* O mesmo branco dos tokens no mapa, igual nos cinco temas. */
    color: #fff;
    font-weight: 600;
  }
</style>
