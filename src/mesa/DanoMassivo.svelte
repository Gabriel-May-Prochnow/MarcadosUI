<script lang="ts">
  // Um golpe levou pelo menos metade da Vida de um personagem: a Fortitude já vem rolada, e o mestre confirma.
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  /** Um por vez: o seguinte aparece quando este sai. */
  const atual = $derived(mestre.massivos.find((m) => m.cena === mestre.cenaId))
  const token = $derived(atual && mestre.cena.tokens.find((t) => t.id === atual.token))
  let trocado = $state<{ id: number; passou: boolean } | null>(null)
  const passou = $derived(trocado && trocado.id === atual?.id ? trocado.passou : (atual?.passou ?? false))
</script>

{#if atual && token}
  <div class="massivo" role="status" aria-label="Dano massivo em {token.nome}">
    <div class="topo">
      <strong>Dano massivo: {token.nome || 'Token sem nome'}</strong>
      <button class="botao-icone" onclick={() => mestre.fecharMassivo(atual.id)} aria-label="Dispensar este teste" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
    </div>
    <span class="quem">Levou {atual.dano}, pelo menos metade da Vida.</span>
    <div class="topo">
      <span>Fortitude DT {atual.dt}</span>
      <button class:passou onclick={() => (trocado = { id: atual.id, passou: !passou })} title="Tocar para trocar" aria-label="{atual.total}, {passou ? 'passou' : 'falhou'}. Tocar para trocar">{atual.total}, {passou ? 'passou' : 'falhou'}</button>
    </div>
    {#if passou}
      <button onclick={() => mestre.fecharMassivo(atual.id)}>Continua de pé</button>
    {:else}
      <button class="botao-primario" onclick={() => mestre.cairDoMassivo(atual)}>Cai com 0 PV</button>
    {/if}
  </div>
{/if}

<style>
  .massivo {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--pv);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
    pointer-events: auto;
  }
  .topo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .quem {
    color: var(--texto-suave);
  }
  .passou {
    color: var(--sucesso);
  }
</style>
