<script lang="ts">
  import Modal from './Modal.svelte'
  import { dialogo } from '../lib/dialogos.svelte'

  let valor = $state('')
  let campo: HTMLInputElement | undefined = $state()

  $effect(() => {
    if (dialogo.atual?.tipo === 'perguntar') {
      valor = dialogo.atual.valor
      queueMicrotask(() => campo?.select())
    }
  })

  function cancelar() {
    const d = dialogo.atual
    d?.responder(d.tipo === 'perguntar' ? null : false)
  }

  function aceitar() {
    const d = dialogo.atual
    if (!d) return
    d.responder(d.tipo === 'perguntar' ? valor : true)
  }
</script>

<Modal aberto={!!dialogo.atual} titulo={dialogo.atual?.titulo ?? ''} largura="440px" onfechar={cancelar}>
  {#if dialogo.atual}
    {#if dialogo.atual.texto}<p class="texto">{dialogo.atual.texto}</p>{/if}
    {#if dialogo.atual.tipo === 'perguntar'}
      <form onsubmit={(e) => (e.preventDefault(), aceitar())}>
        <input bind:this={campo} bind:value={valor} aria-label={dialogo.atual.titulo} />
      </form>
    {/if}
  {/if}
  {#snippet rodape()}
    {#if dialogo.atual}
      {#if dialogo.atual.tipo !== 'avisar'}
        <button type="button" onclick={cancelar}>Cancelar</button>
      {/if}
      <button
        type="button"
        class={dialogo.atual.perigo ? 'botao-perigo' : 'botao-primario'}
        onclick={aceitar}
      >
        {dialogo.atual.botao}
      </button>
    {/if}
  {/snippet}
</Modal>

<style>
  .texto {
    margin: 0;
    white-space: pre-line;
    line-height: 1.5;
  }
  input {
    width: 100%;
    margin-top: var(--space-2);
  }
</style>
