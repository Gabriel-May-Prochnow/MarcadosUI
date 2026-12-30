<script lang="ts">
  // O que a habilidade pede: um elemento, um ritual, uma perícia, uma arma ou um atributo.
  import { ficha } from '../lib/estado.svelte'
  import type { Habilidade } from '../lib/esquema'
  import { anotarTreinos, escolhaDe, nomeBonito, NOMES_ESCOLHA, opcoesDaEscolha, type TipoDeEscolha } from '../lib/habilidadesAutomaticas'

  let { h, tipo }: { h: Habilidade; tipo: TipoDeEscolha } = $props()
  const atual = $derived(escolhaDe(h))
  const lista = $derived(opcoesDaEscolha(ficha.agente!, h))
  const nome = $derived(NOMES_ESCOLHA[tipo][0])

  function escolher(valor: string) {
    h.choice = valor
    h.trained = null
    anotarTreinos(ficha.agente!)
  }
</script>

<label>
  <span>{nome}</span>
  <select value={atual} disabled={ficha.somenteLeitura} onchange={(e) => escolher(e.currentTarget.value)} aria-label="{nome} de {nomeBonito(h)}">
    <option value="">Escolher</option>
    {#each lista as x (x)}<option>{x}</option>{/each}
  </select>
</label>

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  select {
    flex: 0 1 220px;
    min-width: 0;
    min-height: 44px;
  }
</style>
