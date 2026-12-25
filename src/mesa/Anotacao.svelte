<script lang="ts">
  // O texto de um pino, com tópicos e ligações que levam aos outros.
  import { lerAnotacao } from '../lib/mesa/anotacao'

  let { texto, pinos, abrir }: { texto: string; pinos: { id: string; titulo: string }[]; abrir: (id: string) => void } = $props()
  const linhas = $derived(lerAnotacao(texto.trim(), pinos))
</script>

<div class="anotacao">
  {#each linhas as l, i (i)}
    <p class:topico={l.topico}>
      {#each l.pedacos as p, j (j)}{#if p.pino}{@const id = p.pino}<button class="ligacao" onclick={() => abrir(id)}>{p.texto}</button>{:else}{p.texto}{/if}{/each}
    </p>
  {/each}
</div>

<style>
  .anotacao {
    overflow-wrap: anywhere;
  }
  p {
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
