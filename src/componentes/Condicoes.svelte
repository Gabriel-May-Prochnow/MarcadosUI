<script lang="ts">
  // Condições ligadas e um campo para acrescentar, da lista ou escrita na hora. Tocar no nome explica a condição; o X tira.
  import { chaveDaCondicao, CONDICOES, nomeCondicao } from '../lib/condicoes'
  import { explicacaoDe } from '../lib/colinha'
  import Colinha from './Colinha.svelte'
  import ExplicaCondicao from './ExplicaCondicao.svelte'
  import Icone from './Icone.svelte'
  import type { Snippet } from 'svelte'
  import Modal from './Modal.svelte'
  import SeloCondicao from './SeloCondicao.svelte'

  interface Props {
    ativas: string[]
    mudar?: (chave: string, ligar: boolean, rodadas: number | null) => void
    /** Quantas rodadas faltam para cada uma; com isto, dá para escolher a duração. */
    rodadas?: (chave: string) => number | null
    sem?: string[]
    editavel?: boolean
    /** Botão a mais, ao lado da colinha. */
    extra?: Snippet
  }
  let { ativas, mudar, rodadas, sem = [], editavel = true, extra }: Props = $props()

  const id = $props.id()
  let nova = $state('')
  let duracao = $state<number | null>(null)
  let aberta = $state('')
  let todas = $state(false)
  /** A que se tocou ou a que se está para adicionar, para conferir antes. */
  const explicada = $derived(ativas.includes(aberta) ? aberta : explicacaoDe(chaveDaCondicao(nova)) ? chaveDaCondicao(nova) : '')
  const outras = $derived(CONDICOES.filter((c) => !ativas.includes(c.chave) && !sem.includes(c.chave)))

  function adicionar(e: SubmitEvent) {
    e.preventDefault()
    const chave = chaveDaCondicao(nova)
    if (!chave || sem.includes(chave)) return
    mudar?.(chave, true, duracao && duracao >= 1 ? Math.min(999, Math.floor(duracao)) : null)
    nova = ''
    duracao = null
  }
  const comPrazo = (chave: string) => {
    const n = rodadas?.(chave)
    return n ? `${nomeCondicao(chave)} · ${n} rodada${n === 1 ? '' : 's'}` : nomeCondicao(chave)
  }
</script>

<div class="condicoes">
  {#each ativas as chave (chave)}
    <span class="chip">
      <button class="nome-condicao" aria-expanded={aberta === chave} onclick={() => (aberta = aberta === chave ? '' : chave)} title="O que {nomeCondicao(chave)} faz"><span class="desenho"><SeloCondicao {chave} /></span>{comPrazo(chave)}</button>
      {#if editavel}<button class="tirar" onclick={() => mudar?.(chave, false, null)} aria-label="Tirar {nomeCondicao(chave)}" title="Tirar {nomeCondicao(chave)}"><Icone nome="fechar" tamanho={12} /></button>{/if}
    </span>
  {/each}
  <button class="abrir-colinha" onclick={() => (todas = true)} title="O que cada condição faz"><Icone nome="livro" tamanho={14} /> Colinha</button>
  {@render extra?.()}
  {#if editavel}
    <form onsubmit={adicionar}>
      <input class="nome" list={id} bind:value={nova} maxlength="40" placeholder="Condição" aria-label="Nova condição, da lista ou escrita por você" autocomplete="off" />
      <datalist {id}>{#each outras as c (c.chave)}<option value={c.nome}></option>{/each}</datalist>
      {#if rodadas}<input class="rodadas" type="number" min="1" max="999" bind:value={duracao} placeholder="Rodadas" aria-label="Quantas rodadas dura" title="Em branco, fica até alguém tirar" />{/if}
      <button disabled={!nova.trim()} aria-label="Adicionar condição" title="Adicionar condição"><Icone nome="mais" tamanho={14} /></button>
    </form>
  {/if}
  {#if explicada}
    <div class="explicada" role="note" aria-label={nomeCondicao(explicada)}>
      <strong>{nomeCondicao(explicada)}</strong>
      <ExplicaCondicao chave={explicada} />
    </div>
  {/if}
</div>

<Modal aberto={todas} titulo="Condições" onfechar={() => (todas = false)}><Colinha /></Modal>

<style>
  .condicoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .chip {
    display: inline-flex;
    max-width: 100%;
    border: 1px solid var(--aviso);
    border-radius: var(--raio-p);
    font-size: var(--texto-p);
  }
  .chip button {
    min-height: 32px;
    border: 0;
    background: transparent;
    font-size: inherit;
  }
  .nome-condicao {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    padding: 0 var(--space-2) 0 var(--space-1);
    text-align: left;
    overflow-wrap: anywhere;
  }
  .chip .nome-condicao[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  .desenho {
    display: inline-flex;
    font-size: 20px;
  }
  .tirar {
    flex: none;
    min-width: 32px;
    padding: 0;
  }
  .abrir-colinha {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 32px;
    padding: 0 var(--space-2);
    font-size: var(--texto-p);
  }
  .explicada {
    flex: 1 1 100%;
    min-width: 0;
    padding: var(--space-2);
    border-left: 3px solid var(--aviso);
    background: var(--bg-campo);
    font-size: var(--texto-p);
    text-align: left;
  }
  @media (pointer: coarse) {
    .chip button,
    .abrir-colinha {
      min-height: 40px;
    }
    .tirar {
      min-width: 40px;
    }
  }
  form {
    display: flex;
    flex-wrap: wrap;
    flex: 1 1 100%;
    gap: var(--space-1);
    min-width: 0;
  }
  form input {
    min-width: 0;
  }
  .nome {
    flex: 2 1 0;
    width: 0;
  }
  .condicoes .rodadas {
    flex: 1;
    width: 0;
  }
</style>
