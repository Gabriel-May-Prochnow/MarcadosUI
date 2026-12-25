<script lang="ts">
  // Condições ligadas, com botão de tirar em cada uma e um campo para acrescentar: da lista ou escrita na hora.
  import { chaveDaCondicao, CONDICOES, nomeCondicao } from '../lib/condicoes'
  import Icone from './Icone.svelte'

  interface Props {
    ativas: string[]
    mudar?: (chave: string, ligar: boolean, rodadas: number | null) => void
    /** Quantas rodadas faltam para cada uma; com isto, dá para escolher a duração. */
    rodadas?: (chave: string) => number | null
    sem?: string[]
    editavel?: boolean
  }
  let { ativas, mudar, rodadas, sem = [], editavel = true }: Props = $props()

  const id = $props.id()
  let nova = $state('')
  let duracao = $state<number | null>(null)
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
    {#if editavel}
      <button onclick={() => mudar?.(chave, false, null)} title="Tirar {nomeCondicao(chave)}">{comPrazo(chave)} <Icone nome="fechar" tamanho={12} /></button>
    {:else}
      <span>{comPrazo(chave)}</span>
    {/if}
  {/each}
  {#if editavel}
    <form onsubmit={adicionar}>
      <input class="nome" list={id} bind:value={nova} maxlength="40" placeholder="Nova condição" aria-label="Nova condição, da lista ou escrita por você" autocomplete="off" />
      <datalist {id}>{#each outras as c (c.chave)}<option value={c.nome}></option>{/each}</datalist>
      {#if rodadas}<input class="rodadas" type="number" min="1" max="999" bind:value={duracao} placeholder="Rodadas" aria-label="Quantas rodadas dura" title="Em branco, fica até alguém tirar" />{/if}
      <button disabled={!nova.trim()} aria-label="Adicionar condição" title="Adicionar condição"><Icone nome="mais" tamanho={14} /></button>
    </form>
  {/if}
</div>

<style>
  .condicoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .condicoes > button,
  span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--aviso);
    border-radius: var(--raio-p);
    font-size: var(--texto-p);
    overflow-wrap: anywhere;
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
    flex: 1 1 130px;
    width: 0;
  }
  .condicoes .rodadas {
    flex: 1;
    width: 0;
  }
</style>
