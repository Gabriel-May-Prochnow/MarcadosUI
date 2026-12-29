<script lang="ts" module>
  /** O teste como o mestre preenche; `sucessos` 0 = um teste para cada um. */
  export interface TesteNovo {
    motivo: string
    pericia: string
    dt: number | null
    verDt: boolean
    ajuste: number
    sucessos: number
  }
  export const testeVazio = (): TesteNovo => ({ motivo: '', pericia: 'percepcao', dt: 15, verDt: false, ajuste: 0, sucessos: 0 })
  export const faltaDt = (t: TesteNovo) => !!t.sucessos && t.dt === null
</script>

<script lang="ts">
  // Os campos de um teste de perícia, para pedir agora ou deixar pronto nas anotações.
  import { COMPLEXIDADES, DTS, FALHAS_DO_ESTENDIDO } from '../../lib/mesa/testes'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import EscolherPericia from './EscolherPericia.svelte'

  let { novo = $bindable() }: { novo: TesteNovo } = $props()
</script>

<label>O que está em jogo <input bind:value={novo.motivo} maxlength="80" placeholder="Ouvir atrás da porta" autocomplete="off" /></label>
<EscolherPericia rotulo="Perícia" bind:valor={novo.pericia} vazio="Cada um escolhe a sua" />
<div class="dts" role="group" aria-label="Dificuldade">
  <span>DT</span>
  {#each DTS as dt (dt)}<button aria-pressed={novo.dt === dt} onclick={() => (novo.dt = dt)}>{dt}</button>{/each}
  <CampoNumero bind:valor={novo.dt} nulo min={1} max={99} aria-label="DT" placeholder="Sem" />
</div>
<label class="opcao"><input type="checkbox" bind:checked={novo.verDt} disabled={novo.dt === null} /> Mostrar a DT e quem passou</label>
<div class="dois">
  <label>
    Circunstância
    <select bind:value={novo.ajuste}>
      <option value={2}>Muito boa (+2 dados)</option>
      <option value={1}>Boa (+1 dado)</option>
      <option value={0}>Normal</option>
      <option value={-1}>Ruim (−1 dado)</option>
      <option value={-2}>Muito ruim (−2 dados)</option>
    </select>
  </label>
  <label>
    Tipo
    <select bind:value={novo.sucessos}>
      <option value={0}>Um teste para cada um</option>
      {#each COMPLEXIDADES as c (c.nome)}<option value={c.sucessos}>Em grupo: {c.sucessos} sucessos</option>{/each}
    </select>
  </label>
</div>
{#if novo.sucessos}<p class="fraco">{faltaDt(novo) ? 'O teste em grupo precisa de uma DT.' : `O grupo junta os sucessos em rodadas, antes de ${FALHAS_DO_ESTENDIDO} falhas.${novo.pericia ? '' : ' Cada perícia vale uma vez só.'}`}</p>{/if}

<style>
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  label > :is(input:not([type='checkbox']), select) {
    width: 100%;
    min-width: 0;
    min-height: 40px;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .dts {
    display: grid;
    grid-template-columns: auto repeat(5, 1fr) 1.4fr;
    align-items: center;
    gap: var(--space-1);
  }
  .dts button {
    min-width: 0;
    padding-inline: 0;
  }
  .dts :global(input) {
    min-width: 0;
  }
  .dts [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
    background: var(--destaque-fundo);
  }
  .dois {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
