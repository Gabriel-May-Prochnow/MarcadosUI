<script lang="ts">
  // Quantas escolhas faltam: começa no total e diminui a cada uma (pedido do usuário).
  // Sem total conhecido (classe não oficial), mostra quantas já foram feitas.
  let {
    tem,
    total,
    um = '',
    varios = '',
    onde = '',
    grande = false,
  }: { tem: number; total: number | null; um?: string; varios?: string; onde?: string; grande?: boolean } = $props()
  const faltam = $derived(total === null ? null : total - tem)
</script>

<p class:grande class:falta={faltam !== null && faltam !== 0}>
  {#if faltam === null}
    <b>{tem}</b> {tem === 1 ? 'escolhida' : 'escolhidas'} {onde}
  {:else if faltam < 0}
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
