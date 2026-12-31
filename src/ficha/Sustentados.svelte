<script lang="ts">
  // Rituais sustentados: no começo de cada turno, pagar para manter ou parar.
  import { efeitoDaCena } from '../lib/efeitosDeCena'
  import { sustentadosEm } from '../lib/efeitosDeRitual'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { acabarCena, manterRitual } from '../lib/rolagens'

  /** `rodada`: na mesa, manter some até a rodada seguinte. */
  let { rodada }: { rodada?: number } = $props()

  const lista = $derived(sustentadosEm(ficha.agente!.scene.effects).map((chave) => ({ chave, e: efeitoDaCena(chave)! })))
  let pagos = $state<Record<string, number>>({})
  let esperando = $state(false)
  const mantido = (chave: string) => rodada !== undefined && pagos[chave] === rodada

  async function manter(chave: string) {
    esperando = true
    const pagou = await manterRitual(chave).finally(() => (esperando = false))
    if (pagou && rodada !== undefined) pagos[chave] = rodada
  }
</script>

{#if lista.length && !ficha.somenteLeitura}
  <div class="sustentados" role="group" aria-label="Rituais sustentados">
    {#each lista as { chave, e } (chave)}
      <div>
        <span>{e.nome} <small>{mantido(chave) ? 'mantido nesta rodada' : `sustentado: pague no começo do turno${e.preco ? `, e sofra ${e.preco.dados} de ${e.preco.tipo}` : ''}`}</small></span>
        {#if !mantido(chave)}<button disabled={esperando} onclick={() => manter(chave)} aria-label="Manter {e.nome}: 1 {recursoDoGasto(ficha.agente!).sigla}">Manter: 1 {recursoDoGasto(ficha.agente!).sigla}</button>{/if}
        <button onclick={() => acabarCena(chave)} aria-label="Parar {e.nome}">Parar</button>
      </div>
    {/each}
  </div>
{/if}

<style>
  .sustentados,
  .sustentados div {
    display: flex;
    gap: var(--space-2);
  }
  .sustentados {
    flex-direction: column;
  }
  .sustentados div {
    flex-wrap: wrap;
    align-items: center;
  }
  span {
    flex: 1 1 130px;
    min-width: 0;
  }
  button {
    min-height: 44px;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
</style>
