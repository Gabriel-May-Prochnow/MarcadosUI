<script lang="ts">
  // Liga e desliga os dados 3D e o som deles, e abre a escolha da aparência, ao lado de onde se rola.
  import { dados3d } from '../lib/dados3d.svelte'
  import Icone from './Icone.svelte'
</script>

<div class="atalho-dados">
  <label title="Os dados rolam na tela antes do resultado">
    <input type="checkbox" checked={dados3d.ligado} onchange={(e) => dados3d.ligar(e.currentTarget.checked)} /> Dados 3D
  </label>
  <button type="button" class="som" aria-pressed={dados3d.som} aria-label="Som dos dados" title={dados3d.som ? 'Som dos dados ligado' : 'Som dos dados desligado'} onclick={() => dados3d.ligarSom(!dados3d.som)}>
    <Icone nome={dados3d.som ? 'som' : 'mudo'} tamanho={18} />
  </button>
  <button type="button" onclick={() => (dados3d.escolhendo = true)}><Icone nome="paleta" tamanho={14} /> Meus dados</button>
</div>

<style>
  .atalho-dados {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 34px;
  }
  .som {
    margin-left: auto;
  }
  button {
    min-height: 34px;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--texto-p);
  }
</style>
