<script lang="ts" module>
  export type AbaTestes = 'teste' | 'investigar' | 'tensao' | 'medo' | 'perigo' | 'contar'
</script>

<script lang="ts">
  // Fora do combate: pedir teste de perícia, conduzir a investigação e os contadores.
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import TopoCartao from '../TopoCartao.svelte'
  import PedirPerigo from './PedirPerigo.svelte'
  import Assustar from './Assustar.svelte'
  import ConduzirTensao from './ConduzirTensao.svelte'
  import EditarContadores from './EditarContadores.svelte'
  import Investigar from './Investigar.svelte'
  import PedirTeste from './PedirTeste.svelte'

  let { mestre, selecionados, aba = $bindable(), fechar }: { mestre: SalaMestre; selecionados: string[]; aba: AbaTestes; fechar: () => void } = $props()

  const ABAS = [
    ['teste', 'Teste'],
    ['investigar', 'Investigação'],
    ['tensao', 'Perseguição e furtividade'],
    ['medo', 'Medo'],
    ['perigo', 'Perigos'],
    ['contar', 'Contadores'],
  ] as const
</script>

<section class="painel cartao-mesa testes" aria-label="Testes">
  <TopoCartao titulo="Testes" {fechar} />
  <div class="abas" role="group" aria-label="O que fazer">
    {#each ABAS as [chave, nome] (chave)}<button aria-pressed={aba === chave} onclick={() => (aba = chave)}>{nome}</button>{/each}
  </div>
  {#if aba === 'teste'}<PedirTeste {mestre} />{:else if aba === 'investigar'}<Investigar {mestre} />{:else if aba === 'tensao'}<ConduzirTensao {mestre} />{:else if aba === 'medo'}<Assustar {mestre} {fechar} />{:else if aba === 'perigo'}<PedirPerigo {mestre} {selecionados} {fechar} />{:else}<EditarContadores {mestre} />{/if}
</section>

<style>
  .testes {
    width: min(360px, calc(100vw - 2 * var(--space-3)));
  }
  .abas {
    display: flex;
    flex-wrap: wrap;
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
