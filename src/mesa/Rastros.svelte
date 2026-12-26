<script lang="ts">
  // O ponteiro e o rastro de quem aponta no mapa, por cima de tudo, em pontos da tela: a grossura não
  // muda com o zoom.
  import { corDeQuemAponta, rastroEm } from '../lib/mesa/rastro'
  import type { Sala } from '../lib/mesa/sala.svelte'

  let { sala, vista }: { sala: Sala; vista: { x: number; y: number; zoom: number } } = $props()

  let agora = $state(performance.now())
  // A sala tira cada rastro da lista quando ele acaba, e a conta para junto.
  const algum = $derived(sala.rastros.length > 0)
  $effect(() => {
    if (!algum) return
    let quadro = 0
    const passar = () => {
      agora = performance.now()
      quadro = requestAnimationFrame(passar)
    }
    passar()
    return () => cancelAnimationFrame(quadro)
  })

  const X = (x: number) => vista.x + x * vista.zoom
  const Y = (y: number) => vista.y + y * vista.zoom
</script>

{#if algum}
  <svg class="rastros" aria-hidden="true">
    {#each sala.rastros as r (r.quem)}
      {@const { trechos, ponta } = rastroEm(r, agora)}
      <g style:--cor={corDeQuemAponta(r.nome, sala.pessoas)} data-rastro={r.nome}>
        {#each trechos as t, i (i)}<line x1={X(t.x1)} y1={Y(t.y1)} x2={X(t.x2)} y2={Y(t.y2)} stroke-width={2 + 7 * t.forca} />{/each}
        {#if ponta}
          <circle cx={X(ponta.x)} cy={Y(ponta.y)} r="7" />
          {#if r.quem !== 'eu'}<text x={X(ponta.x) + 14} y={Y(ponta.y) + 22}>{r.nome}</text>{/if}
        {/if}
      </g>
    {/each}
  </svg>
{/if}

<style>
  .rastros {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  line {
    stroke: var(--cor);
    stroke-linecap: round;
  }
  circle {
    fill: #fff;
    stroke: var(--cor);
    stroke-width: 4;
  }
  text {
    fill: var(--texto);
    stroke: var(--bg);
    stroke-width: 4;
    paint-order: stroke;
    font-size: 14px;
    font-weight: 700;
  }
</style>
