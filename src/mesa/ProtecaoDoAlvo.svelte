<script lang="ts">
  // Cobertura e camuflagem de quem é atacado, fechadas até o mestre precisar delas.
  import { untrack } from 'svelte'
  import type { Token } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'

  let { mestre, alvo, de }: { mestre: SalaMestre; alvo: Token; de: string[] } = $props()

  const p = $derived(mestre.protecaoDe(alvo, de))
  let aberto = $state(untrack(() => p.cobertura || p.camuflagem > 0))
  const camuflar = (quanto: 20 | 50) => mestre.proteger(alvo, { ...p, camuflagem: p.camuflagem === quanto ? 0 : quanto })
</script>

<details bind:open={aberto}>
  <summary>Cobertura ou camuflagem</summary>
  <div role="group" aria-label="Proteção de {alvo.nome || 'quem é atacado'}">
    <button aria-pressed={p.cobertura} onclick={() => mestre.proteger(alvo, { ...p, cobertura: !p.cobertura })}>Cobertura, +5</button>
    <button aria-pressed={p.camuflagem === 20} onclick={() => camuflar(20)}>Camuflagem, 20%</button>
    <button aria-pressed={p.camuflagem === 50} onclick={() => camuflar(50)}>Total, 50%</button>
  </div>
</details>

<style>
  details {
    grid-column: 1 / -1;
  }
  summary {
    min-height: 32px;
    align-content: center;
    color: var(--texto-suave);
    cursor: pointer;
  }
  div {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  button {
    padding: var(--space-1) var(--space-2);
  }
  button[aria-pressed='true'] {
    border-color: var(--destaque);
    background: var(--destaque);
    color: var(--sobre-destaque);
  }
</style>
