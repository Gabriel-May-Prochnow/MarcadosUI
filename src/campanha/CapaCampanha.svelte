<script lang="ts">
  // Capa da campanha: a imagem escolhida pelo mestre ou, sem ela, o símbolo do tema. Sempre 2 por 1,
  // para o enquadramento escolhido valer igual em todo lugar.
  import type { Campanha } from '../lib/campanhaMapeamento'
  import { tema } from '../lib/tema.svelte'
  import FotoEnquadrada from '../componentes/FotoEnquadrada.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'

  let { campanha }: { campanha: Pick<Campanha, 'theme' | 'photo' | 'photoFocus'> } = $props()
</script>

<span class="capa">
  {#if campanha.photo}
    <FotoEnquadrada url={campanha.photo} foco={campanha.photoFocus} />
  {:else}
    <span class="selo"><Simbolo elemento={campanha.theme || tema.site} tamanho={150} selo /></span>
  {/if}
</span>

<style>
  .capa {
    position: relative;
    display: grid;
    place-items: center;
    aspect-ratio: 2;
    overflow: hidden;
    background: var(--fundo-pagina), var(--bg);
    color: var(--destaque-forte);
  }
  .selo {
    position: absolute;
    display: grid;
    opacity: 0.55;
  }
</style>
