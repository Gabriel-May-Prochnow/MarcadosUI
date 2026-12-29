<script lang="ts">
  // O que está mudando os dados do ataque. Tocar desliga: a mesa só conta posição e condições, quem joga decide.
  import { nomeDosDados, type Ajuste } from '../lib/mesa/posicao'

  let { ajustes, desligados = $bindable() }: { ajustes: Ajuste[]; desligados: string[] } = $props()

  const unicos = $derived(ajustes.filter((a, i) => ajustes.findIndex((x) => x.motivo === a.motivo) === i))
  const trocar = (motivo: string) => (desligados = desligados.includes(motivo) ? desligados.filter((m) => m !== motivo) : [...desligados, motivo])
</script>

{#if unicos.length}
  <div class="ajustes" role="group" aria-label="Dados a mais ou a menos no ataque">
    {#each unicos as a (a.motivo)}
      {@const vale = !desligados.includes(a.motivo)}
      <button aria-pressed={vale} class:menos={a.dados < 0} onclick={() => trocar(a.motivo)} title={vale ? 'Tocar para não contar' : 'Tocar para contar'}>{a.motivo} <b>{nomeDosDados(a.dados)}</b></button>
    {/each}
  </div>
{/if}

<style>
  .ajustes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  button {
    min-height: 36px;
    padding: 2px var(--space-2);
    font-size: var(--texto-p);
    border-color: var(--sucesso);
  }
  .menos {
    border-color: var(--aviso);
  }
  [aria-pressed='false'] {
    border-color: var(--borda);
    color: var(--texto-suave);
    text-decoration: line-through;
  }
</style>
