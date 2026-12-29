<script lang="ts">
  // Distância, forma e cor de uma luz: do token, de uma parada no mapa ou de um tipo.
  import { aberturaValida, metrosValidos, temLado } from '../lib/mesa/luzes'

  interface Props {
    luz: { metros: number; abertura: number; cor: string; rumo?: number }
    /** `campo`: o que está sendo mudado, para o Desfazer juntar o que se digita. */
    mudar: (novo: { metros?: number; abertura?: number; cor?: string; rumo?: number }, campo: string) => void
  }
  let { luz, mudar }: Props = $props()
  const deLado = $derived(temLado(luz))
</script>

<label>
  Ilumina até, em metros
  <input
    type="number"
    min="0.1"
    step="any"
    value={luz.metros}
    oninput={(e) => {
      const n = e.currentTarget.valueAsNumber
      if (n > 0) mudar({ metros: metrosValidos(n) }, 'metros')
    }}
    onblur={(e) => (e.currentTarget.value = String(luz.metros))}
  />
</label>
<label>
  Forma
  <select value={deLado ? 'lado' : 'volta'} onchange={(e) => mudar({ abertura: e.currentTarget.value === 'lado' ? 60 : 360 }, 'forma')}>
    <option value="volta">Em volta</option>
    <option value="lado">Para um lado só</option>
  </select>
</label>
{#if deLado}
  <label>
    Largura do facho: {luz.abertura}°
    <input type="range" min="10" max="180" step="5" value={luz.abertura} oninput={(e) => mudar({ abertura: aberturaValida(e.currentTarget.valueAsNumber) }, 'abertura')} />
  </label>
  {#if luz.rumo !== undefined}
    <label>
      Direção: {luz.rumo}°
      <input type="range" min="0" max="355" step="5" value={luz.rumo} oninput={(e) => mudar({ rumo: e.currentTarget.valueAsNumber }, 'rumo')} />
    </label>
  {/if}
{/if}
<label class="cor">
  Cor da luz
  <input type="color" value={luz.cor} oninput={(e) => mudar({ cor: e.currentTarget.value }, 'cor')} />
</label>

<style>
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .cor {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  .cor input {
    width: 56px;
    min-height: 34px;
    padding: 2px;
  }
</style>
