<script lang="ts">
  import AbaCombate from './AbaCombate.svelte'
  import AbaHabilidades from './AbaHabilidades.svelte'
  import AbaRituais from './AbaRituais.svelte'
  import AbaInventario from './AbaInventario.svelte'
  import AbaDescricao from './AbaDescricao.svelte'

  import Atributos from './Atributos.svelte'
  import Defesa from './Defesa.svelte'
  import Pericias from './Pericias.svelte'

  /** `compacta`: com as perícias e a defesa numa aba, para caber ao lado do mapa. */
  let { compacta = false }: { compacta?: boolean } = $props()

  const PERICIAS = { chave: 'pericias', nome: 'Perícias' } as const
  const TODAS = [
    { chave: 'combate', nome: 'Combate' },
    { chave: 'habilidades', nome: 'Habilidades' },
    { chave: 'rituais', nome: 'Rituais' },
    { chave: 'inventario', nome: 'Inventário' },
    { chave: 'descricao', nome: 'Descrição' },
  ] as const
  type ChaveAba = (typeof TODAS)[number]['chave'] | 'pericias'
  const ABAS = $derived(compacta ? [PERICIAS, ...TODAS] : TODAS)

  let escolhida = $state<ChaveAba>()
  const atual = $derived(escolhida ?? ABAS[0].chave)
</script>

<section class="painel">
  <div class="abas" role="tablist">
    {#each ABAS as aba (aba.chave)}
      <button
        role="tab"
        aria-selected={atual === aba.chave}
        class:ativa={atual === aba.chave}
        onclick={() => (escolhida = aba.chave)}
      >
        {aba.nome}
      </button>
    {/each}
  </div>
  <div class="conteudo" role="tabpanel">
    {#if atual === 'pericias'}
      <div class="juntas"><Atributos /><Defesa /><Pericias /></div>
    {:else if atual === 'combate'}
      <AbaCombate />
    {:else if atual === 'habilidades'}
      <AbaHabilidades />
    {:else if atual === 'rituais'}
      <AbaRituais />
    {:else if atual === 'inventario'}
      <AbaInventario />
    {:else}
      <AbaDescricao />
    {/if}
  </div>
</section>

<style>
  .juntas {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    margin: 0 calc(var(--space-4) * -1);
  }
  .abas {
    display: flex;
    gap: var(--space-1);
    border-bottom: 1px solid var(--borda);
    margin: calc(var(--space-4) * -1) calc(var(--space-4) * -1) var(--space-4);
    padding: 0 var(--space-2);
    overflow-x: auto;
  }
  .abas button {
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    padding: var(--space-3) var(--space-3);
    color: var(--texto-suave);
    text-transform: uppercase;
    font-size: var(--texto-p);
    letter-spacing: 0.06em;
    font-weight: 600;
    white-space: nowrap;
  }
  .abas button:hover:not(:disabled) {
    background: none;
    color: var(--texto);
  }
  .abas button.ativa {
    color: var(--destaque);
    border-bottom-color: var(--destaque);
  }
</style>
