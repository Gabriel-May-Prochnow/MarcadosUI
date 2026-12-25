<script lang="ts">
  // Janela para escolher o tema: cada opção já aparece com as cores e a letra dela. Escolher troca na hora.
  import { nomeTema, TEMAS, type Tema } from '../lib/temas'
  import { tema } from '../lib/tema.svelte'
  import Icone from './Icone.svelte'
  import Modal from './Modal.svelte'
  import Simbolo from './Simbolo.svelte'

  interface Props {
    aberto: boolean
    onfechar: () => void
    titulo: string
    explicacao: string
    /** '' = igual ao site (só quando `podeSeguirSite`). */
    escolhido: Tema | ''
    podeSeguirSite?: boolean
    escolher: (t: Tema | '') => void
  }
  let { aberto, onfechar, titulo, explicacao, escolhido, podeSeguirSite = false, escolher }: Props = $props()
</script>

<Modal {aberto} {titulo} {onfechar} largura="720px">
  <p class="explicacao">{explicacao}</p>
  <div class="opcoes" role="radiogroup" aria-label={titulo}>
    {#if podeSeguirSite}
      <button class="site" role="radio" aria-checked={escolhido === ''} data-tema={tema.site} onclick={() => escolher('')}>
        <Simbolo elemento={tema.site} tamanho={26} />
        <span><strong>Igual ao site</strong><small>Agora: {nomeTema(tema.site)}</small></span>
        {#if escolhido === ''}<span class="marca"><Icone nome="check" tamanho={16} /></span>{/if}
      </button>
    {/if}
    {#each TEMAS as t (t.chave)}
      <button role="radio" aria-checked={escolhido === t.chave} data-tema={t.chave} onclick={() => escolher(t.chave)}>
        <Simbolo elemento={t.chave} tamanho={84} selo />
        <strong class="letra-tema">{t.nome}</strong>
        <small>{t.cores}</small>
        {#if escolhido === t.chave}<span class="marca"><Icone nome="check" tamanho={16} /></span>{/if}
      </button>
    {/each}
  </div>
  {#snippet rodape()}<button class="botao-primario" onclick={onfechar}>Pronto</button>{/snippet}
</Modal>

<style>
  .explicacao {
    color: var(--texto-suave);
  }
  .opcoes {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: var(--space-2);
  }
  .opcoes button {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-4) var(--space-1);
    border: 2px solid var(--borda-forte);
    background: var(--fundo-pagina), var(--bg);
    color: var(--texto);
    overflow: hidden;
  }
  .opcoes button:hover {
    border-color: var(--destaque);
  }
  .opcoes button[aria-checked='true'] {
    border-color: var(--destaque-forte);
  }
  .opcoes button > :global(svg) {
    color: var(--destaque-forte);
  }
  strong.letra-tema {
    font-size: calc(15.5px * var(--escala-titulo));
    line-height: 1.3;
  }
  small {
    color: var(--texto-suave);
    line-height: 1.25;
  }
  .opcoes .site {
    grid-column: 1 / -1;
    flex-direction: row;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    text-align: left;
  }
  .site span:not(.marca) {
    display: flex;
    flex-direction: column;
  }
  .marca {
    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--destaque);
    color: var(--sobre-destaque);
  }
  @media (max-width: 620px) {
    .opcoes {
      grid-template-columns: 1fr;
    }
    .opcoes button {
      display: grid;
      grid-template-columns: 52px 1fr;
      justify-items: start;
      text-align: left;
      gap: 0 var(--space-3);
      padding: var(--space-2) var(--space-3);
    }
    .opcoes button > :global(svg) {
      grid-row: span 2;
      width: 52px;
      height: 52px;
    }
    .opcoes .site > :global(svg) {
      padding: 10px;
    }
  }
</style>
