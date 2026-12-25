<script lang="ts">
  // Afinidade com um elemento no NEX 50%, ou ficar sem. Escolher já muda o tema do site (ver `rascunho.svelte.ts`).
  import { ELEMENTOS_AFINIDADE, nomeTema } from '../lib/temas'
  import Icone from '../componentes/Icone.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { escolher, rascunho } from './rascunho.svelte'

  const atual = $derived(rascunho.e.afinidade)
</script>

<section class="painel">
  <h2 class="titulo-secao">Afinidade</h2>
  <p>No NEX 50% o agente pode se ligar a um elemento, ou ficar sem. O tema do site muda junto com a escolha.</p>
  <div class="opcoes" role="radiogroup" aria-label="Afinidade">
    {#each ELEMENTOS_AFINIDADE as el (el)}
      <button type="button" role="radio" aria-checked={atual === el} style:--cor="var(--el-{el})" onclick={() => escolher({ afinidade: el })}>
        <span class="simbolo"><Simbolo elemento={el} tamanho={28} /></span>
        {nomeTema(el)}
        {#if atual === el}<Icone nome="check" tamanho={16} />{/if}
      </button>
    {/each}
    <button type="button" role="radio" class="nenhuma" aria-checked={atual === 'nenhuma'} onclick={() => escolher({ afinidade: 'nenhuma' })}>
      Ficar sem afinidade
      {#if atual === 'nenhuma'}<Icone nome="check" tamanho={16} />{/if}
    </button>
  </div>
</section>

<style>
  section {
    margin-bottom: var(--space-3);
  }
  p {
    color: var(--texto-suave);
  }
  .opcoes {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-2);
  }
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 52px;
    font-weight: 650;
  }
  button[aria-checked='true'] {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  .simbolo {
    display: grid;
    color: var(--cor);
  }
  .nenhuma {
    grid-column: 1 / -1;
    min-height: 44px;
  }
  @media (max-width: 760px) {
    .opcoes {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
