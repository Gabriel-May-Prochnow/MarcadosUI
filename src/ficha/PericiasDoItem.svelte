<script lang="ts">
  // Em uso, o que o item soma sozinho; e a perícia que ele ajuda, quando é à escolha.
  import { ficha } from '../lib/estado.svelte'
  import type { Item } from '../lib/esquema'
  import { bonusDaEscolha, periciasPorEscolher, resumoDoItem, vestimentasEmUso } from '../lib/itensAutomaticos'
  import { PERICIAS } from '../lib/regras'

  let { item }: { item: Item } = $props()
  const vagas = $derived(periciasPorEscolher(item))
  const resumo = $derived(resumoDoItem(item))
  const vestimentas = $derived(item.equipped ? vestimentasEmUso(ficha.agente!) : 0)
  const LISTA = PERICIAS.filter((p) => p.chave !== 'luta' && p.chave !== 'pontaria')

  function escolher(i: number, chave: string) {
    const lista = Array.from({ length: vagas }, (_, n) => item.skillBonus[n] ?? '')
    lista[i] = chave
    item.skillBonus = lista
  }
</script>

<div class="soma">
  {#if resumo}<span class:apagado={!item.equipped}>{item.equipped ? 'Já somado' : 'Em uso, soma'}: {resumo}.</span>{/if}
  {#each { length: vagas } as _, i (i)}
    <label>
      Perícia +{bonusDaEscolha(item, i)}
      <select value={item.skillBonus[i] ?? ''} disabled={ficha.somenteLeitura} onchange={(e) => escolher(i, e.currentTarget.value)} aria-label="Perícia de {item.name}{vagas > 1 ? ` (${i + 1})` : ''}">
        <option value="">Falta escolher</option>
        {#each LISTA as p (p.chave)}<option value={p.chave}>{p.nome}</option>{/each}
      </select>
    </label>
  {/each}
  {#if vestimentas > 2}<span class="aviso">{vestimentas} vestimentas em uso: só valem os bônus de duas.</span>{/if}
</div>

<style>
  .soma {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 0 var(--space-1);
  }
  .apagado {
    color: var(--texto-suave);
  }
  .aviso {
    color: var(--aviso);
  }
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  select {
    min-width: 0;
    min-height: 44px;
  }
</style>
