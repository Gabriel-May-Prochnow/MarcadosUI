<script lang="ts">
  // Diário do grupo (todos leem; o mestre edita e os jogadores acrescentam) e anotações só do mestre.
  import { LETRAS_DIARIO, LETRAS_TRECHO } from '../lib/mesa/protocolo'
  import type { Sala, SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, mestre, jogador }: { sala: Sala; mestre: SalaMestre | null; jogador: SalaJogador | null } = $props()

  let trecho = $state('')

  function escrever(e: SubmitEvent) {
    e.preventDefault()
    if (!trecho.trim()) return
    jogador!.escreverNoDiario(trecho.trim())
    trecho = ''
  }
</script>

<section class="painel cartao-mesa diario" aria-label="Diário">
  {#if mestre}
    <label>
      Diário do grupo
      <textarea rows="9" maxlength={LETRAS_DIARIO} value={mestre.diario} oninput={(e) => mestre.mudarDiario(e.currentTarget.value)}></textarea>
    </label>
    <p class="fraco">Os jogadores leem na mesa e podem acrescentar.</p>
    <label>
      Só para você
      <textarea rows="7" maxlength={LETRAS_DIARIO} value={mestre.notas} oninput={(e) => mestre.mudarNotas(e.currentTarget.value)}></textarea>
    </label>
  {:else}
    {#if sala.diario.trim()}<p class="texto">{sala.diario}</p>{:else}<p class="fraco">O diário está vazio.</p>{/if}
    <form onsubmit={escrever}>
      <label>
        Acrescentar ao diário
        <textarea rows="3" maxlength={LETRAS_TRECHO} bind:value={trecho}></textarea>
      </label>
      <button disabled={!trecho.trim()}>Acrescentar</button>
    </form>
  {/if}
</section>

<style>
  .diario {
    width: min(400px, calc(100vw - 2 * var(--space-3)));
  }
  label,
  form {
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
