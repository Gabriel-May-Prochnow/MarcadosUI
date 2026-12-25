<script lang="ts">
  // Com o grupo dividido: quem está em cada cena. Tocar numa delas abre a cena só para o mestre.
  import { MediaQuery } from 'svelte/reactivity'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'

  let { mestre, ocupado, abrir, juntar }: { mestre: SalaMestre; ocupado: boolean; abrir: (id: string) => void; juntar: () => void } = $props()

  /** No celular começa fechado, para não cobrir o mapa. */
  const celular = new MediaQuery('max-width: 700px')

  const nomeDaCena = (id: string) => mestre.cenas.find((c) => c.id === id)?.nome ?? ''
</script>

<details class="dividido" open={!celular.current}>
  <summary>Grupo dividido</summary>
  {#each mestre.turmas as { cena, nomes } (cena)}
    <button aria-current={cena === mestre.cenaId || undefined} disabled={ocupado} onclick={() => abrir(cena)}>
      <span>{nomeDaCena(cena)}</span>
      <small>{nomes.join(', ') || 'Ninguém agora'}</small>
    </button>
  {/each}
  <button class="juntar" disabled={ocupado} onclick={juntar}>Juntar todos nesta cena</button>
</details>

<style>
  .dividido {
    max-width: 220px;
    padding: var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .dividido[open] {
    width: 220px;
  }
  summary {
    padding: var(--space-1);
    font-weight: 600;
    cursor: pointer;
  }
  button {
    display: flex;
    width: 100%;
    margin-top: var(--space-1);
    flex-direction: column;
    align-items: flex-start;
    min-height: 40px;
    padding: var(--space-1) var(--space-2);
    text-align: left;
    overflow-wrap: anywhere;
  }
  button[aria-current] {
    border-color: var(--destaque);
    background: var(--bg-campo);
  }
  small {
    color: var(--texto-suave);
  }
  .juntar {
    align-items: center;
    justify-content: center;
    background: transparent;
  }
</style>
