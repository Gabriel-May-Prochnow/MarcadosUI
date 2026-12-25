<script lang="ts">
  // Diário do grupo (todos leem, o mestre escreve) e anotações só do mestre.
  import { LETRAS_DIARIO } from '../lib/mesa/protocolo'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, mestre }: { sala: Sala; mestre: SalaMestre | null } = $props()
</script>

<section class="painel cartao-mesa diario" aria-label="Diário">
  {#if mestre}
    <label>
      Diário do grupo
      <textarea rows="9" maxlength={LETRAS_DIARIO} value={mestre.diario} oninput={(e) => mestre.mudarDiario(e.currentTarget.value)}></textarea>
    </label>
    <p class="fraco">Os jogadores leem na mesa.</p>
    <label>
      Só para você
      <textarea rows="7" maxlength={LETRAS_DIARIO} value={mestre.notas} oninput={(e) => mestre.mudarNotas(e.currentTarget.value)}></textarea>
    </label>
  {:else if sala.diario.trim()}
    <p class="texto">{sala.diario}</p>
  {:else}
    <p class="fraco">O mestre ainda não escreveu nada no diário.</p>
  {/if}
</section>

<style>
  .diario {
    width: min(400px, calc(100vw - 2 * var(--space-3)));
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  label,
  .fraco {
    color: var(--texto-suave);
  }
  .texto {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
