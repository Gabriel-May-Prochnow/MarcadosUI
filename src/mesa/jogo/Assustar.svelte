<script lang="ts">
  // Medo: uma visão pede Vontade e tira Sanidade (ou PD). Usa o mesmo pedido da Presença Perturbadora.
  import { expressaoValida } from '../../lib/dados'
  import { VISOES } from '../../lib/medo'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import QuemParticipa from './QuemParticipa.svelte'

  let { mestre, fechar }: { mestre: SalaMestre; fechar: () => void } = $props()

  let qual = $state(0)
  const visao = $derived(VISOES[qual])
  let dt = $derived<number>(visao.dt)
  let dano = $derived<string>(visao.dano)
  let escolhidos = $state.raw<string[] | null>(null)
  let quem = $state<ReturnType<typeof QuemParticipa>>()
  /** O pedido vai para o token: quem não está na cena fica de fora. */
  const naCena = $derived(new Set(mestre.cena.tokens.filter((t) => !t.oculto).map((t) => t.fichaId)))
  const fora = $derived((escolhidos ?? []).some((f) => !naCena.has(f)))
</script>

<p class="fraco">Vontade contra o que eles viram. {visao.anula ? 'Quem passa não perde nada.' : 'Quem passa perde metade.'} Sempre custa pelo menos 1, mesmo com resistência.</p>
<label>O que apareceu <select bind:value={qual}>{#each VISOES as v, i (v.nome)}<option value={i}>{v.nome}: DT {v.dt}, {v.dano}</option>{/each}</select></label>
<small>{visao.exemplo}, por exemplo.</small>
<div class="dois">
  <label>DT de Vontade <CampoNumero bind:valor={dt} min={1} max={99} /></label>
  <label>Dano mental <input bind:value={dano} autocomplete="off" /></label>
</div>
<QuemParticipa bind:this={quem} {mestre} bind:escolhidos />
{#if fora}<p class="fraco">Só recebe o pedido quem tem o token nesta cena.</p>{/if}
<button class="botao-primario" disabled={!expressaoValida(dano) || !naCena.size || mestre.preparando} onclick={() => mestre.pedirVisao({ nome: visao.nome, anula: visao.anula, dt, dano, fichas: quem!.lista() }) && fechar()}>Pedir o teste</button>
{#if mestre.preparando}<p class="fraco">Esta cena ainda não está com os jogadores.</p>{/if}

<style>
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  label > :is(select, input),
  .dois :global(input) {
    width: 100%;
    min-width: 0;
  }
  .dois {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  p {
    margin: 0;
  }
  small,
  .fraco {
    color: var(--texto-suave);
  }
</style>
