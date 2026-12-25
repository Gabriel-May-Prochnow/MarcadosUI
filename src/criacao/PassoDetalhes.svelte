<script lang="ts">
  import { rascunho } from './rascunho.svelte'

  const CAMPOS = [
    { chave: 'aparencia', nome: 'Aparência', ajuda: 'O que alguém nota ao ver seu agente pela primeira vez?' },
    { chave: 'personalidade', nome: 'Personalidade', ajuda: 'Três traços marcantes. Vale um que contrarie os outros.' },
    { chave: 'historico', nome: 'Histórico', ajuda: 'Como era a vida antes, e como o paranormal entrou nela?' },
    { chave: 'objetivo', nome: 'Objetivo', ajuda: 'Por que continua investigando?' },
  ] as const
</script>

<section class="painel">
  <p class="dica">Nada aqui é obrigatório. A foto e o tema de cores você escolhe na ficha pronta.</p>
  {#each CAMPOS as c (c.chave)}
    <label>
      <span class="nome">{c.nome}</span>
      <textarea rows="3" placeholder={c.ajuda} bind:value={rascunho.e[c.chave]}></textarea>
    </label>
  {/each}
</section>

<style>
  .dica {
    color: var(--texto-suave);
  }
  label {
    display: block;
    margin-top: var(--space-3);
  }
  .nome {
    display: block;
    font-weight: 650;
    margin-bottom: var(--space-1);
  }
</style>
