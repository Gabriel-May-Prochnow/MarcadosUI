<script lang="ts">
  // Dano e cura num campo só: digitar e Enter, e o campo já espera o próximo.
  import type { ChaveRecurso } from '../lib/esquema'

  let {
    rotulo = 'Dano ou cura',
    recursos = [],
    aplicar,
  }: {
    rotulo?: string
    /** Além dos PV: SAN e PE, ou PD, com o texto que aparece no botão. */
    recursos?: { chave: ChaveRecurso; rotulo: string; valores?: string }[]
    /** Negativo = dano. */
    aplicar: (soma: number, chave: ChaveRecurso) => void
  } = $props()

  let escolhido = $state<ChaveRecurso>('pv')
  const recurso = $derived(recursos.find((r) => r.chave === escolhido))

  let valor = $state<number | null>(null)
  let campo: HTMLInputElement
  const certo = $derived(!!valor && valor >= 1)

  function usar(sentido: 1 | -1) {
    if (!certo) return
    aplicar(sentido * Math.min(9999, Math.floor(valor!)), recurso?.chave ?? 'pv')
    valor = null
    campo.focus()
  }
</script>

{#if recursos.length}
  <div class="recursos" role="group" aria-label="O que muda">
    {#each [{ chave: 'pv' as const, rotulo: 'PV', valores: undefined }, ...recursos] as r (r.chave)}
      <button
        aria-pressed={r.chave === (recurso?.chave ?? 'pv')}
        onclick={() => {
          escolhido = r.chave
          campo.focus()
        }}>{r.rotulo}{#if r.valores}<small>{r.valores}</small>{/if}</button
      >
    {/each}
  </div>
{/if}
<form
  onsubmit={(e) => {
    e.preventDefault()
    usar(-1)
  }}
>
  <input
    type="number"
    min="1"
    max="9999"
    data-dano
    bind:this={campo}
    bind:value={valor}
    placeholder="Quanto"
    aria-label={recurso ? `Quanto de ${recurso.rotulo}` : rotulo}
    title={recurso ? 'Enter tira, Shift+Enter devolve' : 'Enter tira, Shift+Enter cura'}
    onkeydown={(e) => {
      if (e.key !== 'Enter' || !e.shiftKey) return
      e.preventDefault()
      usar(1)
    }}
  />
  <button disabled={!certo}>{recurso ? 'Tirar' : 'Dano'}</button>
  <button type="button" onclick={() => usar(1)} disabled={!certo}>{recurso ? 'Devolver' : 'Cura'}</button>
</form>

<style>
  .recursos {
    display: flex;
    gap: var(--space-1);
  }
  .recursos button {
    display: flex;
    flex: 1;
    align-items: baseline;
    justify-content: center;
    gap: var(--space-1);
    padding-inline: var(--space-1);
  }
  .recursos button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  small {
    color: var(--texto-suave);
  }
  form {
    display: flex;
    gap: var(--space-2);
  }
  input {
    flex: 1;
    width: 100%;
    min-width: 0;
  }
</style>
