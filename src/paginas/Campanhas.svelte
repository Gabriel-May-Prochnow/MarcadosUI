<script lang="ts">
  import { NOME_SITE } from '../lib/marca'
  import { untrack } from 'svelte'
  import { LIMITE_CAMPANHAS } from '../lib/acesso'
  import { apiCampanhas, conta, quemSou, recarregarCampanhas } from '../lib/conta.svelte'
  import { avisar, enderecoDa, irPara } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import Icone from '../componentes/Icone.svelte'
  import type { Campanha } from '../lib/campanhaMapeamento'
  import { tema } from '../lib/tema.svelte'
  import AvisoConta from '../campanha/AvisoConta.svelte'
  import CapaCampanha from '../campanha/CapaCampanha.svelte'

  let nome = $state('')
  let ocupado = $state(false)

  const comoMestre = $derived(conta.campanhas.filter((c) => c.gmUid === conta.usuario?.uid))
  const comoJogador = $derived(conta.campanhas.filter((c) => c.gmUid !== conta.usuario?.uid))
  const noLimite = $derived(comoMestre.length >= LIMITE_CAMPANHAS)

  // Ao abrir a página, relê a lista (alguém pode ter entrado ou saído das suas campanhas).
  $effect(() => {
    if (conta.usuario && conta.permitido) untrack(() => recarregarCampanhas())
  })

  async function criar(e: SubmitEvent) {
    e.preventDefault()
    if (!nome.trim()) return
    ocupado = true
    try {
      const { db, criarCampanha } = await apiCampanhas()
      const c = await criarCampanha(db, quemSou(), nome)
      nome = ''
      await recarregarCampanhas()
      irPara({ pagina: 'campanha', id: c.id })
    } catch (erro) {
      console.error(erro)
      avisar({ tipo: 'erro', titulo: 'Não foi possível criar a campanha', texto: mensagemAmigavel(erro) })
    } finally {
      ocupado = false
    }
  }
</script>

<svelte:head><title>Campanhas · {NOME_SITE}</title></svelte:head>

{#snippet cartao(c: Campanha, sub: string)}
  <a class="campanha" data-tema={c.theme || tema.site} href={enderecoDa({ pagina: 'campanha', id: c.id })}>
    <CapaCampanha campanha={c} />
    <span class="nome">{c.name}</span>
    <span class="sub">{sub}</span>
  </a>
{/snippet}

<div class="pagina">
  <h1>Campanhas</h1>

  {#if !conta.usuario || !conta.permitido}
    <AvisoConta acao="ver e criar campanhas" />
  {:else}
    <section class="painel">
      <h2 class="titulo-secao">Você é o mestre</h2>
      <div class="grade">
      {#each comoMestre as c (c.id)}
        {@render cartao(c, `${c.members.length} ${c.members.length === 1 ? 'jogador' : 'jogadores'}`)}
      {:else}
        <p class="fraco">Você ainda não mestra nenhuma campanha.</p>
      {/each}
      </div>

      <form class="criar" onsubmit={criar}>
        <input
          bind:value={nome}
          maxlength="80"
          placeholder="Nome da nova campanha"
          aria-label="Nome da nova campanha"
          disabled={noLimite || ocupado}
        />
        <button class="botao-primario" disabled={noLimite || ocupado || !nome.trim()}>
          <Icone nome="mais" tamanho={16} /> Criar campanha
        </button>
      </form>
      <p class="fraco pequeno">
        {#if noLimite}
          Você já mestra {LIMITE_CAMPANHAS} campanhas, que é o máximo. Apague uma para criar outra.
        {:else}
          Cada pessoa pode mestrar até {LIMITE_CAMPANHAS} campanhas ({comoMestre.length} de {LIMITE_CAMPANHAS}).
        {/if}
      </p>
    </section>

    <section class="painel">
      <h2 class="titulo-secao">Você joga</h2>
      <div class="grade">
      {#each comoJogador as c (c.id)}
        {@render cartao(c, `Mestre: ${c.gmName || 'sem nome'}`)}
      {:else}
        <p class="fraco">Você ainda não entrou em nenhuma campanha.</p>
      {/each}
      </div>
      <p class="fraco pequeno">Para entrar na campanha de alguém, abra o link de convite que o mestre mandar.</p>
    </section>
  {/if}
</div>

<style>
  .pagina {
    max-width: 720px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .grade {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: var(--space-3);
  }
  .campanha {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    color: var(--texto);
    text-decoration: none;
  }
  .campanha:hover {
    border-color: var(--destaque);
  }
  .campanha > :global(.capa) {
    border-bottom: 3px solid var(--destaque);
  }
  .nome {
    padding: var(--space-3) var(--space-3) 0;
    font-family: var(--fonte-titulo);
    font-size: calc(19px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .sub {
    padding: var(--space-1) var(--space-3) var(--space-3);
    color: var(--texto-suave);
  }
  .fraco {
    color: var(--texto-fraco);
  }
  .pequeno {
    font-size: var(--texto-p);
    margin: var(--space-2) 0 0;
  }
  .criar {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .criar input {
    flex: 1;
  }
  @media (max-width: 480px) {
    .criar {
      flex-wrap: wrap;
    }
    .criar :is(input, button) {
      flex: 1 1 100%;
      justify-content: center;
      min-height: 42px;
    }
  }
  .criar button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
  }
</style>
