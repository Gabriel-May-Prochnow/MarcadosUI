<script lang="ts">
  // A habilidade que entra junto da ação escolhida, com o custo.
  import type { PoderNaCena } from '../../lib/mesa/jogo.svelte'

  let { poderes, acao, ligado = $bindable() }: { poderes: PoderNaCena[]; /** Como em `AcaoDaCena`. */ acao: string; ligado: boolean } = $props()
  const p = $derived(poderes.find((x) => x.acao === acao))
</script>

{#if p}
  <label><input type="checkbox" bind:checked={ligado} disabled={!p.pode} /> <span>{p.nome}{p.custo ? ` (${p.custo} PE)` : ''}: {p.dica}{p.pode ? '' : ' Faltam PE.'}</span></label>
{/if}

<style>
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
</style>
