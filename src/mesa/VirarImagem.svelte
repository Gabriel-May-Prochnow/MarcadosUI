<script lang="ts">
  // Vira a imagem do token, como num espelho, na horizontal ou na vertical.
  import Icone from '../componentes/Icone.svelte'
  import type { Eixo } from '../lib/mesa/cena'

  let { virar }: { virar: (eixo: Eixo) => void } = $props()
</script>

<fieldset>
  <legend>Virar a imagem</legend>
  <button onclick={() => virar('horizontal')} aria-label="Virar na horizontal" title="Virar para o outro lado (Shift+F)"><Icone nome="virar-horizontal" tamanho={16} /> Horizontal</button>
  <button onclick={() => virar('vertical')} aria-label="Virar na vertical" title="Virar de cima para baixo (Shift+V)"><Icone nome="virar-vertical" tamanho={16} /> Vertical</button>
</fieldset>

<style>
  fieldset {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0 0 var(--space-1);
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  button {
    padding-inline: var(--space-2);
  }
</style>
