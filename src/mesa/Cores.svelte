<script lang="ts">
  import { CORES } from './cores'
  let { cor, usar }: { cor: string; usar: (cor: string) => void } = $props()
</script>

<div class="cores">
  {#each CORES as c, i (c)}
    <button class="cor" style:background={c} aria-pressed={cor === c} aria-label="Cor {i + 1}" onclick={() => usar(c)}></button>
  {/each}
</div>

<style>
  .cores {
    display: flex;
    justify-content: space-between;
  }
  .cor {
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
  }
  .cor[aria-pressed='true'] {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  [aria-pressed='true'] {
    border-color: var(--destaque);
  }
</style>
