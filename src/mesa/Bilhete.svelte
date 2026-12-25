<script lang="ts">
  // Um recado que só uma pessoa lê: o que só ela percebeu, ou o que ela quer dizer ao mestre em segredo.
  import { onMount } from 'svelte'
  import { LETRAS_BILHETE } from '../lib/mesa/protocolo'

  let { para, enviar, fechar }: { para: string; enviar: (texto: string) => void; fechar: () => void } = $props()

  let texto = $state('')
  let campo: HTMLTextAreaElement
  onMount(() => campo.focus())

  function mandar() {
    if (!texto.trim()) return
    enviar(texto.trim())
    fechar()
  }
</script>

<form
  onsubmit={(e) => {
    e.preventDefault()
    mandar()
  }}
>
  <label>
    Só {para} vai ler
    <textarea
      rows="3"
      maxlength={LETRAS_BILHETE}
      bind:value={texto}
      bind:this={campo}
      title="Enter manda, Shift+Enter pula uma linha"
      onkeydown={(e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
        e.preventDefault()
        mandar()
      }}
    ></textarea>
  </label>
  <div>
    <button type="button" onclick={fechar}>Cancelar</button>
    <button class="botao-primario" disabled={!texto.trim()}>Mandar</button>
  </div>
</form>

<style>
  form,
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  label {
    color: var(--texto-suave);
  }
  div {
    display: flex;
    gap: var(--space-2);
  }
  button {
    flex: 1;
  }
</style>
