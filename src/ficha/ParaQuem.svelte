<script lang="ts">
  // Em quem vai o que o ritual deixa somado, e em quê: eu, um aliado da mesa ou outra pessoa; o atributo, a arma.
  import { getContext } from 'svelte'
  import type { Destino } from '../lib/destinoDoRitual.svelte'
  import { armasDoRitual, ritualQueFica } from '../lib/efeitosDeRitual'
  import type { Agente, Ritual } from '../lib/esquema'
  import { formasDoRitual } from '../lib/gasto'
  import { lerAlcance, MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import { ELEMENTOS } from '../lib/regras'

  let { agente, r, destino }: { agente: Agente; r: Ritual; destino: Destino } = $props()
  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const formas = $derived(formasDoRitual(r).flatMap((f) => ritualQueFica(r, f) ?? []))
  const emOutros = $derived(formas.some((x) => x.quem !== 'mim'))
  const opcoes = $derived(formas.find((x) => x.opcoes)?.opcoes)
  const arma = $derived(formas.find((x) => x.arma)?.arma)
  const armas = $derived(arma ? armasDoRitual(agente, arma === 'perto') : [])
  const alcance = $derived.by(() => {
    const a = lerAlcance(r.range)
    // Nas formas mais altas, muitos rituais de toque chegam mais longe.
    return !a || a === 'toque' ? 'curto' : a
  })
  const aliados = $derived(mesa && emOutros ? mesa.aliados(alcance) : [])
  const opcao = $derived(destino.opcao || opcoes?.lista[0][0])
  const naArma = $derived(!!arma && opcao !== 'outro' && destino.mim)

  $effect(() => {
    if (naArma && !armas.some((a) => a.id === destino.arma)) destino.arma = armas[0]?.id ?? ''
  })
  // Quem saiu do alcance não recebe sem aparecer na lista.
  $effect(() => {
    const aqui = destino.aliados.filter((id) => aliados.some((a) => a.id === id))
    if (aqui.length !== destino.aliados.length) destino.aliados = aqui
  })
  const marcar = (id: string, sim: boolean) => (destino.aliados = sim ? [...destino.aliados, id] : destino.aliados.filter((x) => x !== id))
</script>

{#if emOutros || opcoes || arma || formas.some((x) => x.pedeElemento)}
  <div class="para" role="group" aria-label="Como fica {r.name || 'o ritual'}">
    {#if emOutros}
      <fieldset>
        <legend>Quem recebe</legend>
        <label><input type="checkbox" bind:checked={destino.mim} /> Eu</label>
        {#each aliados as a (a.id)}<label><input type="checkbox" checked={destino.aliados.includes(a.id)} onchange={(e) => marcar(a.id, e.currentTarget.checked)} /> {a.nome}</label>{/each}
        <label><input type="checkbox" bind:checked={destino.outra} /> Outra pessoa</label>
      </fieldset>
    {/if}
    {#if opcoes}
      <label class="campo"><span>{opcoes.rotulo}</span>
        <select value={opcao} onchange={(e) => (destino.opcao = e.currentTarget.value)}>{#each opcoes.lista as [chave, nome] (chave)}<option value={chave}>{nome}</option>{/each}</select>
      </label>
    {/if}
    {#if formas.some((x) => x.pedeElemento)}
      <label class="campo"><span>Elemento</span>
        <select bind:value={destino.elemento}><option value="">Escolha</option>{#each ELEMENTOS.filter((e) => e !== 'Medo' && e !== 'Varia') as e (e)}<option>{e}</option>{/each}</select>
      </label>
    {/if}
    {#if naArma}
      {#if armas.length}
        <label class="campo"><span>Sua arma</span>
          <select bind:value={destino.arma}>{#each armas as a (a.id)}<option value={a.id}>{a.name || 'Ataque sem nome'}</option>{/each}</select>
        </label>
      {:else}<small>A ficha não tem um ataque em que ele caiba.</small>{/if}
    {/if}
  </div>
{/if}

<style>
  .para {
    display: flex;
    flex-wrap: wrap;
    gap: 6px var(--space-3);
  }
  fieldset {
    display: flex;
    flex: 1 1 100%;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font-weight: 600;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
  }
  input {
    width: auto;
    min-height: 0;
  }
  .campo {
    flex: 1 1 150px;
    min-width: 0;
  }
  select {
    flex: 1;
    min-width: 0;
    min-height: 44px;
  }
  small {
    color: var(--texto-suave);
  }
</style>
