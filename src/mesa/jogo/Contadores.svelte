<script lang="ts">
  // Os contadores no alto do mapa. O mestre mexe neles aqui mesmo; os jogadores só veem.
  import { encher, faltam, relogio, tocarOuParar, type Contador } from '../../lib/mesa/contadores'
  import Icone from '../../componentes/Icone.svelte'

  let { lista, mudar }: { lista: Contador[]; mudar?: (lista: Contador[]) => void } = $props()

  let agora = $state(Date.now())
  const correndo = $derived(lista.some((c) => c.tipo === 'tempo' && c.acabaEm !== null))
  $effect(() => {
    agora = Date.now()
    if (!correndo) return
    const relogio = setInterval(() => (agora = Date.now()), 250)
    return () => clearInterval(relogio)
  })
  const trocar = (novo: Contador) => mudar?.(lista.map((c) => (c.id === novo.id ? novo : c)))
</script>

{#each lista as c (c.id)}
  {@const cheio = c.tipo === 'partes' ? c.cheias === c.total : !faltam(c, agora)}
  <div class="contador" class:cheio role="group" aria-label="Contador {c.nome}">
    <span class="nome">{#if !c.visivel}<Icone nome="olho-fechado" tamanho={14} />{/if}{c.nome}</span>
    {#if c.tipo === 'partes'}
      {#if mudar}
        <button onclick={() => trocar(encher(c, c.cheias - 1))} disabled={!c.cheias} aria-label="Tirar uma parte de {c.nome}">−</button>
        <span class="partes" aria-hidden="true">{#each { length: c.total } as _, n}<i class:tem={n < c.cheias}></i>{/each}</span>
        <button onclick={() => trocar(encher(c, c.cheias + 1))} disabled={c.cheias >= c.total} aria-label="Encher uma parte de {c.nome}">+</button>
      {:else}
        <span class="partes" aria-hidden="true">{#each { length: c.total } as _, n}<i class:tem={n < c.cheias}></i>{/each}</span>
      {/if}
      <small>{c.cheias}/{c.total}</small>
    {:else}
      <strong role="timer">{cheio ? 'Acabou' : relogio(faltam(c, agora))}</strong>
      {#if mudar && !cheio}<button onclick={() => trocar(tocarOuParar(c, Date.now()))} aria-label="{c.acabaEm === null ? 'Correr' : 'Parar'} {c.nome}"><Icone nome={c.acabaEm === null ? 'tocar' : 'pausa'} tamanho={14} /></button>{/if}
    {/if}
  </div>
{/each}

<style>
  .contador {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-1) var(--space-2);
    max-width: min(340px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .cheio {
    border-color: var(--destaque);
  }
  .cheio :is(strong, small) {
    color: var(--destaque-forte);
  }
  .nome {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .partes {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }
  i {
    width: 11px;
    height: 16px;
    border: 1px solid var(--borda-forte);
    border-radius: 2px;
    transition: background-color 0.3s;
  }
  .tem {
    border-color: var(--destaque);
    background: var(--destaque);
  }
  small {
    color: var(--texto-suave);
    font-variant-numeric: tabular-nums;
  }
  strong {
    font-size: var(--texto-g);
    font-variant-numeric: tabular-nums;
  }
  button {
    display: grid;
    place-items: center;
    min-width: 32px;
    min-height: 32px;
    padding: 0;
  }
  @media (pointer: coarse) {
    button {
      min-width: 40px;
      min-height: 40px;
    }
  }
</style>
