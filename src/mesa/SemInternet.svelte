<script lang="ts">
  // Aviso de que a internet deste aparelho caiu. Não cobre o mapa nem trava nada: fechado, vira um botão.
  import { internet } from '../lib/internet.svelte'
  import FraseSemInternet from './FraseSemInternet.svelte'

  let { mestre, ligados }: { mestre: boolean; ligados: number } = $props()

  let fechado = $state(false)
  // Cada queda avisa de novo.
  $effect(() => {
    if (!internet.fora) fechado = false
  })
</script>

{#if internet.fora && fechado}
  <button class="selo" onclick={() => (fechado = false)} aria-label="Sem internet: ver o aviso"><span aria-hidden="true">💩</span> Sem internet</button>
{:else if internet.fora}
  <div class="aviso" role="status">
    <FraseSemInternet pequena />
    {#if mestre}
      <p>
        O jogo continua neste aparelho e tudo fica salvo nele. As fichas vão para a conta e os jogadores voltam sozinhos quando a internet voltar.
        {#if ligados}Quem está na mesma rede que você pode continuar na mesa.{/if}
      </p>
    {:else}
      <p>Você volta para a mesa sozinho quando a internet voltar.</p>
    {/if}
    <button onclick={() => (fechado = true)}>{mestre ? 'Continuar jogando' : 'Fechar'}</button>
  </div>
{/if}

<style>
  .aviso {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    text-align: center;
  }
  p {
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .selo {
    min-height: 40px;
    border-color: var(--aviso);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
</style>
