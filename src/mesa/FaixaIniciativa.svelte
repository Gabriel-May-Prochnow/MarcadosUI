<script lang="ts">
  // A ordem de iniciativa embaixo do mapa, com quem é a vez em destaque. O mestre passa a vez por aqui.
  import { iniciais, type Token } from '../lib/mesa/cena'
  import { nomeCondicao } from '../lib/condicoes'
  import { avisar } from '../lib/estado.svelte'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { sala, mestre, ver, abrirLista }: { sala: Sala; mestre: SalaMestre | null; ver: (t: Token) => void; abrirLista?: () => void } = $props()

  const ini = $derived(sala.cena.iniciativa!)
  const fila = $derived(ini.ordem.flatMap((o) => sala.cena.tokens.find((t) => t.id === o.id) ?? []))
  let lista: HTMLOListElement

  $effect(() => {
    void ini.vez
    lista.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  })
  const fora = $derived(mestre ? sala.cena.tokens.filter((t) => !t.objeto && !ini.ordem.some((o) => o.id === t.id)).length : 0)

  function passar(sentido: 1 | -1) {
    const acabaram = mestre?.passarVez(sentido) ?? []
    if (acabaram.length) avisar({ tipo: 'info', titulo: 'Condição acabou', texto: acabaram.map((a) => `${a.nome}: ${nomeCondicao(a.chave)}`).join('; ') })
  }
</script>

<div class="faixa" role="group" aria-label="Ordem de iniciativa">
  {#if mestre}
    <button class="botao-icone" onclick={() => passar(-1)} disabled={!ini.vez} aria-label="Voltar a vez" title="Voltar a vez"><Icone nome="voltar" /></button>
  {/if}
  <span class="rodada">Rodada {ini.rodada}</span>
  <ol bind:this={lista}>
    {#each fila as t (t.id)}
      <li>
        <button
          class:oculto={t.oculto}
          class:caido={mestre ? !!t.pv && t.pv.atual <= 0 : sala.semPv(t)}
          aria-current={ini.vez === t.id || undefined}
          style:--cor={t.cor}
          onclick={() => ver(t)}
          title={t.nome}
          aria-label="Ver {t.nome || 'token sem nome'}"
        >
          {#if t.imagem && sala.imagens[t.imagem]}<img src={sala.imagens[t.imagem]} alt="" />{:else}<span class="letras">{iniciais(t.nome)}</span>{/if}
          {#if ini.vez === t.id}<span class="nome">{t.nome}</span>{/if}
        </button>
      </li>
    {/each}
  </ol>
  {#if fora}
    <button class="botao-icone" onclick={abrirLista} aria-label="{fora} fora da ordem" title="{fora} fora da ordem: tocar para pôr">+{fora}</button>
  {/if}
  {#if mestre}
    <button class="botao-primario" onclick={() => passar(1)}>{ini.vez ? 'Próximo' : 'Começar'}</button>
  {/if}
</div>

<style>
  .faixa {
    position: absolute;
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    left: 50%;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: calc(100% - 2 * var(--space-3));
    padding: var(--space-2);
    transform: translateX(-50%);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  /* Os avisos do site ficam no mesmo canto. */
  :global(body:has(.faixa) .avisos) {
    bottom: 92px;
  }
  .rodada {
    color: var(--texto-suave);
    white-space: nowrap;
  }
  ol {
    display: flex;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding: 2px;
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
  }
  li button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 2px;
    border: 2px solid var(--cor);
    border-radius: 999px;
    background: var(--bg-campo);
    white-space: nowrap;
  }
  li button[aria-current] {
    border-color: var(--aviso);
  }
  .oculto {
    opacity: 0.5;
  }
  .caido :is(img, .letras) {
    filter: grayscale(1) brightness(0.6);
  }
  img,
  .letras {
    display: grid;
    place-items: center;
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    object-fit: cover;
    font-weight: 700;
  }
  .nome {
    max-width: 140px;
    padding-right: var(--space-2);
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 600;
  }
  .faixa > button {
    flex: none;
    min-width: 40px;
    min-height: 40px;
  }
  @media (max-width: 700px) {
    .rodada {
      display: none;
    }
  }
</style>
