<script lang="ts">
  // Pentágono de atributos. Clique num valor para rolar o teste; o lápis liga a edição.
  import { ficha } from '../lib/estado.svelte'
  import { rolarAtributo } from '../lib/rolagens'
  import { NOMES_ATRIBUTOS, type Atributo } from '../lib/regras'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
  import Icone from '../componentes/Icone.svelte'

  const agente = $derived(ficha.agente!)
  let editando = $state(false)

  // Posições em % da área (topo, esquerda, direita, baixo-esq., baixo-dir.).
  const POSICOES: Record<Atributo, { x: number; y: number }> = {
    AGI: { x: 50, y: 13 },
    FOR: { x: 13, y: 42 },
    INT: { x: 87, y: 42 },
    PRE: { x: 27, y: 86 },
    VIG: { x: 73, y: 86 },
  }
  const ORDEM: Atributo[] = ['AGI', 'INT', 'VIG', 'PRE', 'FOR']
  const pontos = ORDEM.map((a) => `${POSICOES[a].x * 3},${POSICOES[a].y * 2.8}`).join(' ')

  function ajustar(atributo: Atributo, valor: number) {
    agente.attributes[atributo] = Number.isFinite(valor) ? Math.trunc(valor) : 0
  }
</script>

<section class="painel">
  <div class="topo">
    <h2 class="titulo-secao">Atributos</h2>
    <button
      class="botao-icone"
      class:ativo={editando}
      onclick={() => (editando = !editando)}
      title={editando ? 'Concluir edição' : 'Editar atributos'}
    >
      <Icone nome={editando ? 'check' : 'lapis'} />
    </button>
  </div>

  <div class="pentagono">
    <svg viewBox="0 0 300 280" aria-hidden="true">
      <polygon points={pontos} class="contorno" />
      <polygon points={pontos} class="interno" transform="translate(150 140) scale(0.55) translate(-150 -140)" />
    </svg>
    <span class="centro"><Simbolo elemento={tema.daFicha} tamanho={104} /></span>

    {#each Object.entries(POSICOES) as [chave, pos] (chave)}
      {@const atributo = chave as Atributo}
      <div class="no" style:left="{pos.x}%" style:top="{pos.y}%">
        {#if editando}
          <input
            type="number"
            value={agente.attributes[atributo]}
            oninput={(e) => ajustar(atributo, e.currentTarget.valueAsNumber)}
            aria-label={NOMES_ATRIBUTOS[atributo]}
          />
        {:else}
          <button
            class="valor"
            onclick={() => rolarAtributo(atributo)}
            title="Rolar {NOMES_ATRIBUTOS[atributo]}"
          >
            {agente.attributes[atributo]}
          </button>
        {/if}
        <span class="sigla">{atributo}</span>
      </div>
    {/each}
  </div>
</section>

<style>
  .topo {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .ativo {
    color: var(--destaque);
  }
  .pentagono {
    position: relative;
    width: 100%;
    max-width: 320px;
    aspect-ratio: 300 / 280;
    margin: 0 auto;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .contorno {
    fill: var(--destaque-fundo);
    stroke: var(--destaque);
    stroke-width: 2;
  }
  .interno {
    fill: none;
    stroke: var(--borda);
    stroke-width: 2;
    stroke-dasharray: 4 6;
  }
  .centro {
    position: absolute;
    left: 50%;
    top: 52%;
    transform: translate(-50%, -50%);
    display: grid;
    color: var(--destaque);
    opacity: 0.45;
    pointer-events: none;
  }
  .no {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }
  .valor,
  input {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    border: 2px solid var(--destaque);
    background: var(--bg-elevado);
    font-family: var(--fonte-titulo);
    font-size: calc(30px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    font-variant-numeric: lining-nums;
    line-height: 1;
    text-align: center;
    padding: 0;
  }
  .valor:hover:not(:disabled) {
    background: var(--destaque);
    color: var(--sobre-destaque);
  }
  input {
    border-style: dashed;
  }
  .sigla {
    font-size: var(--texto-p);
    font-weight: 700;
    color: var(--texto);
    padding: 0 4px;
    background: var(--bg-elevado);
  }
</style>
