<script lang="ts">
  // Card recolhível: cabeçalho sempre visível, detalhes ao clicar em "ver mais".
  import type { Snippet } from 'svelte'
  import Icone from './Icone.svelte'
  import Simbolo from './Simbolo.svelte'
  import { elementoDe } from '../lib/temas'

  let {
    titulo,
    elemento = '',
    resumo = '',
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
    /** Conteúdo extra ao lado do título (ex.: dano, botões de rolar). */
    cabecalho?: Snippet
    /** Linha de botões sempre à vista, embaixo do título. */
    uso?: Snippet
    detalhes?: Snippet
    /** Botões no fim dos detalhes (editar, remover). */
    acoes?: Snippet
  } = $props()

  let aberto = $state(false)
  const simbolo = $derived(elementoDe(elemento))
</script>

<article class="card" class:aberto class:com-elemento={simbolo} style:--el={simbolo && `var(--el-${simbolo})`}>
  <div class="topo">
    <button
      class="alternar"
      type="button"
      onclick={() => (aberto = !aberto)}
      aria-expanded={aberto}
      title={aberto ? 'Ver menos' : 'Ver mais'}
    >
      <span class="seta"><Icone nome="chevron" tamanho={16} /></span>
      {#if simbolo}<span class="simbolo"><Simbolo elemento={simbolo} tamanho={24} /></span>{/if}
      <span class="titulo">{titulo || 'Sem nome'}{#if resumo}<small>{resumo}</small>{/if}</span>
    </button>
    {#if cabecalho}
      <div class="extra">{@render cabecalho()}</div>
    {/if}
  </div>
  {#if uso}<div class="uso">{@render uso()}</div>{/if}
  {#if aberto}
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
