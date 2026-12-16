<script lang="ts">
  import { ficha } from '../lib/estado.svelte'

  const agente = $derived(ficha.agente!)

  const CAMPOS = [
    { chave: 'notes', nome: 'Anotações', dica: 'Anotações pessoais do agente…' },
    { chave: 'appearance', nome: 'Aparência', dica: 'Nome, gênero, idade, descrição física…' },
    { chave: 'personality', nome: 'Personalidade', dica: 'Traços marcantes, opiniões, ideais…' },
    { chave: 'history', nome: 'Histórico', dica: 'Infância, família, primeiro contato com o Paranormal…' },
    { chave: 'goal', nome: 'Objetivo', dica: 'Por que entrou na Ordem? Pelo que luta?' },
  ] as const
</script>

<div class="campos">
  {#each CAMPOS as c (c.chave)}
    <label>
      <span class="rotulo">{c.nome}</span>
      <textarea rows="5" placeholder={c.dica} bind:value={agente.description[c.chave]}></textarea>
    </label>
  {/each}
</div>

<style>
  .campos {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
</style>
