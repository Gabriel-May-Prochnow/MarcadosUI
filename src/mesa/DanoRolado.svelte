<script lang="ts">
  // O dano que acabou de ser rolado, para tirar dos PV de quem o mestre escolher no mapa.
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomeDoAlcance } from '../lib/mesa/alcance'
  import Icone from '../componentes/Icone.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  const dano = $derived(mestre.danoRolado!)
  // Quem rolou costuma continuar selecionado, e não é ele quem leva.
  const quais = (ids: string[]) => mestre.cena.tokens.filter((t) => ids.includes(t.id) && !dano.de.includes(t.id) && t.pv && mestre.podeMudarFicha(t))
  const alcance = $derived(mestre.alcanceDoDano)
  const alcancado = (t: { id: string }) => !alcance || alcance.alvos.some((a) => a.id === t.id)
  const escolhidos = $derived(quais(selecionados))
  // Sem ninguém escolhido, vale em quem o jogador estava mirando.
  const pretendidos = $derived(escolhidos.length ? escolhidos : mestre.cenaId === dano.cena ? quais(dano.alvos) : [])
  const alvos = $derived(pretendidos.filter(alcancado))
  const fora = $derived(pretendidos.filter((t) => !alcancado(t) && t.id !== alcance?.token.id))
  const metade = $derived(Math.floor(dano.valor / 2))

  function usar(soma: number) {
    mestre.somarPv(alvos.map((t) => t.id), soma)
    mestre.danoRolado = null
  }
</script>

<div class="dano" role="status">
  <span>{dano.titulo} <strong>{dano.valor}</strong></span>
  <button class="botao-icone" onclick={() => (mestre.danoRolado = null)} aria-label="Dispensar este dano" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
  {#if fora.length}<span class="quem fora">Fora do alcance ({nomeDoAlcance(alcance!.chave).toLowerCase()}): {fora.map((t) => t.nome || 'Token sem nome').join(', ')}.</span>{/if}
  {#if alvos.length}
    <span class="quem">{alvos.length === 1 ? alvos[0].nome || 'Token sem nome' : `${alvos.length} tokens`}</span>
    <div class="botoes">
      <button class="botao-primario" onclick={() => usar(-dano.valor)}>Tirar {dano.valor}</button>
      {#if metade}<button onclick={() => usar(-metade)}>Metade: {metade}</button>{/if}
      <button onclick={() => usar(dano.valor)}>Curar</button>
    </div>
  {:else}
    <span class="quem">{alcance ? (alcance.alvos.length ? 'Toque em quem leva o dano, entre os destacados.' : `Ninguém no alcance (${nomeDoAlcance(alcance.chave).toLowerCase()}).`) : 'Toque em quem leva o dano.'}</span>
  {/if}
</div>

<style>
  .dano {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
    max-width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--pv);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
  }
  strong {
    font-size: var(--texto-g);
  }
  .quem,
  .botoes {
    grid-column: 1 / -1;
  }
  .quem {
    color: var(--texto-suave);
  }
  .fora {
    color: var(--aviso);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
