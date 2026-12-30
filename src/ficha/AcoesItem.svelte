<script lang="ts">
  // O que o item faz gastando PE: maldições, modificações e o efeito dos itens amaldiçoados.
  import type { Item } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto, type AcaoDoItem } from '../lib/gasto'
  import { rolarEfeito, usarItem } from '../lib/rolagens'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { item, acoes }: { item: Item; acoes: AcaoDoItem[] } = $props()
  const sigla = $derived(ficha.agente ? recursoDoGasto(ficha.agente).sigla : 'PE')
  /** Custos escritos na hora, para os que mudam a cada uso. */
  let valores = $state<Record<string, number>>({})
</script>

<div class="acoes-item">
  {#each acoes as a (a.id)}
    {@const custo = a.variavel ? (valores[a.id] ?? a.custo) : a.custo}
    <div class="acao" title={a.resumo}>
      <span class="nome">{a.nome}</span>
      {#if a.vida}
        <button class="usar" onclick={() => usarItem(item, a)} aria-label="Usar {a.nome}: +{a.dados} de Vida temporária">Usar <b>+{a.dados} de Vida temp.</b></button>
      {:else if a.pontos}
        <button class="usar" onclick={() => usarItem(item, a)} aria-label="Usar {a.nome}: +{a.pontos} {sigla} temporários">Usar <b>+{a.pontos} {sigla} temp.</b></button>
      {:else}
      {#if a.dados && !a.cura}
        <button onclick={() => rolarEfeito(a.nome, a.dados)} aria-label="Rolar {a.dados} de {a.nome}, sem gastar"><Icone nome="d20" tamanho={14} /> {a.dados}</button>
      {/if}
      {#if a.variavel}
        <CampoNumero bind:valor={() => custo, (v) => (valores[a.id] = v ?? a.custo)} min={0} max={99} aria-label="{sigla} para usar {a.nome}" />
      {/if}
      <button class="usar" onclick={() => usarItem(item, a, custo)} aria-label="Usar {a.nome}: {custo} {sigla}{a.cura ? ` e recuperar ${a.dados} de Vida` : ''}">
        Usar <b>{custo} {sigla}</b>
      </button>
      {/if}
    </div>
  {/each}
</div>

<style>
  .acoes-item {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .acao {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .nome {
    flex: 1;
    min-width: 0;
    padding-left: var(--space-2);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    white-space: nowrap;
  }
  .acao :global(input) {
    width: 3.6em;
    min-height: 44px;
  }
</style>
