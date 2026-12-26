<script lang="ts">
  import { confirmar } from '../lib/dialogos.svelte'
  import { apagarLog, avisar, carregarLog, log } from '../lib/estado.svelte'
  import { campanhaAtiva, limparLogDaCampanha } from '../lib/campanhaAtiva.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import AtalhoDados from './AtalhoDados.svelte'
  import Icone from './Icone.svelte'
  import LogLista from './LogLista.svelte'

  $effect(() => {
    if (log.aberto && !log.campanha) carregarLog()
  })

  const podeLimpar = $derived(log.campanha ? log.campanha.mestre && log.campanha.rolagens.length > 0 : log.rolagens.length > 0)

  async function limpar() {
    try {
      if (log.campanha) {
        if (await confirmar(`Apagar todas as rolagens da campanha "${log.campanha.titulo}"? Some para todos os jogadores.`, { botao: 'Apagar', perigo: true })) {
          await limparLogDaCampanha()
        }
      } else if (await confirmar('Apagar todo o histórico de rolagens deste aparelho?', { botao: 'Apagar', perigo: true })) {
        await apagarLog()
      }
    } catch (e) {
      avisar({ tipo: 'erro', titulo: 'Não foi possível limpar', texto: mensagemAmigavel(e) })
    }
  }
</script>

{#if log.aberto}
  <aside class="gaveta" aria-label="Resultados das rolagens">
    <header>
      <div class="titulo">
        <h2>Resultados</h2>
        <small>{log.campanha ? `Campanha: ${log.campanha.titulo} · ao vivo` : 'Só neste aparelho'}</small>
      </div>
      <div>
        <button
          class="botao-icone"
          onclick={limpar}
          title={log.campanha ? 'Apagar o log da campanha' : 'Limpar histórico'}
          disabled={!podeLimpar}
        >
          <Icone nome="lixeira" />
        </button>
        <button class="botao-icone" onclick={() => (log.aberto = false)} aria-label="Fechar resultados">
          <Icone nome="fechar" />
        </button>
      </div>
    </header>
    <div class="dados"><AtalhoDados /></div>
    {#if log.campanha?.mestre}
      <label class="secreta">
        <input type="checkbox" bind:checked={campanhaAtiva.secreta} />
        <span><Icone nome="olho-fechado" tamanho={14} /> Rolagem secreta <small>(só você vê o resultado)</small></span>
      </label>
    {/if}
    {#if log.campanha}
      <LogLista rolagens={log.campanha.rolagens} carregando={log.campanha.carregando} />
    {:else}
      <LogLista rolagens={log.rolagens} />
    {/if}
  </aside>
{/if}

<style>
  .gaveta {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(360px, 100vw);
    background: var(--bg-elevado);
    border-left: 1px solid var(--borda-forte);
    box-shadow: var(--sombra);
    z-index: 40;
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--borda);
  }
  .titulo {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .titulo small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h2 {
    font-size: var(--texto-g);
  }
  .dados {
    padding: var(--space-1) var(--space-4);
    border-bottom: 1px solid var(--borda);
  }
  .secreta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    border-bottom: 1px solid var(--borda);
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .secreta span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .secreta small {
    color: var(--texto-fraco);
  }
</style>
