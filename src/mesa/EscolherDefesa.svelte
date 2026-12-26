<script lang="ts">
  // "Se me atacarem": bloqueio ou esquiva já combinado, para o mestre não precisar parar e perguntar. Só
  // aparece no combate e para quem tem o treinamento.
  import type { SalaJogador } from '../lib/mesa/sala.svelte'

  let { jogador, token }: { jogador: SalaJogador; token: string } = $props()

  const defesa = $derived(jogador.defesas.find((d) => d.id === token))
</script>

{#if defesa}
  <label>
    Se me atacarem
    <select value={defesa.como ?? ''} disabled={jogador.semSinal} onchange={(e) => jogador.escolherDefesa(token, (e.currentTarget.value || null) as 'bloqueio' | 'esquiva' | null)}>
      <option value="">Defesa normal</option>
      {#if defesa.bloqueio !== null}<option value="bloqueio">Bloquear: −{defesa.bloqueio} no dano, só de perto</option>{/if}
      {#if defesa.esquiva !== null}<option value="esquiva">Esquivar: +{defesa.esquiva} na Defesa</option>{/if}
    </select>
    {#if defesa.usada}<small>Você já se defendeu nesta rodada: vale de novo na próxima.</small>{/if}
  </label>
{/if}

<style>
  label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
  }
  select {
    flex: 1;
    min-width: 160px;
    min-height: 40px;
  }
  small {
    flex-basis: 100%;
    color: var(--texto-suave);
  }
</style>
