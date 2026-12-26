<script lang="ts" module>
  export interface PassoDaTela {
    chave: string
    nome: string
    href: string
    /** 'pronto' = nada falta; 'falta' = marca com "!"; sem marca = ainda não chegou nele. */
    marca?: 'pronto' | 'falta'
  }
</script>

<script lang="ts">
  // A tela dos passo a passo (criar ficha e passar de nível): passos no alto, pergunta, conteúdo
  // e a barra de baixo com os números e os botões de voltar e seguir.
  import { tick, type Snippet } from 'svelte'
  import type { Calculado } from '../lib/calculos'
  import Icone from '../componentes/Icone.svelte'

  interface Props {
    /** Nome da lista de passos, para leitores de tela. */
    nome: string
    passos: PassoDaTela[]
    atual: string
    pergunta: string
    /** Para onde vai "Sair", no primeiro passo. */
    sair: string
    calc?: Calculado | null
    /** Com Determinação, a barra mostra PD em vez de PE e SAN. */
    comPD?: boolean
    recomecar?: (() => void) | null
    /** Botão do último passo. */
    finalizar: { texto: string; ocupado: boolean; fazer: () => void }
    children: Snippet
  }
  let { nome, passos, atual, pergunta, sair, calc = null, comPD = false, recomecar = null, finalizar, children }: Props = $props()

  const indice = $derived(passos.findIndex((p) => p.chave === atual))
  const anterior = $derived(passos[indice - 1])
  const proximo = $derived(passos[indice + 1])

  let titulo: HTMLHeadingElement | undefined = $state()
  let trilho: HTMLOListElement | undefined = $state()

  let primeiro = true
  $effect(() => {
    void atual
    tick().then(() => {
      const aberto = trilho?.querySelector<HTMLElement>('[aria-current]')
      if (trilho && aberto) trilho.scrollLeft = aberto.offsetLeft - trilho.clientWidth / 2 + aberto.clientWidth / 2
      if (!primeiro) {
        scrollTo(0, 0)
        titulo?.focus({ preventScroll: true })
      }
      primeiro = false
    })
  })
</script>

<div class="criar">
  <nav aria-label={nome}>
    <ol bind:this={trilho}>
      {#each passos as p, i (p.chave)}
        <li>
          <a href={p.href} class={i === indice ? '' : p.marca} aria-current={i === indice ? 'step' : undefined}>
            <span class="marca">{#if i !== indice && p.marca === 'pronto'}<Icone nome="check" tamanho={14} />{:else if i !== indice && p.marca === 'falta'}!{:else}{i + 1}{/if}</span>
            {p.nome}{#if i !== indice && p.marca === 'falta'}<span class="sr-only"> (falta algo)</span>{/if}
          </a>
        </li>
      {/each}
    </ol>
  </nav>

  <header>
    <h1 bind:this={titulo} tabindex="-1">{pergunta}</h1>
    {#if recomecar}<button type="button" class="recomecar" onclick={recomecar}><Icone nome="reset" tamanho={14} /> Recomeçar</button>{/if}
  </header>

  {@render children()}

  <footer>
    <a class="botao" href={anterior?.href ?? sair}>
      <Icone nome="voltar" tamanho={16} /> {anterior ? 'Voltar' : 'Sair'}
    </a>
    {#if calc}
      <p class="resumo" aria-label="Números da ficha até agora">
        <span><b>{calc.pv.max}</b> PV</span>
        {#if comPD}
          <span><b>{calc.pd.max}</b> PD</span>
        {:else}
          <span><b>{calc.pe.max}</b> PE</span>
          <span><b>{calc.san.max}</b> SAN</span>
        {/if}
        <span><b>{calc.defesa}</b> DEF</span>
      </p>
    {/if}
    {#if proximo}
      <a class="botao botao-primario" href={proximo.href}>{proximo.nome} <span class="seta"><Icone nome="voltar" tamanho={16} /></span></a>
    {:else}
      <button type="button" class="botao botao-primario" onclick={finalizar.fazer} disabled={finalizar.ocupado}>{finalizar.texto}</button>
    {/if}
  </footer>
</div>

<style>
  .criar {
    max-width: 1060px;
    margin: 0 auto;
    padding-bottom: 84px;
  }
  ol {
    display: flex;
    list-style: none;
    margin: 0 0 var(--space-4);
    padding: 0;
    overflow-x: auto;
    scrollbar-width: none;
    position: relative;
    border-bottom: 1px solid var(--borda);
  }
  li {
    flex: 1 0 auto;
  }
  nav a {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 44px;
    padding: 0 var(--space-2);
    color: var(--texto-fraco);
    text-decoration: none;
    white-space: nowrap;
    border-bottom: 3px solid transparent;
  }
  nav a:hover {
    background: var(--bg-hover);
  }
  .marca {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 1px solid currentColor;
    border-radius: 50%;
    font-size: 12px;
    font-weight: 700;
  }
  nav a.pronto {
    color: var(--texto-suave);
  }
  nav a.pronto .marca {
    color: var(--sucesso);
  }
  nav a.falta {
    color: var(--aviso);
  }
  nav a[aria-current] {
    color: var(--texto);
    font-weight: 650;
    border-bottom-color: var(--destaque);
  }
  nav a[aria-current] .marca {
    background: var(--destaque);
    border-color: var(--destaque);
    color: var(--sobre-destaque);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  h1:focus {
    outline: none;
  }
  .recomecar {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
    color: var(--texto-suave);
  }
  footer {
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) max(var(--space-4), calc((100vw - 1060px) / 2));
    padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
    border-top: 1px solid var(--borda-forte);
    background: var(--bg-elevado);
  }
  .botao {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 44px;
    min-width: 110px;
    padding: 0 var(--space-4);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
    color: var(--texto);
    text-decoration: none;
    white-space: nowrap;
  }
  .botao.botao-primario {
    border-color: var(--destaque);
    color: var(--sobre-destaque);
  }
  .seta {
    display: inline-grid;
    transform: rotate(180deg);
  }
  .resumo {
    display: flex;
    gap: var(--space-4);
    margin: 0;
    color: var(--texto-suave);
  }
  .resumo b {
    font-size: 18px;
    color: var(--texto);
  }
  @media (max-width: 600px) {
    footer {
      padding-inline: var(--space-2);
      gap: var(--space-2);
    }
    .botao {
      min-width: 0;
      padding: 0 var(--space-3);
    }
    .resumo {
      gap: var(--space-2);
      font-size: 11px;
      text-align: center;
    }
    .resumo b {
      display: block;
      font-size: 15px;
      line-height: 1.1;
    }
  }
</style>
