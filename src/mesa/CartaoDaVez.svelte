<script lang="ts">
  // O cartão curto de quem é a vez: embaixo, no meio, sem cobrir o combate. No celular, no lugar dos painéis.
  import type { Snippet } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import TopoCartao from './TopoCartao.svelte'

  let { nome, titulo = nome, fechar, children }: { nome: string; titulo?: string; fechar: () => void; children: Snippet } = $props()

  const celular = new MediaQuery('max-width: 700px')
</script>

<section class="painel vez" class:cartao-mesa={celular.current} aria-label={nome}>
  <TopoCartao {titulo} {fechar} />
  {@render children()}
</section>

<style>
  .vez {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
  }
  @media (min-width: 701px) {
    .vez {
      position: absolute;
      z-index: 1;
      bottom: max(var(--space-3), env(safe-area-inset-bottom));
      left: 50%;
      width: 400px;
      max-height: 45%;
      overflow-y: auto;
      transform: translateX(-50%);
      box-shadow: var(--sombra);
    }
    /* A ficha aberta ocupa a direita. */
    :global(body:has(.ao-lado)) .vez {
      left: calc((100% - 430px - var(--space-3)) / 2);
      max-width: calc(100% - 430px - 3 * var(--space-3));
    }
  }
  /* No celular não cabem os dois: primeiro a confirmação dos ataques, depois o cartão volta como estava. */
  @media (max-width: 700px) {
    :global(body:has(.ataques-juntos)) .vez {
      display: none;
    }
  }
  .vez :global(p) {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .vez :global(.sem) {
    color: var(--texto-suave);
  }
  .vez :global(ul) {
    list-style: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
  }
  /* Número ímpar: o último ocupa a linha toda. */
  .vez :global(li:last-child:nth-child(odd)) {
    grid-column: 1 / -1;
  }
  .vez :global(.atalhos) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .vez :global(.atalhos > button) {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-width: 0;
    min-height: 40px;
    padding-inline: var(--space-1);
  }
  /* Com muitos ataques, continua à vista. */
  .vez :global(.terminar) {
    position: sticky;
    bottom: 0;
    background: var(--bg-elevado);
    flex: none;
    min-height: 44px;
  }
</style>
