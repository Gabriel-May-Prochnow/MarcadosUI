<script lang="ts">
  // Pistas do grupo: as imagens que o mestre já mostrou, para qualquer um rever quando quiser.
  import { untrack } from 'svelte'
  import type { Sala, SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { sala, mestre, jogador, ver }: { sala: Sala; mestre: SalaMestre | null; jogador: SalaJogador | null; ver: (hash: string) => void } = $props()

  // O jogador só pede as imagens ao abrir o diário.
  $effect(() => {
    if (sala.pistas.length) untrack(() => jogador?.abrirPistas())
  })

  const novas = $derived([...sala.pistas].reverse())
  const figura = (hash: string) => (mestre ? mestre.miniaturas[hash] : sala.imagens[hash])
</script>

{#if novas.length}
  <h3>Pistas</h3>
  <ul>
    {#each novas as hash, i (hash)}
      {@const nome = mestre?.biblioteca.find((b) => b.hash === hash)?.nome ?? `Pista ${novas.length - i}`}
      <li>
        <button class="figura" onclick={() => ver(hash)} disabled={!figura(hash) && !mestre} title={mestre ? `Mostrar ${nome} de novo` : 'Ver de novo'} aria-label={mestre ? `Mostrar ${nome} de novo` : `Ver ${nome}`}>
          {#if figura(hash)}<img src={figura(hash)} alt="" />{:else}…{/if}
        </button>
        {#if mestre}
          <button class="tirar" onclick={() => mestre.tirarPista(hash)} title="Tirar das pistas" aria-label="Tirar {nome} das pistas"><Icone nome="fechar" tamanho={12} /></button>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  h3 {
    margin: 0;
    font-size: var(--texto-m);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
  }
  .figura {
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    overflow: hidden;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .tirar {
    position: absolute;
    top: 4px;
    right: 4px;
    display: grid;
    place-items: center;
    width: 26px;
    min-height: 26px;
    height: 26px;
    padding: 0;
    background: var(--bg-elevado);
  }
</style>
