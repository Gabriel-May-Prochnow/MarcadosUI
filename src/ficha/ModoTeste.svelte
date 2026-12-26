<script lang="ts">
  // Lembrete, enquanto o modo teste está ligado, de que nada está sendo gasto.
  import { ficha } from '../lib/estado.svelte'

  let { sigla }: { sigla: string } = $props()
</script>

{#if ficha.modoTeste}
  <div class="teste" role="status">
    <span><strong>Modo teste:</strong> usar não gasta {sigla}.</span>
    <button onclick={() => (ficha.modoTeste = false)}>Sair</button>
  </div>
{/if}

<style>
  .teste {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
  }
  button {
    min-height: 40px;
  }
</style>
