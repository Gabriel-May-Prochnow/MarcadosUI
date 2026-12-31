<script lang="ts">
  // Regra opcional "Medo em jogo": com 0 de Sanidade, o efeito de medo num toque, e os que ainda valem.
  import { ficha } from '../lib/estado.svelte'
  import { achar } from '../lib/efeitoRolagem'
  import { EFEITOS_DE_MEDO, passaComSanidade } from '../lib/medo'
  import { passarMedo, sentirMedo, voltarDoMedo } from '../lib/rolagens'

  const agente = $derived(ficha.agente!)
  const valem = $derived(agente.scene.fear.filter((m) => m.active))
  const zerou = $derived(agente.resources.san.current <= 0)
  const acolhe = $derived(!!achar(agente, 'acolher o terror'))
  const some = $derived(valem.some((m) => passaComSanidade(m.effect)))
</script>

{#if agente.optionalRules.fear && !agente.optionalRules.determination && (zerou || valem.length)}
  <div class="medo" role="group" aria-label="Medo">
    <strong>Medo</strong>
    {#each valem as m (m.effect)}<p><b>{EFEITOS_DE_MEDO[m.effect].nome}</b> <small>{EFEITOS_DE_MEDO[m.effect].texto}</small></p>{/each}
    {#if !ficha.somenteLeitura}
      <div class="botoes">
        {#if zerou}<button class:botao-primario={!valem.length} onclick={() => sentirMedo()}>{valem.length ? 'Mais dano mental: outro efeito' : 'Rolar o efeito de medo'}</button>{/if}
        {#if zerou && valem.length && !agente.scene.gaveIn}<button onclick={() => sentirMedo(true)} title="{acolhe ? 'Duas vezes' : 'Uma vez'} por sessão: um segundo efeito, com +5 na rolagem, e na rodada seguinte a Sanidade volta">Me entregar ao medo ({acolhe ? 'duas vezes' : 'uma vez'} por sessão)</button>{/if}
        {#if agente.scene.gaveIn}<button onclick={voltarDoMedo}>Rodada seguinte: recuperar {Math.max(1, Math.ceil(agente.nex / 5))}d4 de Sanidade</button>{/if}
        {#if some && !zerou}<button class="botao-primario" onclick={passarMedo}>Recuperei Sanidade: o medo passou</button>{/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .medo {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-block: var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--san);
    border-radius: var(--raio);
  }
  p {
    margin: 0;
  }
  small {
    color: var(--texto-suave);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .botoes button {
    flex: 1 1 auto;
    min-height: 40px;
  }
</style>
