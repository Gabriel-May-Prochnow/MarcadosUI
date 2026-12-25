<script lang="ts">
  // Condições ligadas, com botão de tirar em cada uma e uma lista para acrescentar.
  import { CONDICOES, nomeCondicao } from '../lib/condicoes'
  import Icone from './Icone.svelte'

  let {
    ativas,
    mudar,
    sem = [],
    editavel = true,
  }: { ativas: string[]; mudar?: (chave: string, ligar: boolean) => void; sem?: string[]; editavel?: boolean } = $props()

  const outras = $derived(CONDICOES.filter((c) => !ativas.includes(c.chave) && !sem.includes(c.chave)))
</script>

<div class="condicoes">
  {#each ativas as chave (chave)}
    {#if editavel}
      <button onclick={() => mudar?.(chave, false)} title="Tirar {nomeCondicao(chave)}">{nomeCondicao(chave)} <Icone nome="fechar" tamanho={12} /></button>
    {:else}
      <span>{nomeCondicao(chave)}</span>
    {/if}
  {/each}
  {#if editavel}
    <select
      aria-label="Adicionar condição"
      value=""
      onchange={(e) => {
        const chave = e.currentTarget.value
        e.currentTarget.value = ''
        if (chave) mudar?.(chave, true)
      }}
    >
      <option value="">Adicionar condição…</option>
      {#each outras as c (c.chave)}<option value={c.chave}>{c.nome}</option>{/each}
    </select>
  {/if}
</div>

<style>
  .condicoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  button,
  span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--aviso);
    border-radius: var(--raio-p);
    font-size: var(--texto-p);
  }
  select {
    flex: 1 1 100%;
    min-width: 0;
  }
</style>
