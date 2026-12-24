<script lang="ts">
  import { NOME_SITE } from './lib/marca'
  import { navegacao } from './lib/estado.svelte'
  import ListaAgentes from './paginas/ListaAgentes.svelte'
  import Ficha from './paginas/Ficha.svelte'
  import Avisos from './componentes/Avisos.svelte'
  import Dialogos from './componentes/Dialogos.svelte'
  import LogRolagens from './componentes/LogRolagens.svelte'
  import Conta from './componentes/Conta.svelte'
  import Campanhas from './paginas/Campanhas.svelte'
  import Campanha from './paginas/Campanha.svelte'
  import Convite from './paginas/Convite.svelte'
  import Mesa from './paginas/Mesa.svelte'
  import { conta } from './lib/conta.svelte'
</script>

<header class="topo">
  <a class="marca" href="#/">
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
      <polygon
        points="16,4 28,13 23.5,27 8.5,27 4,13"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linejoin="round"
      />
      <circle cx="16" cy="17" r="3.5" fill="currentColor" />
    </svg>
    <span>{NOME_SITE}</span>
  </a>
  <nav>
    <a href="#/" class:ativo={navegacao.rota.pagina === 'lista' || navegacao.rota.pagina === 'ficha'}>Agentes</a>
    {#if conta.disponivel}
      <a
        href="#/campanhas"
        class:ativo={navegacao.rota.pagina === 'campanhas' || navegacao.rota.pagina === 'campanha' || navegacao.rota.pagina === 'convite'}
        >Campanhas</a
      >
    {/if}
  </nav>
  <Conta />
</header>

<main>
  {#if conta.carregando}
    <p class="vazio">Conectando…</p>
  {:else}
    <!-- Recria as páginas quando muda a conta ou o modo (local ↔ nuvem). -->
    {#key conta.versao}
      {#if navegacao.rota.pagina === 'ficha'}
        {#key navegacao.rota.id}
          <Ficha id={navegacao.rota.id} />
        {/key}
      {:else if navegacao.rota.pagina === 'campanhas'}
        <Campanhas />
      {:else if navegacao.rota.pagina === 'campanha'}
        {#key navegacao.rota.id}
          <Campanha id={navegacao.rota.id} />
        {/key}
      {:else if navegacao.rota.pagina === 'convite'}
        {#key navegacao.rota.id + navegacao.rota.codigo}
          <Convite id={navegacao.rota.id} codigo={navegacao.rota.codigo} />
        {/key}
      {:else if navegacao.rota.pagina === 'mesa'}
        {#key navegacao.rota.id}
          <Mesa id={navegacao.rota.id} />
        {/key}
      {:else}
        <ListaAgentes />
      {/if}
    {/key}
  {/if}
</main>

<LogRolagens />
<Avisos />
<Dialogos />

<style>
  .topo {
    display: flex;
    align-items: center;
    gap: var(--space-5);
    padding: var(--space-3) var(--space-5);
    border-bottom: 1px solid var(--borda);
    background: var(--bg-elevado);
  }
  .marca {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--destaque);
    text-decoration: none;
    font-weight: 700;
    font-size: var(--texto-g);
  }
  .marca span {
    color: var(--texto);
  }
  nav {
    display: flex;
    gap: var(--space-1);
  }
  nav a {
    color: var(--texto-suave);
    text-decoration: none;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--raio-p);
  }
  nav a.ativo,
  nav a:hover {
    color: var(--texto);
    background: var(--bg-hover);
  }
  main {
    padding: var(--space-4);
    max-width: 1600px;
    margin: 0 auto;
  }
  @media (max-width: 600px) {
    .topo {
      padding: var(--space-3);
      flex-wrap: wrap;
      gap: var(--space-2) var(--space-3);
    }
    .marca {
      font-size: var(--texto-m);
    }
    main {
      padding: var(--space-2);
    }
  }
</style>
