<script lang="ts">
  // O texto de um pino ou das notas, com tópicos, ligações que levam a outros pinos e testes prontos para pedir.
  import { lerAnotacao } from '../lib/mesa/anotacao'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import type { TestePreparado } from '../lib/mesa/testesPreparados'
  import TestePronto from './jogo/TestePronto.svelte'

  let {
    texto,
    pinos = [],
    abrir = () => {},
    mestre = null,
    ajustar,
  }: { texto: string; pinos?: { id: string; titulo: string }[]; abrir?: (id: string) => void; /** Só ele pede testes. */ mestre?: SalaMestre | null; ajustar?: (t: TestePreparado) => void } = $props()
  const linhas = $derived(lerAnotacao(texto.trim(), pinos))
</script>

<div class="anotacao">
  {#each linhas as l, i (i)}
    <!-- Uma caixa, porque o teste não cabe dentro de um parágrafo. -->
    <div class="linha" class:topico={l.topico}>
      {#each l.pedacos as p, j (j)}{#if p.teste && mestre}<TestePronto {mestre} teste={p.teste} {ajustar} />{:else if p.pino}{@const id = p.pino}<button class="ligacao" onclick={() => abrir(id)}>{p.texto}</button>{:else}{p.texto}{/if}{/each}
    </div>
  {/each}
</div>

<style>
  .anotacao {
    overflow-wrap: anywhere;
  }
  .linha {
    min-height: 0.7em;
    margin: 0;
    white-space: pre-wrap;
  }
  .topico {
    position: relative;
    padding-left: var(--space-4);
  }
  .topico::before {
    content: '•';
    position: absolute;
    left: var(--space-1);
    color: var(--destaque-forte);
  }
  .anotacao .ligacao {
    display: inline;
    min-height: 0;
    padding: 0;
    border: none;
    background: none;
    color: var(--destaque-forte);
    font: inherit;
    text-decoration: underline;
  }
</style>
