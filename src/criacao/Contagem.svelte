<script lang="ts">
  // Quantas escolhas faltam: começa no total e diminui a cada uma (pedido do usuário).
  let {
    tem,
    total,
    um = '',
    varios = '',
    onde = '',
    grande = false,
  }: { tem: number; total: number; um?: string; varios?: string; onde?: string; grande?: boolean } = $props()
  const faltam = $derived(total - tem)
</script>

<p class:grande class:falta={faltam !== 0}>
  {#if faltam < 0}
    <b>{-faltam}</b> {faltam === -1 ? um : varios} a mais {onde}
  {:else}
    <b>{faltam}</b> {faltam === 1 ? um : varios} {onde || 'para escolher'}
  {/if}
</p>

<style>
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  .grande b {
    font-size: 20px;
  }
  .falta {
    color: var(--aviso);
  }
</style>
