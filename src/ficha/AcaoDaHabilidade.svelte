<script lang="ts">
  // Botões do que a habilidade faz na ficha: curar, dar PE temporários, cortar o dano, valer na cena.
  import type { AcaoDaHabilidade, BotaoDaHabilidade } from '../lib/acoesDeHabilidade'
  import { ficha } from '../lib/estado.svelte'
  import type { Habilidade } from '../lib/esquema'
  import { recursoDoGasto } from '../lib/gasto'
  import { nomeBonito } from '../lib/habilidadesAutomaticas'
  import { usarAcao } from '../lib/rolagens'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { h, acao }: { h: Habilidade; acao: AcaoDaHabilidade } = $props()
  const sigla = $derived(recursoDoGasto(ficha.agente!).sigla)
  const nome = $derived(nomeBonito(h) || 'habilidade')
  const custo = (b: BotaoDaHabilidade) => (b.custo ? `${b.custo} ${sigla}` : '')
  let sofrido = $state<number | null>(null)

  function cortar(e: SubmitEvent, b: BotaoDaHabilidade) {
    e.preventDefault()
    if (!sofrido) return
    usarAcao(h, b, sofrido)
    sofrido = null
  }
</script>

<div class="acao" role="group" aria-label={nome}>
  <small>{acao.dica}</small>
  <div class="botoes">
    {#each acao.botoes as b (b.rotulo)}
      {#if b.faz === 'metade'}
        <form onsubmit={(e) => cortar(e, b)}>
          <label>Dano sofrido <CampoNumero bind:valor={sofrido} nulo min={0} max={999} aria-label="Dano sofrido, para {nome}" /></label>
          <button disabled={!sofrido}>{b.menos ? `Tirar ${b.menos}` : 'Tirar metade'} <b>{custo(b)}</b></button>
        </form>
      {:else}
        <button onclick={() => usarAcao(h, b)} aria-label="{nome}: {b.rotulo}{custo(b) ? `, ${custo(b)}` : ''}">
          {#if (b.faz === 'cura' || b.faz === 'rola') && b.dados.includes('d')}<Icone nome="d20" tamanho={14} />{/if}
          {b.rotulo}{#if custo(b)} <b>{custo(b)}</b>{/if}
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .acao {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  small {
    padding: 0 var(--space-1);
    color: var(--texto-suave);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    white-space: nowrap;
  }
  form {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  label :global(input) {
    width: 4em;
    min-height: 44px;
  }
</style>
