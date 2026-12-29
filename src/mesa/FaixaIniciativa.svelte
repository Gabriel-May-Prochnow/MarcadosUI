<script lang="ts">
  // A ordem de iniciativa no alto do mapa: uma figura para cada um, com a de quem é a vez maior e
  // apontada. O mestre passa a vez por aqui.
  import { iniciais, type Token } from '../lib/mesa/cena'
  import { faltamRolar, surpreso, TURNOS_PARA_MORRER, type ModoEspera } from '../lib/mesa/iniciativa'
  import { nomeCondicao } from '../lib/condicoes'
  import { avisar } from '../lib/estado.svelte'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { sala, mestre, ver, abrirLista }: { sala: Sala; mestre: SalaMestre | null; ver: (t: Token) => void; abrirLista?: () => void } = $props()

  const ini = $derived(sala.cena.iniciativa!)
  const fila = $derived(ini.ordem.flatMap((o) => sala.cena.tokens.find((t) => t.id === o.id) ?? []))
  const daVez = $derived(fila.findIndex((t) => t.id === ini.vez))
  const turnoMorrendo = $derived(fila[daVez]?.condicoes.includes('morrendo') ? fila[daVez].turnosMorrendo : 0)
  let lista: HTMLOListElement

  // Só a lista rola: `scrollIntoView` mexeria também na página.
  $effect(() => {
    void ini.vez
    void fila.length
    const atual = lista.querySelector<HTMLElement>('[aria-current]')
    if (atual) lista.scrollTo({ left: atual.offsetLeft - (lista.clientWidth - atual.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })
  const fora = $derived(mestre ? sala.cena.tokens.filter((t) => !t.objeto && !ini.ordem.some((o) => o.id === t.id)).length : 0)

  /** Quem ainda não rolou, enquanto o combate não começa. */
  const faltam = $derived(mestre && !ini.vez && ini.pedida ? faltamRolar(sala.cena).map((t) => t.nome || 'token sem nome') : [])

  export function passar(sentido: 1 | -1, espera?: ModoEspera, quantas = 1) {
    const acabaram = (espera ? mestre?.esperar(ini.vez!, espera) : mestre?.passarVez(sentido, undefined, undefined, quantas)) ?? []
    if (acabaram.length) avisar({ tipo: 'info', titulo: 'Condição acabou', texto: acabaram.map((a) => `${a.nome}: ${nomeCondicao(a.chave)}`).join('; ') })
  }
</script>

<div class="faixa" role="group" aria-label="Ordem de iniciativa">
  <ol bind:this={lista}>
    {#each fila as t, i (t.id)}
      <li>
        <button
          class="figura"
          class:oculto={t.oculto}
          class:agiu={i < daVez || surpreso(ini, t.id)}
          class:caido={mestre ? !!t.pv && t.pv.atual <= 0 : sala.semPv(t)}
          aria-current={i === daVez || undefined}
          style:--cor={t.cor}
          onclick={() => ver(t)}
          title={surpreso(ini, t.id) ? `${t.nome} (surpreendido)` : t.nome}
          aria-label="Ver {t.nome || 'token sem nome'}{surpreso(ini, t.id) ? ', surpreendido' : ''}"
        >
          {#if t.imagem && sala.imagens[t.imagem]}<img src={sala.imagens[t.imagem]} alt="" />{:else}<span class="letras">{iniciais(t.nome)}</span>{/if}
          {#if surpreso(ini, t.id)}<span class="surpresa" aria-hidden="true">!</span>{/if}
          {#if t.pv}<span class="vida"><span style:width="{Math.max(0, Math.min(1, t.pv.atual / t.pv.max)) * 100}%"></span></span>{/if}
        </button>
      </li>
    {/each}
  </ol>
  <div class="placa">
    {#if mestre}
      <button class="botao-icone" onclick={() => passar(-1)} disabled={!ini.vez} aria-label="Voltar a vez" title="Voltar a vez"><Icone nome="voltar" /></button>
    {/if}
    <span class="texto" aria-live="polite">
      <small>Rodada {ini.rodada}{#if turnoMorrendo}{' · '}<span class="morrendo">morrendo, turno {turnoMorrendo} de {TURNOS_PARA_MORRER}</span>{/if}</small>
      <strong>{daVez >= 0 ? `Vez de ${fila[daVez].nome || 'token sem nome'}` : faltam.length ? `Falta rolar: ${faltam.join(', ')}` : 'Ninguém agiu ainda'}</strong>
    </span>
    {#if mestre}
      {#if fora}
        <button class="botao-icone" onclick={abrirLista} aria-label="{fora} fora da ordem" title="{fora} fora da ordem: tocar para adicionar">+{fora}</button>
      {/if}
      <button class="botao-primario" onclick={() => passar(1)}>{ini.vez ? 'Próximo' : 'Começar'}</button>
    {/if}
  </div>
</div>

<style>
  .faixa {
    position: absolute;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    left: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    /* Os painéis, com 280 px, abrem dos dois lados. */
    max-width: calc(100% - 2 * (280px + 2 * var(--space-3)));
    transform: translateX(-50%);
    /* O espaço entre as figuras é do mapa. */
    pointer-events: none;
  }
  /* Quanto os avisos da mesa descem. */
  :global(body) {
    --altura-faixa: 140px;
  }
  ol {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: var(--space-1);
    max-width: 100%;
    height: 84px;
    margin: 0;
    padding: 0 var(--space-1);
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
    pointer-events: auto;
  }
  .surpresa {
    position: absolute;
    top: 2px;
    right: 2px;
    width: 16px;
    border-radius: 50%;
    background: var(--aviso);
    color: var(--bg);
    font-size: 12px;
    font-weight: 700;
    line-height: 16px;
  }
  li {
    flex: none;
  }
  .figura {
    position: relative;
    display: block;
    width: 50px;
    height: 60px;
    padding: 0;
    overflow: hidden;
    border: 2px solid var(--cor);
    border-radius: var(--raio) var(--raio) var(--raio-g) var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    transition:
      width 0.2s ease-out,
      height 0.2s ease-out;
  }
  .figura[aria-current] {
    width: 66px;
    height: 80px;
    border: 3px solid var(--aviso);
  }
  .agiu {
    filter: brightness(0.6);
  }
  .oculto {
    opacity: 0.55;
    border-style: dashed;
  }
  .caido :is(img, .letras) {
    filter: grayscale(1) brightness(0.6);
  }
  img,
  .letras {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    object-fit: cover;
    font-weight: 700;
  }
  /* Como o token no mapa: a cor dele, igual nos cinco temas. */
  .letras {
    background: var(--cor);
    color: #14181c;
  }
  .vida {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    height: 5px;
    background: var(--bg-campo);
  }
  .vida span {
    display: block;
    height: 100%;
    background: var(--pv);
  }
  .placa {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: 100%;
    margin-top: var(--space-1);
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    pointer-events: auto;
  }
  .texto {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 0 var(--space-1);
    line-height: 1.25;
    text-align: center;
  }
  .texto strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--texto-suave);
  }
  .morrendo {
    color: var(--perigo);
    font-weight: 600;
  }
  .placa button {
    flex: none;
    min-width: 40px;
    min-height: 40px;
  }
  @media (max-width: 1000px) {
    .faixa {
      max-width: calc(100% - 2 * var(--space-3));
    }
  }
  @media (max-width: 700px) {
    :global(body) {
      --altura-faixa: 116px;
    }
    ol {
      height: 62px;
    }
    .figura {
      width: 38px;
      height: 46px;
    }
    .figura[aria-current] {
      width: 48px;
      height: 58px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .figura {
      transition: none;
    }
  }
</style>
