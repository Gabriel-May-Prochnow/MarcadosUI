<script lang="ts">
  // Quem está na perseguição ou na furtividade e como vai: o mesmo para o mestre e os jogadores.
  import type { Snippet } from 'svelte'
  import { fimDaCorrida } from '../../lib/mesa/perseguicao'
  import { VISTO } from '../../lib/mesa/furtividade'

  type Linha = { ficha: string; nome: string }
  type Props = { depois?: Snippet<[Linha]> } & (
    | { corrida: { presa: boolean; meta: number; limite: number; quem: (Linha & { sucessos: number; falhas: number; folego?: number; fim: 'venceu' | 'perdeu' | null })[] }; furtivos?: undefined }
    | { furtivos: (Linha & { visibilidade: number; visto: boolean })[]; corrida?: undefined }
  )
  let { corrida, furtivos, depois }: Props = $props()
</script>

{#snippet bolinhas(n: number, de: number, tipo: string)}
  {#each { length: de } as _, i}<i class={tipo} class:cheia={i < n}></i>{/each}
{/snippet}

<ul>
  {#if corrida}
    {#each corrida.quem as q (q.ficha)}
      <li>
        <span class="nome">{q.nome}</span>
        {#if q.fim}
          <strong class={q.fim === 'venceu' ? 'passou' : 'falhou'}>{fimDaCorrida(corrida, q)}</strong>
        {:else}
          <span class="marcas" role="img" aria-label="{q.sucessos} de {corrida.meta} sucessos, {q.falhas} de {corrida.limite + (q.folego ?? 0)} falhas">
            {@render bolinhas(q.sucessos, corrida.meta, 'bom')}<span></span>{@render bolinhas(q.falhas, corrida.limite + (q.folego ?? 0), 'ruim')}
          </span>
        {/if}
        {@render depois?.(q)}
      </li>
    {/each}
  {:else if furtivos}
    {#each furtivos as q (q.ficha)}
      <li>
        <span class="nome">{q.nome}</span>
        {#if q.visto}<strong class="falhou">foi visto</strong>
        {:else}<span class="marcas" role="img" aria-label="Visibilidade {q.visibilidade} de {VISTO}">{@render bolinhas(q.visibilidade, VISTO, 'ruim')}{#if q.visibilidade > VISTO || q.visibilidade < 0}<small>{q.visibilidade}</small>{/if}</span>{/if}
        {@render depois?.(q)}
      </li>
    {/each}
  {/if}
</ul>

<style>
  ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    min-height: 28px;
  }
  .nome {
    flex: 1 1 90px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .marcas {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .marcas > span {
    width: 6px;
  }
  i {
    width: 12px;
    height: 12px;
    border: 1px solid var(--borda-forte);
    border-radius: 50%;
  }
  .bom {
    border-color: var(--sucesso);
  }
  .bom.cheia {
    background: var(--sucesso);
  }
  .ruim {
    border-color: var(--perigo);
    border-radius: 2px;
  }
  .ruim.cheia {
    background: var(--perigo);
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou {
    color: var(--perigo);
  }
</style>
