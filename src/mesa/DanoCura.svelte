<script lang="ts">
  // Dano e cura num campo só: digitar e Enter, e o campo já espera o próximo.
  let { rotulo = 'Dano ou cura', aplicar }: { rotulo?: string; /** Negativo = dano. */ aplicar: (soma: number) => void } = $props()

  let valor = $state<number | null>(null)
  let campo: HTMLInputElement
  const certo = $derived(!!valor && valor >= 1)

  function usar(sentido: 1 | -1) {
    if (!certo) return
    aplicar(sentido * Math.min(9999, Math.floor(valor!)))
    valor = null
    campo.focus()
  }
</script>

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
    aria-label={rotulo}
    title="Enter tira, Shift+Enter cura"
    onkeydown={(e) => {
      if (e.key !== 'Enter' || !e.shiftKey) return
      e.preventDefault()
      usar(1)
    }}
  />
  <button disabled={!certo}>Dano</button>
  <button type="button" onclick={() => usar(1)} disabled={!certo}>Cura</button>
</form>

<style>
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
