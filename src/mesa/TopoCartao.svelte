<script lang="ts">
  // O alto de cada painel da mesa: o nome dele e o botão de fechar, à vista mesmo com o resto rolado.
  import Icone from '../componentes/Icone.svelte'

  let { titulo, fechar }: { titulo: string; fechar: () => void } = $props()
</script>

<header>
  <strong>{titulo}</strong>
  <button class="botao-icone" type="button" onclick={fechar} aria-label="Fechar o painel" title="Fechar (Esc)"><Icone nome="fechar" /></button>
</header>

<style>
  header {
    position: sticky;
    z-index: 1;
    top: calc(-1 * var(--space-3));
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    /* Cobre a folga do cartão, para nada aparecer por cima ao rolar. */
    margin: calc(-1 * var(--space-3)) calc(-1 * var(--space-3)) 0;
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border-bottom: 1px solid var(--borda);
    /* Refaz o canto marcado do .painel, que ficaria embaixo. */
    background:
      linear-gradient(var(--canto) 0 0) 0 0 / 13px 1px no-repeat,
      linear-gradient(var(--canto) 0 0) 0 0 / 1px 13px no-repeat,
      var(--bg-elevado);
  }
  strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  button {
    flex: none;
    min-width: 36px;
    min-height: 36px;
  }
  @media (pointer: coarse) {
    button {
      min-width: 44px;
      min-height: 44px;
    }
  }
</style>
