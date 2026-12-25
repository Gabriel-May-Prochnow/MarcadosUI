<script lang="ts">
  // No cartão do token: os números da ameaça de onde ele veio. O catálogo só é lido ao abrir.
  import type { TesteMesa } from '../lib/mesa/cena'
  import FichaAmeaca from './FichaAmeaca.svelte'

  let { id, rolar }: { id: string; rolar: (nome: string, teste: TesteMesa) => void } = $props()

  let aberto = $state(false)
</script>

<details bind:open={aberto}>
  <summary>Testes e resistências</summary>
  {#if aberto}
    {#await import('../lib/catalogo/ameacas') then { AMEACAS }}
      {@const ameaca = AMEACAS.find((a) => a.id === id)}
      {#if ameaca}<FichaAmeaca {ameaca} {rolar} />{:else}<p>Esta ameaça não está mais no catálogo.</p>{/if}
    {:catch}
      <p>Não foi possível abrir. Confira a internet e tente de novo.</p>
    {/await}
  {/if}
</details>

<style>
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  details[open] > summary {
    margin-bottom: var(--space-2);
  }
  p {
    margin: 0;
  }
</style>
