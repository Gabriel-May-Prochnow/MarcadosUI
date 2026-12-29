<script lang="ts" module>
  export type AbaTestes = 'teste' | 'investigar' | 'contar'
</script>

<script lang="ts">
  // Fora do combate: pedir teste de perícia, conduzir a investigação e os contadores.
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import TopoCartao from '../TopoCartao.svelte'
  import EditarContadores from './EditarContadores.svelte'
  import Investigar from './Investigar.svelte'
  import PedirTeste from './PedirTeste.svelte'

  let { mestre, aba = $bindable(), fechar }: { mestre: SalaMestre; aba: AbaTestes; fechar: () => void } = $props()

  const ABAS = [
    ['teste', 'Teste'],
    ['investigar', 'Investigação'],
    ['contar', 'Contadores'],
  ] as const
</script>

<section class="painel cartao-mesa testes" aria-label="Testes">
  <TopoCartao titulo="Testes" {fechar} />
  <div class="abas" role="group" aria-label="O que fazer">
    {#each ABAS as [chave, nome] (chave)}<button aria-pressed={aba === chave} onclick={() => (aba = chave)}>{nome}</button>{/each}
  </div>
  {#if aba === 'teste'}<PedirTeste {mestre} />{:else if aba === 'investigar'}<Investigar {mestre} />{:else}<EditarContadores {mestre} />{/if}
</section>

<style>
  .testes {
    width: min(360px, calc(100vw - 2 * var(--space-3)));
  }
  .abas {
    display: flex;
    gap: var(--space-1);
  }
  .abas button {
    flex: 1 1 auto;
    padding-inline: var(--space-1);
  }
  .abas [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  /* Os formulários são compridos: no celular o painel pode subir mais. */
  @media (max-width: 700px) {
    .testes {
      max-height: 62% !important;
    }
  }
</style>
