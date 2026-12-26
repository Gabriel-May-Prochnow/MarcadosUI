<script lang="ts">
  // As trilhas da classe. A escolhida abre no próprio lugar e mostra os poderes dela.
  import { trilhasDaClasse } from '../lib/criacao'
  import type { ClasseCalculo } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import { mostrarEscolhida } from './mostrar'

  let { classe, trilha, nex, escolher }: { classe: ClasseCalculo | ''; trilha: string; nex: number; escolher: (trilha: string) => void } = $props()

  const trilhas = $derived(trilhasDaClasse(classe))
  let lista: HTMLElement | undefined = $state()
  function usarTrilha(nome: string) {
    escolher(nome)
    mostrarEscolhida(lista)
  }
</script>

<div class="trilhas" bind:this={lista}>
  {#each trilhas as t (t.nome)}
    {@const escolhida = t.nome === trilha}
    <article class:escolhida>
      <button type="button" aria-pressed={escolhida} onclick={() => usarTrilha(t.nome)}>
        <strong>{t.nome}{#if escolhida}<Icone nome="check" tamanho={18} />{/if}</strong>
        {#if !escolhida}<small>{t.poderes.map((p) => p.nome).join(' · ')}</small>{/if}
      </button>
      {#if escolhida}
        <div class="da-trilha">
          {#each t.poderes as p (p.id)}
            <TextoPoder poder={p} motivo={nex >= p.nex! ? `NEX ${p.nex}%` : `Só no NEX ${p.nex}%`} inteiro />
          {/each}
        </div>
      {/if}
    </article>
  {/each}
</div>

<style>
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .trilhas {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    grid-auto-flow: dense;
    gap: var(--space-2);
  }
  article {
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio);
    background: var(--bg-campo);
    scroll-margin: 90px;
  }
  /* A escolhida ocupa a linha toda e mostra os poderes dentro dela. */
  article.escolhida {
    grid-column: 1 / -1;
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  article button {
    display: grid;
    align-content: start;
    gap: 2px;
    width: 100%;
    height: 100%;
    padding: var(--space-3);
    border: none;
    background: none;
    text-align: left;
  }
  .escolhida button,
  .escolhida button:hover:not(:disabled) {
    height: auto;
    background: none;
  }
  article button strong {
    display: flex;
    justify-content: space-between;
  }
  .da-trilha {
    display: grid;
    gap: var(--space-3);
    margin: 0 var(--space-3);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--borda);
  }
</style>
