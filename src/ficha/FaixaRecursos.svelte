<script lang="ts">
  // Vida, Sanidade e Esforço sempre à vista no celular. Tocar num deles abre os botões de mudar.
  import { ficha } from '../lib/estado.svelte'
  import type { ChaveRecurso } from '../lib/esquema'
  import BarraRecurso from './BarraRecurso.svelte'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)

  const VIDA = { chave: 'pv', rotulo: 'Vida', cor: 'var(--pv)', icone: 'vida' } as const
  const recursos = $derived(
    agente.optionalRules.determination
      ? [VIDA, { chave: 'pd', rotulo: 'Determinação', cor: 'var(--pd)', icone: 'determinacao' } as const]
      : [
          VIDA,
          { chave: 'san', rotulo: 'Sanidade', cor: 'var(--san)', icone: 'sanidade' } as const,
          { chave: 'pe', rotulo: 'Esforço', cor: 'var(--pe)', icone: 'esforco' } as const,
        ],
  )
  let escolhido = $state<ChaveRecurso | null>(null)
  const aberto = $derived(recursos.find((r) => r.chave === escolhido))
  const parte = (chave: ChaveRecurso) => Math.min(100, Math.max(0, (agente.resources[chave].current / (calc[chave].max || 1)) * 100))
</script>

<div class="faixa">
  <div class="recursos">
    {#each recursos as r (r.chave)}
      <button
        style:--cor={r.cor}
        aria-expanded={escolhido === r.chave}
        aria-label="{r.rotulo}: {agente.resources[r.chave].current} de {calc[r.chave].max}. Mudar"
        onclick={() => (escolhido = escolhido === r.chave ? null : r.chave)}
      >
        <span class="cheio" style:width="{parte(r.chave)}%"></span>
        <small>{r.rotulo}</small>
        <strong>{agente.resources[r.chave].current}/{calc[r.chave].max}</strong>
      </button>
    {/each}
  </div>
  {#if aberto}
    {#key aberto.chave}<BarraRecurso {...aberto} />{/key}
  {/if}
</div>

<style>
  .faixa {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0 calc(var(--space-2) * -1);
    padding: var(--space-1) var(--space-2) var(--space-2);
    background: var(--bg);
  }
  .recursos {
    display: flex;
    gap: 6px;
  }
  button {
    position: relative;
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 46px;
    padding: 2px;
    overflow: hidden;
    /* Fundo sempre escuro: o número é branco em todos os temas. */
    background: color-mix(in srgb, var(--cor) 30%, #0c0c10);
    border-color: var(--cor);
    color: #fff;
    line-height: 1.15;
    text-shadow: 0 1px 2px rgb(0 0 0 / 70%);
  }
  button:hover:not(:disabled) {
    background: color-mix(in srgb, var(--cor) 30%, #0c0c10);
    border-color: var(--cor);
  }
  button[aria-expanded='true'] {
    outline: 2px solid var(--texto);
    outline-offset: -1px;
  }
  .cheio {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--cor);
    transition: width 0.25s ease-out;
  }
  small,
  strong {
    position: relative;
  }
  small {
    font-size: 12px;
    font-weight: 600;
  }
  strong {
    font-size: 17px;
    font-variant-numeric: tabular-nums;
  }
</style>
