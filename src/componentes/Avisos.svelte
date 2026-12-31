<script lang="ts">
  import { avisos, fecharAviso } from '../lib/estado.svelte'
  import Icone from './Icone.svelte'
  import Simbolo from './Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
</script>

<div class="avisos" aria-live="polite">
  {#each avisos as aviso (aviso.id)}
    <div class="aviso {aviso.tipo}" class:critico={aviso.rolagem?.critical}>
      {#if aviso.tipo === 'rolagem'}<span class="fundo"><Simbolo elemento={tema.atual} tamanho={110} /></span>{/if}
      <div class="corpo">
        <strong>
          {#if aviso.tipo === 'rolagem'}<Icone nome="d20" tamanho={16} />{/if}
          {aviso.titulo}
        </strong>
        {#if aviso.rolagem?.kind === 'attack'}
          <div class="ataque">
            <span><small>Ataque</small>{aviso.rolagem.attack}</span>
            <span><small>Dano</small>{aviso.rolagem.damage}</span>
          </div>
          {#if aviso.rolagem.critical}<span class="selo">Crítico</span>{/if}
        {:else if aviso.rolagem}
          <div class="detalhe">
            <code>{aviso.rolagem.detail.split(' = ')[0]}</code>
            {#if aviso.rolagem.total || aviso.rolagem.dice.length}<span class="total">{aviso.rolagem.total}</span>{/if}
          </div>
        {/if}
        {#if aviso.texto}<p>{aviso.texto}</p>{/if}
        {#if aviso.acao}
          <button class="acao" onclick={() => (aviso.acao?.fazer(), fecharAviso(aviso.id))}><Icone nome="desfazer" tamanho={16} /> {aviso.acao.nome}</button>
        {/if}
        {#if aviso.outra}
          <button class="acao" onclick={() => (aviso.outra?.fazer(), fecharAviso(aviso.id))}>{aviso.outra.nome}</button>
        {/if}
        {#each aviso.depois ?? [] as d (d.nome)}
          <button class="acao" onclick={() => (fecharAviso(aviso.id), d.fazer())}>{d.nome}</button>
        {/each}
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
    width: min(340px, calc(100vw - var(--space-6)));
  }
  .fundo {
    position: absolute;
    right: 26px;
    top: 50%;
    display: grid;
    transform: translateY(-50%);
    color: var(--destaque);
    opacity: 0.22;
    pointer-events: none;
  }
  .critico .fundo {
    color: var(--sucesso);
    opacity: 0.35;
  }
  .aviso {
    position: relative;
    overflow: hidden;
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    background: var(--bg-elevado);
    border: 1px solid var(--borda-forte);
    border-left: 4px solid var(--acento-3);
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
    position: relative;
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
    font-family: var(--fonte-titulo);
    font-variant-numeric: lining-nums;
    font-size: calc(40px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    line-height: 1;
  }
  .critico .total,
  .critico .ataque span {
    color: var(--sucesso);
  }
  .ataque {
    display: flex;
    gap: var(--space-5);
    margin-top: var(--space-1);
    font-family: var(--fonte-titulo);
    font-variant-numeric: lining-nums;
    font-size: calc(34px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
  }
  .ataque span {
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }
  .ataque small {
    font-family: var(--fonte);
    font-size: var(--texto-p);
    font-weight: 400;
    color: var(--texto-fraco);
  }
  .selo {
    font-size: var(--texto-p);
    color: var(--sucesso);
  }
  .acao {
    display: inline-flex;
    vertical-align: top;
    align-items: center;
    gap: var(--space-1);
    min-height: 40px;
    margin-top: var(--space-2);
  }
  p {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
  }
  @media (max-width: 760px) {
    .avisos {
      bottom: calc(76px + env(safe-area-inset-bottom));
    }
  }
  /* Na mesa, os botões da vez ficam embaixo: os avisos vão para o alto, sem cobrir a ordem de iniciativa. */
  @media (max-width: 700px) {
    :global(body:has(.vez)) .avisos {
      top: calc(72px + var(--altura-faixa, 0px) + env(safe-area-inset-top));
      bottom: auto;
    }
    /* Só os dois últimos: mais que isso cobriria a barra da vez. */
    :global(body:has(.vez)) .avisos > :global(:nth-last-child(n + 3)) {
      display: none;
    }
  }
  @keyframes entrar {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
</style>
