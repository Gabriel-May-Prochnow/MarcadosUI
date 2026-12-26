<script lang="ts">
  import { NOME_SITE } from './lib/marca'
  import { navegacao } from './lib/estado.svelte'
  import ListaAgentes from './paginas/ListaAgentes.svelte'
  import Ficha from './paginas/Ficha.svelte'
  import Criar from './paginas/Criar.svelte'
  import PassarNivel from './paginas/PassarNivel.svelte'
  import Avisos from './componentes/Avisos.svelte'
  import Dialogos from './componentes/Dialogos.svelte'
  import LogRolagens from './componentes/LogRolagens.svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import JanelaDados from './componentes/JanelaDados.svelte'
  import Conta from './componentes/Conta.svelte'
  import MenuConta from './componentes/MenuConta.svelte'
  import Campanhas from './paginas/Campanhas.svelte'
  import Campanha from './paginas/Campanha.svelte'
  import Convite from './paginas/Convite.svelte'
  import Mesa from './paginas/Mesa.svelte'
  import Icone from './componentes/Icone.svelte'
  import SeletorTema from './componentes/SeletorTema.svelte'
  import Simbolo from './componentes/Simbolo.svelte'
  import { conta } from './lib/conta.svelte'
  import { dados3d } from './lib/dados3d.svelte'
  import { tema } from './lib/tema.svelte'
  import { nomeTema } from './lib/temas'

  const estreito = new MediaQuery('max-width: 600px')

  // Antes de pintar a tela, para a ficha com tema próprio não piscar nas cores do site.
  $effect.pre(() => {
    document.documentElement.dataset.tema = tema.atual
    const fundo = getComputedStyle(document.documentElement).getPropertyValue('--bg-elevado').trim()
    if (fundo) document.querySelector('meta[name=theme-color]')?.setAttribute('content', fundo)
  })

  dados3d.adiantar()
</script>

<header class="topo">
  <a class="marca" href="#/">
    <Simbolo elemento={tema.atual} tamanho={34} />
    <span>{NOME_SITE}</span>
  </a>
  <nav>
    <a href="#/" class:ativo={['lista', 'ficha', 'criar', 'nivel'].includes(navegacao.rota.pagina)}><Icone nome="agente" /> Agentes</a>
    {#if conta.disponivel}
      <a
        href="#/campanhas"
        class:ativo={navegacao.rota.pagina === 'campanhas' || navegacao.rota.pagina === 'campanha' || navegacao.rota.pagina === 'convite'}
        ><Icone nome="pessoas" /> Campanhas</a
      >
    {/if}
  </nav>
  {#if estreito.current}
    <MenuConta />
  {:else}
    <button class="tema" onclick={() => (tema.escolhendo = true)} title="Mudar o tema do site" aria-label="Tema do site: {nomeTema(tema.site)}">
      <Icone nome="paleta" /> <span>Tema</span>
    </button>
    <Conta />
  {/if}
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
      {:else if navegacao.rota.pagina === 'criar'}
        <Criar passo={navegacao.rota.passo} />
      {:else if navegacao.rota.pagina === 'nivel'}
        {#key navegacao.rota.id}
          <PassarNivel id={navegacao.rota.id} passo={navegacao.rota.passo} />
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
<JanelaDados />
<SeletorTema
  aberto={tema.escolhendo}
  onfechar={() => (tema.escolhendo = false)}
  titulo="Tema do site"
  explicacao="Vale para o site inteiro neste aparelho. Cada ficha e cada campanha também pode ter o tema dela, escolhido dentro dela."
  escolhido={tema.site}
  escolher={(t) => t && tema.mudarSite(t)}
/>

<style>
  .topo {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: 0 var(--space-5);
    min-height: 60px;
    border-bottom: 2px solid var(--destaque);
    background: var(--bg-elevado);
  }
  .marca {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--destaque-forte);
    text-decoration: none;
    font-family: var(--fonte-titulo);
    font-weight: var(--peso-titulo);
    font-size: calc(20px * var(--escala-titulo));
    line-height: 1.1;
  }
  .marca span {
    color: var(--texto);
  }
  nav {
    display: flex;
    align-self: stretch;
    margin-left: var(--space-3);
  }
  nav a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--texto-suave);
    text-decoration: none;
    font-weight: 600;
    padding: 0 var(--space-3);
    border-bottom: 3px solid transparent;
  }
  nav a:hover {
    color: var(--texto);
    background: var(--bg-hover);
  }
  nav a.ativo {
    color: var(--texto);
    border-bottom-color: var(--acento-2);
  }
  nav a.ativo :global(svg) {
    color: var(--acento-2);
  }
  .tema {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
    min-height: 34px;
  }
  .tema + :global(.conta) {
    margin-left: 0;
  }
  main {
    padding: var(--space-4);
    max-width: 1600px;
    margin: 0 auto;
  }
  @media (max-width: 860px) {
    .marca span {
      display: none;
    }
    nav {
      margin-left: 0;
    }
  }
  @media (max-width: 600px) {
    .topo {
      padding: 0 var(--space-2);
      gap: 0 var(--space-2);
      min-height: 52px;
    }
    nav a {
      padding: 0 var(--space-2);
      min-height: 50px;
    }
    main {
      padding: var(--space-2);
    }
  }
</style>
