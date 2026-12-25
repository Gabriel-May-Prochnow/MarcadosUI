<script lang="ts">
  // Um poder do catálogo: nome, custo, página e a descrição guardada na conta (com "Ler mais").
  import { textoFonte, type PoderCatalogo } from '../lib/catalogo'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { paragrafos, trecho } from '../lib/descricoesTexto'

  let { poder, motivo = '' }: { poder: PoderCatalogo; motivo?: string } = $props()
  const texto = $derived(descricaoDe(poder.id))
  const curto = $derived(trecho(texto, 220))
  let lendo = $state(false)
</script>

<div class="poder">
  <p class="nome">
    <strong>{poder.nome}</strong>
    <small>{[motivo, poder.custo, textoFonte(poder.fonte)].filter(Boolean).join(' · ')}</small>
  </p>
  {#if texto}
    {#if lendo}
      {#each paragrafos(texto) as p, i (i)}<p class="texto">{p}</p>{/each}
    {:else}
      <p class="texto">{curto.texto}</p>
    {/if}
    {#if curto.cortado}
      <button type="button" class="ler" aria-expanded={lendo} onclick={() => (lendo = !lendo)}>{lendo ? 'Ler menos' : 'Ler mais'}</button>
    {/if}
  {/if}
</div>

<style>
  .nome {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--space-2);
    margin: 0;
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .texto {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
    white-space: pre-line;
  }
  .ler {
    padding: 0;
    border: none;
    background: none;
    color: var(--destaque-forte);
    font-size: var(--texto-p);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
</style>
