<script lang="ts">
  // No cartão do token: os números da ameaça ou da criatura de onde ele veio. O catálogo só é lido ao abrir.
  import { numerosDaCriatura } from '../lib/mesa/ameacas'
  import type { TesteMesa, Token } from '../lib/mesa/cena'
  import FichaAmeaca from './FichaAmeaca.svelte'

  let { token, rolar }: { token: Token; rolar: (nome: string, teste: TesteMesa) => void } = $props()

  let aberto = $state(false)
</script>

<details bind:open={aberto}>
  <summary>Testes e resistências</summary>
  {#if aberto && token.criatura}
    <FichaAmeaca ameaca={numerosDaCriatura(token.nome, token.criatura)} {rolar} />
    {#if token.criatura.notas}<p class="notas">{token.criatura.notas}</p>{/if}
  {:else if aberto}
    {#await import('../lib/catalogo/ameacas') then { AMEACAS }}
      {@const ameaca = AMEACAS.find((a) => a.id === token.ameaca)}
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
  .notas {
    margin-top: var(--space-2);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
