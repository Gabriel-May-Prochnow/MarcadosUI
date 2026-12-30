<script lang="ts">
  // O que uma condição faz, em linhas curtas.
  import { explicacaoDe } from '../lib/colinha'
  import { nomeCondicao } from '../lib/condicoes'

  let { chave }: { chave: string } = $props()

  const e = $derived(explicacaoDe(chave))
</script>

{#if e}
  <ul>{#each e.efeitos as efeito (efeito)}<li>{efeito}</li>{/each}</ul>
  {#if e.inclui}<p>Inclui {e.inclui.map(nomeCondicao).join(' e ')}, já contado acima.</p>{/if}
  {#if e.piora}<p>Se ficar assim de novo, vira {nomeCondicao(e.piora)}.</p>{/if}
  {#if e.acaba}<p>Acaba {e.acaba}.</p>{/if}
{:else}
  <p>Condição escrita por vocês: não está no livro.</p>
{/if}

<style>
  ul {
    display: block;
    margin: 0;
    padding-left: 1.1em;
    list-style: disc;
  }
  li {
    padding: 1px 0;
  }
  p {
    margin: 2px 0 0;
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
</style>
