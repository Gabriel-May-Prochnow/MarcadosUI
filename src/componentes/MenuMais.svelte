<script lang="ts">
  // Botão de três pontos que abre um menu com as ações menos usadas.
  // Usa popover: aparece por cima de tudo (mesmo dentro de um cartão com corte) e fecha com Esc ou tocando fora.
  import type { ComponentProps } from 'svelte'
  import Icone from './Icone.svelte'

  interface Opcao {
    nome: string
    icone: ComponentProps<typeof Icone>['nome']
    acao: () => void
    desligada?: boolean
    /** Explicação curta embaixo do nome. */
    detalhe?: string
  }
  let { rotulo, opcoes }: { rotulo: string; opcoes: Opcao[] } = $props()

  const id = $props.id()
  let botao: HTMLButtonElement | undefined = $state()
  let menu: HTMLDivElement | undefined = $state()
  let aberto = $state(false)

  const itens = () => [...(menu?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]

  /** Antes de aparecer: embaixo do botão, alinhado à direita dele; sem espaço, abre para cima. */
  function posicionar(e: ToggleEvent) {
    if (e.newState !== 'open' || !botao || !menu) return
    const b = botao.getBoundingClientRect()
    const alturaMaxima = opcoes.length * 64 + 16
    const vertical = b.bottom + alturaMaxima > innerHeight ? `bottom: ${innerHeight - b.top + 4}px` : `top: ${b.bottom + 4}px`
    menu.style.cssText = `right: ${document.documentElement.clientWidth - b.right}px; ${vertical}; max-width: min(320px, ${b.right - 8}px)`
  }

  function aoAlternar(e: ToggleEvent) {
    aberto = e.newState === 'open'
    if (aberto) itens()[0]?.focus({ preventScroll: true })
  }

  function teclas(e: KeyboardEvent) {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!passo) return
    e.preventDefault()
    const lista = itens()
    const atual = lista.indexOf(document.activeElement as HTMLButtonElement)
    lista[(atual + passo + lista.length) % lista.length]?.focus()
  }

  function fechar() {
    if (aberto) menu?.hidePopover()
  }
</script>

<svelte:window onscroll={fechar} onresize={fechar} />

<button
  bind:this={botao}
  class="botao-icone abrir"
  popovertarget={id}
  aria-haspopup="menu"
  aria-expanded={aberto}
  aria-label={rotulo}
  title={rotulo}
>
  <Icone nome="reticencias" />
</button>
<div {id} bind:this={menu} class="menu" popover="auto" role="menu" aria-label={rotulo} tabindex="-1" onbeforetoggle={posicionar} ontoggle={aoAlternar} onkeydown={teclas}>
  {#each opcoes as o (o.nome)}
    <button
      role="menuitem"
      disabled={o.desligada}
      onclick={() => {
        fechar()
        o.acao()
      }}
    >
      <Icone nome={o.icone} />
      <span>{o.nome}{#if o.detalhe}<small>{o.detalhe}</small>{/if}</span>
    </button>
  {/each}
</div>

<style>
  .menu {
    position: fixed;
    inset: auto;
    margin: 0;
    width: max-content;
    padding: var(--space-1);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    color: var(--texto);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.35);
  }
  .menu button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 44px;
    padding: var(--space-2) var(--space-3);
    border-color: transparent;
    background: none;
    color: var(--texto);
    text-align: left;
  }
  .menu button:is(:hover, :focus-visible):not(:disabled) {
    background: var(--bg-campo);
  }
  .menu :global(svg) {
    flex: none;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
</style>
