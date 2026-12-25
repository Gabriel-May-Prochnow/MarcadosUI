<script lang="ts">
  // No cartão do token: mostra no mapa até onde um ataque dele chega e quem dá para acertar.
  // Só aparece na tela de quem está olhando.
  import { ALCANCES, nomeDoAlcance, type AlcanceVisto } from '../lib/mesa/alcance'
  import type { Token } from '../lib/mesa/cena'

  let { token, visto, ver, alvos }: { token: string; visto: AlcanceVisto | null; ver: (v: AlcanceVisto | null) => void; alvos: Token[] } = $props()

  const atual = $derived(ALCANCES.find((a) => visto?.token === token && a.chave === visto.chave))
</script>

<div class="alcances" role="group" aria-label="Ver o alcance no mapa">
  <span class="titulo">Ver o alcance no mapa</span>
  <div class="botoes">
    {#each ALCANCES.filter((a) => a.chave !== 'extremo') as a (a.chave)}
      <button aria-pressed={atual === a} onclick={() => ver(atual === a ? null : { token, chave: a.chave })}>
        {a.nome} <small>{a.metros.toLocaleString('pt-BR')} m</small>
      </button>
    {/each}
  </div>
  {#if atual}
    <p role="status">
      {#if visto?.ataque}{visto.ataque.nome || 'Ataque'} ({nomeDoAlcance(atual.chave).toLowerCase()}).{/if}
      {#if alvos.length}<strong>Alcança {alvos.length}:</strong> {alvos.map((t) => t.nome || 'Token sem nome').join(', ')}{:else}Ninguém nesse alcance.{/if}
    </p>
  {/if}
</div>

<style>
  .alcances {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .titulo,
  small {
    color: var(--texto-suave);
  }
  .botoes {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-1);
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    min-height: 44px;
    padding: var(--space-1);
    line-height: 1.2;
  }
  button[aria-pressed='true'] {
    border-color: var(--sucesso);
    background: color-mix(in srgb, var(--sucesso) 18%, transparent);
  }
  p {
    margin: 0;
    max-height: 5.5em;
    overflow-y: auto;
    overflow-wrap: anywhere;
  }
</style>
