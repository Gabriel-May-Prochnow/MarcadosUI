<script lang="ts">
  import AbaCombate from './AbaCombate.svelte'
  import AbaHabilidades from './AbaHabilidades.svelte'
  import AbaRituais from './AbaRituais.svelte'
  import AbaInventario from './AbaInventario.svelte'
  import AbaDescricao from './AbaDescricao.svelte'

  import Atributos from './Atributos.svelte'
  import Defesa from './Defesa.svelte'
  import Pericias from './Pericias.svelte'

  import Icone from '../componentes/Icone.svelte'
  import { ABA_PERICIAS, ABAS_FICHA, type ChaveAba, type PedidoAba } from './secoes'

  interface Props {
    /** Com as perícias e a defesa numa aba, para caber ao lado do mapa. */
    compacta?: boolean
    /** Mostra só esta aba, sem os botões (no celular, quem troca é a barra de baixo). */
    fixa?: ChaveAba
    pedida?: PedidoAba
  }
  let { compacta = false, fixa, pedida }: Props = $props()

  const ABAS = $derived(compacta ? [ABA_PERICIAS, ...ABAS_FICHA] : ABAS_FICHA)

  let escolhida = $state<ChaveAba>()
  let secao = $state<HTMLElement>()
  $effect(() => {
    if (!pedida) return
    escolhida = pedida.chave
    secao?.scrollIntoView({ block: 'start' })
  })
  const atual = $derived(fixa ?? escolhida ?? ABAS[0].chave)
</script>

<section class="painel" bind:this={secao}>
  {#if fixa}
    <h2 class="titulo-secao">{ABAS_FICHA.find((a) => a.chave === fixa)?.nome}</h2>
  {:else}
  <div class="abas" class:muitas={compacta} role="tablist">
    {#each ABAS as aba (aba.chave)}
      <button
        role="tab"
        aria-selected={atual === aba.chave}
        class:ativa={atual === aba.chave}
        onclick={() => (escolhida = aba.chave)}
      >
        <Icone nome={aba.icone} tamanho={22} />
        <span>{compacta ? aba.curto : aba.nome}</span>
      </button>
    {/each}
  </div>
  {/if}
  <div class="conteudo" role={fixa ? undefined : 'tabpanel'}>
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
    border-bottom: 1px solid var(--borda);
    margin: calc(var(--space-4) * -1) calc(var(--space-4) * -1) var(--space-4);
  }
  .abas button {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 0;
    background: none;
    border: none;
    border-bottom: 3px solid transparent;
    border-radius: 0;
    padding: var(--space-3) 2px var(--space-2);
    color: var(--texto-suave);
    font-weight: 600;
    font-size: 13px;
  }
  .abas.muitas button {
    font-size: 12px;
  }
  .abas button:hover:not(:disabled) {
    background: var(--bg-hover);
    color: var(--texto);
  }
  .abas button.ativa {
    color: var(--texto);
    border-bottom-color: var(--acento-2);
    background: linear-gradient(transparent, var(--destaque-fundo));
  }
  .abas button.ativa :global(svg) {
    color: var(--acento-2);
  }
</style>
