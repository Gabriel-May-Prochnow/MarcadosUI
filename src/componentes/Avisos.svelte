<script lang="ts">
  import { avisos, fecharAviso } from '../lib/estado.svelte'
  import Icone from './Icone.svelte'
</script>

<div class="avisos" aria-live="polite">
  {#each avisos as aviso (aviso.id)}
    <div class="aviso {aviso.tipo}" class:critico={aviso.rolagem?.critical}>
      <div class="corpo">
        <strong>
          {#if aviso.tipo === 'rolagem'}<Icone nome="d20" tamanho={16} />{/if}
          {aviso.titulo}
        </strong>
        {#if aviso.rolagem?.kind === 'attack'}
          <div class="ataque">
            <span><small>ATAQUE</small>{aviso.rolagem.attack}</span>
            <span><small>DANO</small>{aviso.rolagem.damage}</span>
          </div>
          {#if aviso.rolagem.critical}<span class="selo">Crítico</span>{/if}
        {:else if aviso.rolagem}
          <div class="detalhe">
            <code>{aviso.rolagem.detail.split(' = ')[0]}</code>
            <span class="total">{aviso.rolagem.total}</span>
          </div>
        {/if}
        {#if aviso.texto}<p>{aviso.texto}</p>{/if}
      </div>
      <button class="botao-icone" onclick={() => fecharAviso(aviso.id)} aria-label="Fechar aviso">
        <Icone nome="fechar" tamanho={14} />
      </button>
    </div>
  {/each}
</div>

<style>
  .avisos {
    position: fixed;
    right: var(--space-4);
    bottom: var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    z-index: 50;
    width: min(320px, calc(100vw - var(--space-6)));
  }
  .aviso {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    background: var(--bg-elevado);
    border: 1px solid var(--borda-forte);
    border-left: 3px solid var(--destaque);
    border-radius: var(--raio);
    padding: var(--space-3);
    box-shadow: var(--sombra);
    animation: entrar 0.18s ease-out;
  }
  .aviso.erro {
    border-left-color: var(--perigo);
  }
  .aviso.critico {
    border-left-color: var(--sucesso);
  }
  .corpo {
    flex: 1;
    min-width: 0;
  }
  strong {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .detalhe {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    margin-top: var(--space-1);
  }
  code {
    font-family: var(--fonte-mono);
    font-size: var(--texto-p);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .total {
    font-size: 26px;
    font-weight: 700;
  }
  .critico .total,
  .critico .ataque span {
    color: var(--sucesso);
  }
  .ataque {
    display: flex;
    gap: var(--space-5);
    margin-top: var(--space-1);
    font-size: 26px;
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
  .selo {
    font-size: var(--texto-p);
    color: var(--sucesso);
  }
  p {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
  }
  @media (max-width: 760px) {
    .avisos {
      bottom: 84px;
    }
  }
  @keyframes entrar {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
