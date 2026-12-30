<script lang="ts">
  // A parte "Condições" do cartão do token: as que ele tem, cada uma já com o que faz, e embaixo a colinha das outras.
  // Com `mudar`, dá para tirar e adicionar.
  import Colinha from '../componentes/Colinha.svelte'
  import ExplicaCondicao from '../componentes/ExplicaCondicao.svelte'
  import Icone from '../componentes/Icone.svelte'
  import SeloCondicao from '../componentes/SeloCondicao.svelte'
  import { nomeCondicao } from '../lib/condicoes'

  interface Props {
    ativas: string[]
    /** Quantas rodadas faltam para cada uma. */
    rodadas: (chave: string) => number | null
    mudar?: (chave: string, ligar: boolean, rodadas: number | null) => void
  }
  let { ativas, rodadas, mudar }: Props = $props()

  let duracao = $state<number | null>(null)

  function adicionar(chave: string) {
    mudar?.(chave, true, duracao && duracao >= 1 ? Math.min(999, Math.floor(duracao)) : null)
    duracao = null
  }
</script>

{#if ativas.length}
  <ul aria-label="Condições deste token">
    {#each ativas as chave (chave)}
      {@const faltam = rodadas(chave)}
      <li>
        <span class="desenho"><SeloCondicao {chave} /></span>
        <div>
          <strong>{nomeCondicao(chave)}</strong>
          {#if faltam}<small>{faltam} rodada{faltam === 1 ? '' : 's'}</small>{/if}
          <ExplicaCondicao {chave} />
        </div>
        {#if mudar}<button class="botao-icone" onclick={() => mudar(chave, false, null)} aria-label="Tirar {nomeCondicao(chave)}" title="Tirar {nomeCondicao(chave)}"><Icone nome="fechar" tamanho={14} /></button>{/if}
      </li>
    {/each}
  </ul>
{:else}
  <p>Sem condições agora.</p>
{/if}

{#if mudar}
  <strong>Adicionar condição</strong>
  <label>
    Rodadas
    <input type="number" min="1" max="999" bind:value={duracao} placeholder="Em branco, até alguém tirar" />
  </label>
  <Colinha sem={ativas} {adicionar} />
{:else}
  <details>
    <summary>O que as outras condições fazem</summary>
    <Colinha sem={ativas} />
  </details>
{/if}

<style>
  ul {
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: flex-start;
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
    min-width: 36px;
    min-height: 36px;
  }
  summary {
    padding: var(--space-2) 0;
    cursor: pointer;
  }
  @media (pointer: coarse) {
    li button {
      min-width: 44px;
      min-height: 44px;
    }
  }
</style>
