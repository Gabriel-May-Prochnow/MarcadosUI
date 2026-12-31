<script lang="ts">
  // Lista de rolagens (mais antiga em cima), usada na gaveta de resultados e na página da campanha.
  import type { Rolagem } from '../lib/armazenamento'
  import { dados3d } from '../lib/dados3d.svelte'
  import Icone from './Icone.svelte'

  let {
    rolagens: todas,
    carregando = false,
    vazio = 'Nenhuma rolagem ainda.',
  }: { rolagens: Rolagem[]; carregando?: boolean; vazio?: string } = $props()

  // Com os dados 3D ainda rolando, o resultado não aparece antes deles.
  const rolagens = $derived(todas.filter((r) => !dados3d.rolando.includes(r.createdAt)))

  let lista: HTMLElement | undefined = $state()

  // Rola para o fim quando chega uma rolagem nova.
  $effect(() => {
    if (rolagens.length && lista) queueMicrotask(() => lista?.scrollTo({ top: lista.scrollHeight }))
  })

  const formatoData = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
</script>

<ol bind:this={lista}>
  {#each rolagens as r (r.id)}
    <li class:critico={r.critical} class:secreta={r.secret}>
      <div class="meta">
        <span>
          {r.characterName}{#if r.playerName && r.playerName !== r.characterName}<small> · {r.playerName}</small>{/if}
        </span>
        <time>{formatoData.format(new Date(r.createdAt))}</time>
      </div>
      <div class="cartao">
        <strong>
          <Icone nome="d20" tamanho={14} />
          {r.label}
          {#if r.secret}<span class="selo" title="Só o mestre vê esta rolagem"><Icone nome="olho-fechado" tamanho={12} /> Secreta</span>{/if}
        </strong>
        {#if r.kind === 'attack'}
          <div class="ataque">
            <span><small>Ataque</small>{r.attack}</span>
            <span><small>Dano</small>{r.damage}</span>
          </div>
        {:else}
          <div class="linha">
            <code>{r.detail.split(' = ')[0]}</code>
            {#if r.total || r.dice.length}<span class="total">{r.total}</span>{/if}
          </div>
        {/if}
      </div>
    </li>
  {:else}
    <li class="vazio">{carregando ? 'Carregando rolagens…' : vazio}</li>
  {/each}
</ol>

<style>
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
    gap: var(--space-2);
    font-size: var(--texto-p);
    color: var(--texto-fraco);
    margin-bottom: var(--space-1);
  }
  .meta span {
    color: var(--texto-suave);
    font-weight: 600;
  }
  .meta small {
    font-weight: 400;
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .cartao {
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    border-left: 3px solid var(--acento-3);
    border-radius: var(--raio);
    padding: var(--space-2) var(--space-3);
  }
  .critico .cartao {
    border-left-color: var(--sucesso);
  }
  .secreta .cartao {
    border-style: dashed;
    border-left-style: solid;
    border-left-color: var(--texto-fraco);
  }
  strong {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .selo {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: var(--texto-p);
    font-weight: 400;
    color: var(--texto-fraco);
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
    font-family: var(--fonte-titulo);
    font-variant-numeric: lining-nums;
    font-size: calc(26px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    line-height: 1.1;
  }
  .ataque {
    display: flex;
    gap: var(--space-5);
    font-family: var(--fonte-titulo);
    font-variant-numeric: lining-nums;
    font-size: calc(26px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    line-height: 1.1;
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
  .critico .total,
  .critico .ataque span {
    color: var(--sucesso);
  }
</style>
