<script lang="ts">
  // Deixa um teste pronto numa anotação do mestre, para pedir com um toque na hora do jogo.
  import { escreverTeste } from '../../lib/mesa/testesPreparados'
  import Icone from '../../componentes/Icone.svelte'
  import FormTeste, { faltaDt, testeVazio } from './FormTeste.svelte'

  let { adicionar }: { /** Recebe o teste já escrito. */ adicionar: (escrito: string) => void } = $props()

  let aberto = $state(false)
  let novo = $state(testeVazio())
  let segredo = $state(false)
  const podeSegredo = $derived(!!novo.pericia && !novo.sucessos)

  function guardar() {
    adicionar(escreverTeste({ ...novo, sucessos: novo.sucessos || null, segredo: segredo && podeSegredo }))
    novo = testeVazio()
    segredo = aberto = false
  }
</script>

{#if aberto}
  <section aria-label="Preparar teste">
    <strong>Preparar teste</strong>
    <FormTeste bind:novo />
    <label><input type="checkbox" bind:checked={segredo} disabled={!podeSegredo} /> Rolar em segredo, sem eles saberem</label>
    <div>
      <button onclick={() => (aberto = false)}>Cancelar</button>
      <button class="botao-primario" disabled={faltaDt(novo)} onclick={guardar}>Adicionar</button>
    </div>
  </section>
{:else}
  <button class="abrir" onclick={() => (aberto = true)}><Icone nome="d20" tamanho={16} /> Adicionar teste pronto</button>
{/if}

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .abrir {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
</style>
