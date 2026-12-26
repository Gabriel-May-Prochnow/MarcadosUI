<script lang="ts">
  // Bônus de +1d6 guardados no interlúdio. Tocar em "Usar" soma um deles ao próximo teste em que vale.
  import { ficha } from '../lib/estado.svelte'
  import { BONUS_GUARDADOS, limiteDoBonus } from '../lib/interludio'
  import { acabarMissao } from '../lib/rolagens'

  /** `status`: no painel de Status; nas outras partes da ficha, só aparece no celular. */
  let { status = false }: { status?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const guardados = $derived(BONUS_GUARDADOS.filter((b) => agente.restBonuses[b.chave] > 0))
</script>

{#if guardados.length}
  <div class="bonus" class:repetido={!status} role="group" aria-label="Bônus do interlúdio">
    {#each guardados as b (b.chave)}
      {@const armado = ficha.bonusArmado === b.chave}
      <div class="linha" class:armado>
        <span class="nome">
          <span><strong>{b.nome}</strong> +1d6 <b>{agente.restBonuses[b.chave]}<small>/{limiteDoBonus(agente, b.chave)}</small></b></span>
          <small>{armado ? `Entra no próximo teste de ${b.atributos.join(', ')}` : b.atributos.join(', ')}</small>
        </span>
        <button aria-pressed={armado} onclick={() => (ficha.bonusArmado = armado ? null : b.chave)} aria-label="{armado ? 'Não usar' : 'Usar'} o bônus de {b.nome}">
          {armado ? 'Cancelar' : 'Usar'}
        </button>
      </div>
    {/each}
    {#if status && !ficha.somenteLeitura}
      <button class="fim" onclick={acabarMissao}>Fim da missão: apagar os bônus</button>
    {/if}
  </div>
{/if}

<style>
  .bonus {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .repetido {
    margin-bottom: var(--space-3);
  }
  .linha {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .armado {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 14%, var(--bg-campo));
  }
  .nome {
    display: flex;
    flex-direction: column;
  }
  .nome > small {
    color: var(--texto-suave);
  }
  .nome b {
    margin-left: var(--space-1);
  }
  .linha button {
    min-width: 84px;
    min-height: 44px;
  }
  .fim {
    align-self: flex-start;
    background: none;
    border: none;
    padding: var(--space-2) 0;
    color: var(--texto-suave);
    font-size: var(--texto-p);
    text-decoration: underline;
  }
  /* No computador, o Status está ao lado: não precisa repetir. */
  @media (min-width: 761px) {
    .repetido {
      display: none;
    }
  }
</style>
