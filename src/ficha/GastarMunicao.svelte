<script lang="ts">
  // Quanto dura a munição e o botão de gastar uma cena (ou repor, quando acaba).
  import type { Item } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { acabou, textoRestante } from '../lib/municao'
  import { gastarMunicao } from '../lib/rolagens'

  let { item, comNome = false }: { item: Item; comNome?: boolean } = $props()
  const vazia = $derived(acabou(item))
</script>

<div class="municao">
  <span class="nome">{#if comNome}<strong>{item.name || 'Munição'}</strong>{/if} <span class:vazia>{vazia ? 'Acabou' : `Dá para ${textoRestante(item)}`}</span></span>
  {#if !ficha.somenteLeitura}
    {#if vazia}
      <button onclick={() => (item.packSpent = 0)} aria-label="Repor {item.name}">Repor</button>
    {:else}
      <button onclick={() => gastarMunicao(item)} aria-label="Gastar munição: {item.name}">Gastar munição</button>
    {/if}
  {/if}
</div>

<style>
  .municao {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-width: 0;
  }
  .nome {
    padding-left: var(--space-2);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .nome strong {
    display: block;
    color: var(--texto);
  }
  .vazia {
    color: var(--aviso);
  }
  button {
    flex: none;
    min-height: 44px;
    white-space: nowrap;
  }
</style>
