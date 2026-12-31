<script lang="ts">
  // Alguém usou Dissipar Ritual: o que está ativo na cena, e o que o teste venceu já marcado. Só o mestre vê.
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()
  const d = $derived(mestre.dissipando!)
  const ativos = $derived(mestre.rituaisAtivos(selecionados))
  /** O que o mestre trocou; sem troca, vale a conta da DT. */
  let trocas = $state<Record<string, boolean>>({})
  const sai = (a: { chave: string; dt: number | null }) => trocas[a.chave] ?? (a.dt !== null && a.dt <= d.total)
  const saem = $derived(ativos.filter(sai))

  async function acabar() {
    const quais = saem
    const sala = mestre
    sala.dissipando = null
    for (const a of quais) await a.tirar()
  }
</script>

<div class="dissipar" role="group" aria-label="Dissipar Ritual">
  <span>{d.nome}: Dissipar Ritual <strong>{d.total}</strong></span>
  <button class="botao-icone" onclick={() => (mestre.dissipando = null)} aria-label="Dispensar" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
  <div class="lista">
    {#each ativos as a (a.chave)}
      <label><input type="checkbox" checked={sai(a)} onchange={(e) => (trocas[a.chave] = e.currentTarget.checked)} /> <span>{a.nome}, {a.onde} <small>{a.dt === null ? 'confira a DT' : `DT ${a.dt}`}</small></span></label>
    {:else}<span>{selecionados.length ? 'Nenhum ritual ativo em quem está selecionado.' : 'Nenhum ritual ativo nesta cena.'}</span>{/each}
    {#if ativos.length && !selecionados.length}<small>Selecione um token para ver só os dele.</small>{/if}
  </div>
  {#if ativos.length}<button class="botao-primario" disabled={!saem.length} onclick={acabar}>{saem.length > 1 ? `Acabar com ${saem.length}` : 'Acabar com o ritual'}</button>{/if}
</div>

<style>
  .dissipar {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
    max-width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
  }
  .lista,
  .botao-primario {
    grid-column: 1 / -1;
  }
  .lista {
    display: flex;
    flex-direction: column;
    max-height: 40vh;
    overflow-y: auto;
  }
  .lista label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
  }
  .lista input {
    width: auto;
    min-height: 0;
  }
  small {
    color: var(--texto-suave);
  }
</style>
