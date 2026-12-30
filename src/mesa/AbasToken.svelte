<script lang="ts">
  // As duas partes do cartão que abre ao tocar num token: o token e as condições dele.
  let { aba = $bindable(), quantas }: { aba: 'token' | 'condicoes'; quantas: number } = $props()
</script>

<div class="abas" role="group" aria-label="O que ver deste token">
  <button aria-pressed={aba === 'token'} onclick={() => (aba = 'token')}>Token</button>
  <button aria-pressed={aba === 'condicoes'} onclick={() => (aba = 'condicoes')}>Condições{quantas ? ` (${quantas})` : ''}</button>
</div>

<style>
  .abas {
    display: flex;
    gap: var(--space-1);
  }
  button {
    flex: 1;
    min-height: 36px;
    padding: 0 var(--space-2);
  }
  [aria-pressed='true'] {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  @media (pointer: coarse) {
    button {
      min-height: 44px;
    }
  }
</style>
