<script lang="ts">
  // Todos os testes prontos: os dos pinos desta cena e os das notas do mestre, dos mais novos aos mais antigos.
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import { testesEm, tirarTeste, type TestePreparado } from '../../lib/mesa/testesPreparados'
  import TestePronto from './TestePronto.svelte'

  let { mestre, ajustar }: { mestre: SalaMestre; ajustar: (t: TestePreparado) => void } = $props()

  const prontos = $derived([
    ...mestre.cena.pinos.flatMap((p) => testesEm(`${p.texto}\n${p.segredo}`).map((t) => ({ ...t, onde: p.titulo.trim() ? `no pino ${p.titulo.trim()}` : 'num pino', nota: false }))),
    ...testesEm(mestre.notas).reverse().map((t) => ({ ...t, onde: '', nota: true })),
  ])
</script>

{#if prontos.length}
  <details open>
    <summary>Prontos ({prontos.length})</summary>
    <div>
      {#each prontos as p, i (i)}<TestePronto {mestre} teste={p.teste} onde={p.onde} {ajustar} tirar={p.nota ? () => mestre.mudarNotas(tirarTeste(mestre.notas, p.texto)) : undefined} />{/each}
    </div>
  </details>
{/if}

<style>
  div {
    max-height: 210px;
    overflow-y: auto;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
</style>
