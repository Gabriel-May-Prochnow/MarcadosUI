<script lang="ts">
  // A colinha das condições, com busca. Serve ao cartão do token, na mesa, e à janela da ficha.
  import { procurarCondicoes, TIPOS_CONDICAO, explicacaoDe, type TipoCondicao } from '../lib/colinha'
  import { chaveDaCondicao, nomeCondicao } from '../lib/condicoes'
  import ExplicaCondicao from './ExplicaCondicao.svelte'
  import Icone from './Icone.svelte'
  import SeloCondicao from './SeloCondicao.svelte'

  /** `sem`: as que já aparecem em outro lugar. Com `adicionar`, cada uma tem o seu botão. */
  let { sem = [], adicionar }: { sem?: string[]; adicionar?: (chave: string) => void } = $props()

  let busca = $state('')
  let tipo = $state<TipoCondicao | null>(null)
  const lista = $derived(procurarCondicoes(busca, tipo).filter((c) => !sem.includes(c)))
  /** O que está escrito, quando não é nenhuma do livro nem uma que já está lá. */
  const propria = $derived.by(() => {
    const chave = chaveDaCondicao(busca)
    return chave && !explicacaoDe(chave) && !sem.includes(chave) ? chave : ''
  })

  function usar(chave: string) {
    adicionar?.(chave)
    busca = ''
  }
  /** Enter adiciona a que tem esse nome ou a única que sobrou na busca. */
  function enter(e: KeyboardEvent) {
    if (e.key !== 'Enter' || !adicionar) return
    e.preventDefault()
    const chave = lista.find((c) => c === chaveDaCondicao(busca)) ?? (lista.length === 1 ? lista[0] : !lista.length ? propria : '')
    if (chave) usar(chave)
  }
</script>

{#snippet item(chave: string)}
  {@const e = explicacaoDe(chave)}
  <li>
    <span class="desenho"><SeloCondicao {chave} /></span>
    <div>
      <strong>{nomeCondicao(chave)}</strong>
      {#if e?.tipo}<small>{TIPOS_CONDICAO[e.tipo]}</small>{/if}
      <ExplicaCondicao {chave} />
    </div>
    {#if adicionar}<button class="botao-icone" onclick={() => usar(chave)} aria-label="Adicionar {nomeCondicao(chave)}" title="Adicionar {nomeCondicao(chave)}"><Icone nome="mais" tamanho={16} /></button>{/if}
  </li>
{/snippet}

<div class="colinha">
  <input type="search" bind:value={busca} onkeydown={enter} maxlength="40" placeholder={adicionar ? 'Procurar ou escrever outra' : 'Procurar: caído, defesa, medo…'} aria-label="Procurar condição" autocomplete="off" />
  <div class="tipos" role="group" aria-label="Tipo de condição">
    {#each Object.entries(TIPOS_CONDICAO) as [chave, nome] (chave)}
      <button aria-pressed={tipo === chave} onclick={() => (tipo = tipo === chave ? null : (chave as TipoCondicao))}>{nome}</button>
    {/each}
  </div>
  {#if adicionar && propria}<button onclick={() => usar(propria)}><Icone nome="mais" tamanho={14} /> Adicionar “{propria}”</button>{/if}
  <ul>{#each lista as chave (chave)}{@render item(chave)}{/each}</ul>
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
    flex: 1;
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
  li button {
    flex: none;
    align-self: flex-start;
    min-width: 36px;
    min-height: 36px;
  }
  .nota {
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  @media (pointer: coarse) {
    .tipos button {
      min-height: 40px;
    }
    li button {
      min-width: 44px;
      min-height: 44px;
    }
  }
</style>
