<script lang="ts">
  // No celular: tema, conta e "Sair" num botão só, para o topo caber em uma linha.
  import { conta } from '../lib/conta.svelte'
  import { tema } from '../lib/tema.svelte'
  import { nomeTema } from '../lib/temas'
  import Conta from './Conta.svelte'
  import Icone from './Icone.svelte'

  let menu: HTMLDivElement | undefined = $state()
  const naoLiberado = $derived(!!conta.usuario && !conta.carregando && !conta.permitido)
</script>

<button class="abrir" class:entrar={!conta.usuario && !conta.carregando} popovertarget="menu-conta" aria-label="Conta e tema" title="Conta e tema">
  {#if conta.carregando}
    <Icone nome="agente" />
  {:else if !conta.usuario}
    {conta.disponivel ? 'Entrar' : 'Tema'}
  {:else if conta.usuario.foto}
    <img src={conta.usuario.foto} alt="" referrerpolicy="no-referrer" />
  {:else}
    {(conta.usuario.nome || '?').slice(0, 1).toUpperCase()}
  {/if}
  {#if naoLiberado}<span class="alerta" aria-hidden="true">!</span>{/if}
</button>
<!-- Qualquer escolha fecha o menu; os botões de dentro é que recebem o teclado. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div id="menu-conta" class="menu" popover="auto" bind:this={menu} onclick={(e) => (e.target as Element).closest('button') && menu?.hidePopover()}>
  {#if conta.usuario}<p><strong>{conta.usuario.nome}</strong><small>{conta.usuario.email}</small></p>{/if}
  <Conta />
  <button class="tema" onclick={() => (tema.escolhendo = true)} aria-label="Tema do site: {nomeTema(tema.site)}">
    <Icone nome="paleta" /> Tema do site
  </button>
</div>

<style>
  .abrir {
    position: relative;
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    margin-left: auto;
    padding: 0;
    border: 2px solid var(--destaque);
    border-radius: 50%;
    font-weight: 700;
  }
  .abrir.entrar {
    width: auto;
    height: 40px;
    padding: 0 var(--space-3);
    border-radius: var(--raio-p);
  }
  .abrir img {
    width: 100%;
    height: 100%;
    border-radius: 50%;
  }
  .alerta {
    position: absolute;
    top: -4px;
    right: -4px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--aviso);
    color: var(--bg);
    font-size: 13px;
    line-height: 18px;
    text-align: center;
  }
  .menu {
    position: fixed;
    inset: 56px var(--space-2) auto auto;
    width: min(300px, calc(100vw - var(--space-4)));
    margin: 0;
    padding: var(--space-3);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    color: var(--texto);
    box-shadow: var(--sombra);
  }
  p small {
    display: block;
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .menu :global(.conta) {
    flex-direction: column;
    align-items: stretch;
  }
  .menu :global(.conta .usuario) {
    display: none;
  }
  .menu :global(button) {
    min-height: 44px;
  }
  .menu :global(.modos button) {
    flex: 1;
  }
  .tema {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    margin-top: var(--space-2);
  }
</style>
