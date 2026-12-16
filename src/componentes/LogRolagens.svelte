<script lang="ts">
  import { apagarLog, carregarLog, log } from '../lib/estado.svelte'
  import Icone from './Icone.svelte'

  let lista: HTMLElement | undefined = $state()

  $effect(() => {
    if (log.aberto) carregarLog()
  })

  // Rola para o fim quando chega uma rolagem nova.
  $effect(() => {
    if (log.aberto && log.rolagens.length && lista) {
      queueMicrotask(() => lista?.scrollTo({ top: lista.scrollHeight }))
    }
  })

  const formatoData = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  async function limpar() {
    if (confirm('Apagar todo o histórico de rolagens deste navegador?')) await apagarLog()
  }
</script>

{#if log.aberto}
  <aside class="gaveta" aria-label="Resultados das rolagens">
    <header>
      <h2>Resultados</h2>
      <div>
        <button class="botao-icone" onclick={limpar} title="Limpar histórico" disabled={!log.rolagens.length}>
          <Icone nome="lixeira" />
        </button>
        <button class="botao-icone" onclick={() => (log.aberto = false)} aria-label="Fechar resultados">
          <Icone nome="fechar" />
        </button>
      </div>
    </header>
    <ol bind:this={lista}>
      {#each log.rolagens as r (r.id)}
        <li class:critico={r.critical}>
          <div class="meta">
            <span>{r.characterName}</span>
            <time>{formatoData.format(new Date(r.createdAt))}</time>
          </div>
          <div class="cartao">
            <strong><Icone nome="d20" tamanho={14} /> {r.label}</strong>
            {#if r.kind === 'attack'}
              <div class="ataque">
                <span><small>ATAQUE</small>{r.attack}</span>
                <span><small>DANO</small>{r.damage}</span>
              </div>
            {:else}
              <div class="linha">
                <code>{r.detail.split(' = ')[0]}</code>
                <span class="total">{r.total}</span>
              </div>
            {/if}
          </div>
        </li>
      {:else}
        <li class="vazio">Nenhuma rolagem ainda.</li>
      {/each}
    </ol>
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
  h2 {
    font-size: var(--texto-g);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: var(--space-3);
    overflow-y: auto;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .meta {
    display: flex;
    justify-content: space-between;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
    margin-bottom: var(--space-1);
  }
  .meta span {
    color: var(--texto-suave);
    font-weight: 600;
  }
  .cartao {
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    border-left: 3px solid var(--destaque);
    border-radius: var(--raio);
    padding: var(--space-2) var(--space-3);
  }
  .critico .cartao {
    border-left-color: var(--sucesso);
  }
  strong {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .linha {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-2);
  }
  code {
    font-family: var(--fonte-mono);
    font-size: var(--texto-p);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .total {
    font-size: 22px;
    font-weight: 700;
  }
  .ataque {
    display: flex;
    gap: var(--space-5);
    font-size: 22px;
    font-weight: 700;
  }
  .ataque span {
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }
  .ataque small {
    font-size: var(--texto-p);
    font-weight: 400;
    color: var(--texto-fraco);
  }
  .critico .total,
  .critico .ataque span {
    color: var(--sucesso);
  }
</style>
