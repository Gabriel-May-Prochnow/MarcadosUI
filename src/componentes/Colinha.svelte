<script lang="ts">
  // A colinha das condições: as que estão valendo agora em cima, e todas as outras com busca. Serve ao painel da mesa
  // e à janela da ficha.
  import { emUso, procurarCondicoes, TIPOS_CONDICAO, explicacaoDe, type TipoCondicao } from '../lib/colinha'
  import { nomeCondicao } from '../lib/condicoes'
  import ExplicaCondicao from './ExplicaCondicao.svelte'
  import SeloCondicao from './SeloCondicao.svelte'

  /** `agora`: quem está com alguma condição. */
  let { agora = [] }: { agora?: { nome: string; condicoes: string[] }[] } = $props()

  let busca = $state('')
  let tipo = $state<TipoCondicao | null>(null)
  const filtrando = $derived(!!busca.trim() || !!tipo)
  const valendo = $derived(filtrando ? [] : emUso(agora))
  const lista = $derived(procurarCondicoes(busca, tipo))
</script>

{#snippet item(chave: string, quem: string[])}
  {@const e = explicacaoDe(chave)}
  <li>
    <span class="desenho"><SeloCondicao {chave} /></span>
    <div>
      <strong>{nomeCondicao(chave)}</strong>
      {#if e?.tipo}<small>{TIPOS_CONDICAO[e.tipo]}</small>{/if}
      {#if quem.length}<p class="quem">{quem.join(', ')}</p>{/if}
      <ExplicaCondicao {chave} />
    </div>
  </li>
{/snippet}

<div class="colinha">
  <input type="search" bind:value={busca} placeholder="Procurar: caído, defesa, medo…" aria-label="Procurar condição" autocomplete="off" />
  <div class="tipos" role="group" aria-label="Tipo de condição">
    {#each Object.entries(TIPOS_CONDICAO) as [chave, nome] (chave)}
      <button aria-pressed={tipo === chave} onclick={() => (tipo = tipo === chave ? null : (chave as TipoCondicao))}>{nome}</button>
    {/each}
  </div>
  {#if valendo.length}
    <h3>Valendo agora</h3>
    <ul>{#each valendo as v (v.chave)}{@render item(v.chave, v.quem)}{/each}</ul>
    <h3>Todas</h3>
  {/if}
  <ul>{#each lista as chave (chave)}{@render item(chave, [])}{/each}</ul>
  {#if !lista.length}<p>Nenhuma condição com esse texto.</p>{/if}
  <p class="nota">“−1 dado” é rolar 1d20 a menos no teste. Quase todas acabam no fim da cena. Livro de Regras, p. 90, 310 e 311.</p>
</div>

<style>
  .colinha {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
  }
  input {
    width: 100%;
  }
  .tipos {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .tipos button {
    min-height: 32px;
    padding: 0 var(--space-2);
    font-size: var(--texto-p);
  }
  [aria-pressed='true'] {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  h3 {
    margin: var(--space-2) 0 0;
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  ul {
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: var(--space-2);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--borda);
  }
  li > div {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .desenho {
    font-size: 28px;
    line-height: 1;
  }
  small {
    margin-left: var(--space-1);
    color: var(--texto-suave);
  }
  p {
    margin: 0;
  }
  .quem {
    color: var(--destaque-forte);
    font-weight: 600;
  }
  .nota {
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  @media (pointer: coarse) {
    .tipos button {
      min-height: 40px;
    }
  }
</style>
