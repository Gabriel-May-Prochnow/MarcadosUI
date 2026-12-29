<script module lang="ts">
  /** Um cartão aberto por vez: abrir outro fecha o de antes. */
  let atual = $state.raw<symbol | null>(null)
</script>

<script lang="ts">
  // Card recolhível: fechado, só o nome e o essencial; as opções e os detalhes abrem ao tocar no nome.
  import { onDestroy, tick, type Snippet } from 'svelte'
  import Icone from './Icone.svelte'
  import Simbolo from './Simbolo.svelte'
  import { elementoDe } from '../lib/temas'

  let {
    titulo,
    elemento = '',
    resumo = '',
    dica = '',
    cabecalho,
    uso,
    detalhes,
    acoes,
  }: {
    titulo: string
    /** Elemento (ou texto que o cita): põe o símbolo e a cor dele no cartão. */
    elemento?: string
    /** Linha menor embaixo do título. */
    resumo?: string
    /** O que há para usar dentro do cartão: põe um raio ao lado do nome. */
    dica?: string
    /** Conteúdo extra ao lado do título (ex.: dano, botões de rolar). */
    cabecalho?: Snippet
    /** Opções e botões de usar, no alto do cartão aberto. */
    uso?: Snippet
    detalhes?: Snippet
    /** Botões no fim dos detalhes (editar, remover). */
    acoes?: Snippet
  } = $props()

  const eu = Symbol()
  const aberto = $derived(atual === eu)
  let botao: HTMLElement
  onDestroy(() => {
    if (atual === eu) atual = null
  })

  async function alternar() {
    atual = aberto ? null : eu
    await tick()
    // O cartão que fechou acima pode ter levado este para fora da tela.
    botao.scrollIntoView({ block: 'nearest' })
  }
  const simbolo = $derived(elementoDe(elemento))
</script>

<article class="card" class:aberto class:com-elemento={simbolo} style:--el={simbolo && `var(--el-${simbolo})`}>
  <div class="topo">
    <button
      class="alternar"
      type="button"
      bind:this={botao}
      onclick={alternar}
      aria-expanded={aberto}
      title={aberto ? 'Ver menos' : 'Ver mais'}
    >
      <span class="seta"><Icone nome="chevron" tamanho={16} /></span>
      {#if simbolo}<span class="simbolo"><Simbolo elemento={simbolo} tamanho={24} /></span>{/if}
      <span class="titulo">{titulo || 'Sem nome'}{#if dica}<span class="dica" title={dica}><Icone nome="raio" tamanho={14} /></span>{/if}{#if resumo}<small>{resumo}</small>{/if}</span>
    </button>
    {#if cabecalho}
      <div class="extra">{@render cabecalho()}</div>
    {/if}
  </div>
  {#if aberto}
    {#if uso}<div class="uso">{@render uso()}</div>{/if}
    <div class="detalhes">
      {#if detalhes}{@render detalhes()}{/if}
      {#if acoes}
        <div class="acoes">{@render acoes()}</div>
      {/if}
    </div>
  {/if}
</article>

<style>
  .card {
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  .com-elemento {
    background: linear-gradient(90deg, color-mix(in srgb, var(--el) 16%, transparent), transparent 55%) var(--bg-campo);
    border-color: color-mix(in srgb, var(--el) 45%, var(--borda));
  }
  .simbolo {
    display: inline-grid;
    flex: none;
    color: var(--el);
  }
  .card.aberto {
    border-color: var(--borda-forte);
  }
  /* O nome aparece sempre inteiro: se não couber ao lado, o resto desce para a linha de baixo. */
  .topo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-2);
    padding: var(--space-1) var(--space-2);
    min-height: 46px;
  }
  .alternar {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    background: none;
    border: none;
    padding: var(--space-1) 0;
    scroll-margin: 90px 0;
    text-align: left;
    min-width: 0;
  }
  .alternar:hover:not(:disabled) {
    background: none;
  }
  .titulo {
    flex: 1;
    min-width: 0;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }
  /* Largura zero na conta: só o nome decide se os botões descem. */
  .titulo small {
    display: block;
    width: 0;
    min-width: 100%;
    color: var(--texto-suave);
    font-size: var(--texto-p);
    font-weight: 400;
  }
  .dica {
    display: inline-block;
    margin-left: var(--space-1);
    vertical-align: -2px;
    color: var(--destaque-forte);
  }
  .seta {
    display: inline-grid;
    color: var(--texto-fraco);
    transform: rotate(-90deg);
    transition: transform 0.15s;
  }
  .aberto .seta {
    transform: none;
  }
  .extra {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    justify-content: flex-end;
    margin-left: auto;
    padding: 2px 0;
  }
  .uso {
    display: flex;
    gap: 6px;
    padding: 0 var(--space-2) var(--space-2);
  }
  .detalhes {
    padding: var(--space-2) var(--space-3) var(--space-3);
    border-top: 1px solid var(--borda);
    font-size: var(--texto-m);
    color: var(--texto-suave);
  }
  .acoes {
    display: flex;
    gap: var(--space-2);
    justify-content: flex-end;
    margin-top: var(--space-3);
  }
</style>
