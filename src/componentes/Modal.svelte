<script lang="ts">
  import type { Snippet } from 'svelte'
  import Icone from './Icone.svelte'

  let {
    aberto,
    titulo,
    onfechar,
    children,
    rodape,
    largura = '640px',
  }: {
    aberto: boolean
    titulo: string
    onfechar: () => void
    children: Snippet
    rodape?: Snippet
    largura?: string
  } = $props()

  let dialogo: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (!dialogo) return
    if (aberto && !dialogo.open) dialogo.showModal()
    if (!aberto && dialogo.open) dialogo.close()
  })
</script>

<!-- O aviso de que fechou chega depois: se a janela já abriu de novo (uma pergunta atrás da outra), não vale. -->
<dialog
  bind:this={dialogo}
  style:--largura={largura}
  onclose={() => aberto && !dialogo?.open && onfechar()}
  onclick={(e) => e.target === dialogo && onfechar()}
>
  {#if aberto}
    <div class="caixa">
      <header>
        <h2>{titulo}</h2>
        <button class="botao-icone" type="button" onclick={onfechar} aria-label="Fechar">
          <Icone nome="fechar" />
        </button>
      </header>
      <div class="conteudo">
        {@render children()}
      </div>
      {#if rodape}
        <footer>{@render rodape()}</footer>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog {
    padding: 0;
    border: 1px solid var(--borda-forte);
    border-top: 3px solid var(--destaque);
    border-radius: var(--raio-p);
    background: var(--bg-elevado);
    color: var(--texto);
    width: min(var(--largura), calc(100vw - var(--space-4)));
    max-height: calc(100dvh - var(--space-6));
    box-shadow: var(--sombra);
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 70%);
  }
  .caixa {
    display: flex;
    flex-direction: column;
    max-height: calc(100dvh - var(--space-6));
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--borda);
  }
  h2 {
    font-size: calc(22px * var(--escala-titulo));
  }
  .conteudo {
    padding: var(--space-4);
    overflow-y: auto;
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-top: 1px solid var(--borda);
  }
</style>
