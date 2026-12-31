<script lang="ts">
  // Usar um selo paranormal: as formas que a pessoa consegue, o custo a mais e o teste de quem não conhece o ritual.
  import { getContext } from 'svelte'
  import { comMaisDados } from '../lib/conjurar'
  import { Destinos, paraConjurar } from '../lib/destinoDoRitual.svelte'
  import { naoCabe, ritualQueFica } from '../lib/efeitosDeRitual'
  import { ficha } from '../lib/estado.svelte'
  import type { Item } from '../lib/esquema'
  import { NOMES_FORMAS, recursoDoGasto } from '../lib/gasto'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import { usarSelo } from '../lib/rolagens'
  import { usosDoSelo } from '../lib/selos'
  import ParaQuem from './ParaQuem.svelte'

  let { item }: { item: Item } = $props()
  const agente = $derived(ficha.agente!)
  const ritual = $derived(item.seal!.ritual)
  const usos = $derived(usosDoSelo(agente, item.seal!))
  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const destino = new Destinos().de('')
</script>

<div class="selo">
  <small>{ritual.element} {ritual.circle}{usos[0].dt !== null ? ` · você não conhece este ritual: Ocultismo DT ${usos[0].dt}, e o selo se gasta mesmo na falha` : ' · o selo se gasta ao usar'}</small>
  <ParaQuem {agente} r={ritual} {destino} />
  <div class="formas">
    {#each usos as u (u.forma)}
      {@const falta = naoCabe(ritualQueFica(ritual, u.forma), destino)}
      {@const dados = comMaisDados(ritual.forms[u.forma].trim(), u.maisDados)}
      <button disabled={ficha.somenteLeitura || !!falta} title={falta || undefined} onclick={() => usarSelo(item, u, paraConjurar(ritual, u.forma, destino, mesa))} aria-label="Usar {item.name}: {NOMES_FORMAS[u.forma]}">
        {usos.length > 1 ? NOMES_FORMAS[u.forma] : 'Usar o selo'}{dados ? ` ${dados}` : ''}{#if u.custo} <b>{u.custo} {recursoDoGasto(agente).sigla}</b>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .selo {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  small {
    padding: 0 var(--space-1);
    color: var(--texto-suave);
  }
  .formas {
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
  }
</style>
