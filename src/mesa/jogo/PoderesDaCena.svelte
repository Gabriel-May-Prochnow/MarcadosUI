<script lang="ts">
  // As habilidades de botão que um personagem pode usar agora nesta cena, fechadas até tocar.
  import type { PoderNaCena } from '../../lib/mesa/jogo.svelte'

  let { poderes, usar }: { poderes: PoderNaCena[]; usar: (p: PoderNaCena) => void } = $props()
  const botoes = $derived(poderes.filter((p) => !p.acao))
</script>

{#if botoes.length}
  <details>
    <summary>Habilidades ({botoes.length})</summary>
    {#each botoes as p (p.chave)}
      <div>
        <span>{p.nome}<small>{p.dica}{p.pode ? '' : ' Faltam PE.'}</small></span>
        <button disabled={!p.pode} onclick={() => usar(p)} aria-label="{p.nome}: usar">{p.custo ? `Usar ${p.custo} PE` : 'Parar'}</button>
      </div>
    {/each}
  </details>
{/if}

<style>
  details {
    width: 100%;
  }
  summary {
    min-height: 36px;
    align-content: center;
    cursor: pointer;
  }
  div {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-block: var(--space-1);
  }
  span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  button {
    flex: none;
    min-height: 40px;
  }
</style>
