<script lang="ts">
  // O elemento ou o ritual que a habilidade pede (Mestre em Elemento, Ritual Predileto).
  import { ficha } from '../lib/estado.svelte'
  import type { Habilidade } from '../lib/esquema'
  import { escolhaDe, nomeBonito } from '../lib/habilidadesAutomaticas'
  import { ELEMENTOS } from '../lib/regras'

  let { h, tipo }: { h: Habilidade; tipo: 'elemento' | 'ritual' } = $props()
  const atual = $derived(escolhaDe(h))
  const lista = $derived([...new Set([...(tipo === 'elemento' ? ELEMENTOS.filter((e) => e !== 'Varia') : ficha.agente!.rituals.list.map((r) => r.name)), atual])].filter(Boolean))
</script>

<label>
  <span>{tipo === 'elemento' ? 'Elemento' : 'Ritual'}</span>
  <select value={atual} disabled={ficha.somenteLeitura} onchange={(e) => (h.choice = e.currentTarget.value)} aria-label="{tipo === 'elemento' ? 'Elemento' : 'Ritual'} de {nomeBonito(h)}">
    <option value="">Escolher</option>
    {#each lista as nome (nome)}<option>{nome}</option>{/each}
  </select>
</label>

<style>
  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  select {
    flex: 0 1 220px;
    min-width: 0;
    min-height: 44px;
  }
</style>
