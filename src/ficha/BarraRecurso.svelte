<script lang="ts">
  import { ficha } from '../lib/estado.svelte'
  import type { ChaveRecurso } from '../lib/esquema'
  import Icone from '../componentes/Icone.svelte'

  let { chave, rotulo, cor }: { chave: ChaveRecurso; rotulo: string; cor: string } = $props()

  const PASSO_GRANDE = 5

  const recurso = $derived(ficha.agente!.resources[chave])
  const maximo = $derived(ficha.calc![chave])
  const proporcao = $derived(maximo.max > 0 ? Math.min(1, Math.max(0, recurso.current / maximo.max)) : 0)

  function mudar(delta: number) {
    const novo = recurso.current + delta
    recurso.current = Math.max(0, Math.min(maximo.max, novo))
  }

  function definirAtual(valor: number) {
    if (Number.isFinite(valor)) recurso.current = Math.trunc(valor)
  }

  function definirMaximo(valor: number) {
    if (!Number.isFinite(valor)) return
    const v = Math.max(0, Math.trunc(valor))
    recurso.maxOverride = v === maximo.calculado ? null : v
  }
</script>

<div class="recurso" style:--cor={cor}>
  <div class="cabecalho">
    <span class="rotulo">{rotulo}</span>
    {#if maximo.manual}
      <button
        class="botao-icone restaurar"
        onclick={() => (recurso.maxOverride = null)}
        title="Máximo editado à mão. Clique para voltar ao calculado ({maximo.calculado})."
      >
        <Icone nome="reset" tamanho={14} /> manual
      </button>
    {/if}
  </div>
  <div class="linha">
    <button class="passo" onclick={() => mudar(-PASSO_GRANDE)} title="−{PASSO_GRANDE}">«</button>
    <button class="passo" onclick={() => mudar(-1)} title="−1">‹</button>
    <div class="barra" role="meter" aria-valuenow={recurso.current} aria-valuemin={0} aria-valuemax={maximo.max} aria-label={rotulo}>
      <div class="preenchido" style:width="{proporcao * 100}%"></div>
      <div class="valores">
        <input
          type="number"
          value={recurso.current}
          onchange={(e) => definirAtual(e.currentTarget.valueAsNumber)}
          aria-label="{rotulo} atual"
        />
        <span>/</span>
        <input
          type="number"
          value={maximo.max}
          onchange={(e) => definirMaximo(e.currentTarget.valueAsNumber)}
          aria-label="{rotulo} máximo"
          title="Máximo calculado: {maximo.calculado}"
        />
      </div>
    </div>
    <button class="passo" onclick={() => mudar(1)} title="+1">›</button>
    <button class="passo" onclick={() => mudar(PASSO_GRANDE)} title="+{PASSO_GRANDE}">»</button>
  </div>
</div>

<style>
  .cabecalho {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 22px;
  }
  .restaurar {
    gap: 2px;
    display: inline-flex;
    font-size: var(--texto-p);
    color: var(--pe);
    min-height: 0;
    padding: 0 var(--space-1);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .passo {
    width: 28px;
    height: 32px;
    padding: 0;
    font-size: var(--texto-g);
    line-height: 1;
    color: var(--texto-suave);
  }
  .barra {
    position: relative;
    flex: 1;
    height: 32px;
    border-radius: var(--raio-p);
    background: color-mix(in srgb, var(--cor) 18%, var(--bg-campo));
    border: 1px solid color-mix(in srgb, var(--cor) 45%, transparent);
    overflow: hidden;
  }
  .preenchido {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--cor);
    opacity: 0.85;
    transition: width 0.2s;
  }
  .valores {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;
    gap: 2px;
    font-weight: 700;
    text-shadow: 0 1px 2px rgb(0 0 0 / 70%);
  }
  .valores input {
    width: 3.2em;
    background: transparent;
    border: none;
    text-align: center;
    font-weight: 700;
    padding: 0;
    text-shadow: inherit;
  }
  .valores input:first-child {
    text-align: right;
  }
  .valores input:last-child {
    text-align: left;
  }
  .valores input:focus-visible {
    outline: 1px solid var(--texto);
  }
</style>
