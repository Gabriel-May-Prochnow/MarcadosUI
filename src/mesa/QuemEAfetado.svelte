<script lang="ts">
  // O livro fala em alvo: quem conjurou escolhe quem, na área, é afetado. Os do lado dele começam desmarcados.
  import { afetadoPelaArea, dentroDaArea } from '../lib/mesa/areas'
  import type { Efeito } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'

  let { mestre, area }: { mestre: SalaMestre; area: Efeito } = $props()

  const dentro = $derived(dentroDaArea(mestre.cena, area))
</script>

{#if dentro.length}
  <fieldset>
    <legend>Quem é afetado</legend>
    {#each dentro as t (t.id)}
      <label><input type="checkbox" checked={afetadoPelaArea(mestre.cena, area, t)} onchange={(e) => mestre.escolherNaArea(area.id, t.id, e.currentTarget.checked)} /> {t.nome || 'Token sem nome'}</label>
    {/each}
  </fieldset>
{:else}
  <p>Ninguém dentro da área.</p>
{/if}

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend,
  p {
    margin: 0;
    padding: 0;
    color: var(--texto-suave);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    overflow-wrap: anywhere;
  }
</style>
