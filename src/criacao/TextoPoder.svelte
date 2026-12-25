<script lang="ts">
  // Um poder do catálogo: nome, custo, página e a descrição guardada na conta.
  // `inteiro`: a pessoa já tocou para abrir (origem, classe), então o texto vem completo.
  // Sem ele, aparece só o começo, e tocar no nome ou em "Ler mais" abre o resto.
  import { textoFonte, type PoderCatalogo } from '../lib/catalogo'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { paragrafos, trecho } from '../lib/descricoesTexto'

  let { poder, motivo = '', inteiro = false }: { poder: PoderCatalogo; motivo?: string; inteiro?: boolean } = $props()
  const texto = $derived(descricaoDe(poder.id))
  const curto = $derived(trecho(texto, 220))
  const abre = $derived(!inteiro && (curto.cortado || paragrafos(texto).length > 1))
  let lendo = $state(false)
</script>

<div class="poder">
  <p class="nome">
    {#if abre}
      <button type="button" class="abrir" aria-expanded={lendo} onclick={() => (lendo = !lendo)}><strong>{poder.nome}</strong></button>
    {:else}
      <strong>{poder.nome}</strong>
    {/if}
    <small>{[motivo, poder.custo, textoFonte(poder.fonte)].filter(Boolean).join(' · ')}</small>
  </p>
  {#if texto}
    {#if inteiro || lendo}
      {#each paragrafos(texto) as p, i (i)}<p class="texto">{p}</p>{/each}
    {:else}
      <p class="texto">{curto.texto}</p>
      {#if abre}<button type="button" class="ler" aria-label="Ler mais sobre {poder.nome}" onclick={() => (lendo = true)}>Ler mais</button>{/if}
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
  .abrir {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    text-align: left;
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
