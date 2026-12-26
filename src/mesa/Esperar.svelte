<script lang="ts">
  // "Esperar…", no cartão da vez: atrasar ou preparar uma ação, com uma frase sobre cada.
  import type { ModoEspera } from '../lib/mesa/iniciativa'

  let { desligado = false, esperar }: { desligado?: boolean; esperar: (como: ModoEspera) => void } = $props()

  let aberto = $state(false)
</script>

<button aria-expanded={aberto} onclick={() => (aberto = !aberto)}>Esperar…</button>
{#if aberto}
  <div class="opcoes">
    <button disabled={desligado} onclick={() => esperar('atrasar')}><strong>Atrasar</strong><small>Joga mais tarde, depois de quem quiser.</small></button>
    <button disabled={desligado} onclick={() => esperar('preparar')}><strong>Preparar uma ação</strong><small>Reage quando acontecer o que combinou.</small></button>
  </div>
{/if}

<style>
  .opcoes {
    display: grid;
    flex-basis: 100%;
    order: -1;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .opcoes button {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    padding: var(--space-2);
    text-align: left;
  }
  small {
    color: var(--texto-suave);
  }
</style>
