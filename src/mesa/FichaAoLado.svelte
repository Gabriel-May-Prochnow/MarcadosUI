<script lang="ts">
  // A ficha ao lado do mapa: o jogador usa a dele e o mestre, qualquer uma da campanha. O que se rola
  // aqui vai para o log da campanha e aparece na mesa.
  import { onDestroy, setContext } from 'svelte'
  import { armazenamentoNuvemDaConta, quemSou } from '../lib/conta.svelte'
  import { tema } from '../lib/tema.svelte'
  import { enderecoDa, ficha, usarDestinoLog } from '../lib/estado.svelte'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import type { PedidoAba } from '../ficha/secoes'
  import Ficha from '../paginas/Ficha.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { id, mestre, campanha, fechar, pedida, ...mesa }: MesaDaFicha & { id: string; pedida?: PedidoAba; mestre: SalaMestre | null; campanha: string; fechar: () => void } = $props()

  setContext<MesaDaFicha>(MESA_DA_FICHA, {
    get noMapa() {
      return mesa.noMapa
    },
    get vendo() {
      return mesa.vendo
    },
    verAlcance: (...a) => mesa.verAlcance(...a),
    aliados: (chave) => mesa.aliados(chave),
    ajudar: (...a) => mesa.ajudar(...a),
  })

  let secreta = $state(false)

  async function preparar() {
    const { servicos } = await import('../lib/firebase')
    const { registrarNoLog } = await import('../lib/campanhas')
    usarDestinoLog({
      nomeSemFicha: 'Mesa',
      semAviso: true,
      registrar: async (r) => {
        const escondida = !!mestre && secreta
        // O log só avisa das rolagens de outras janelas.
        mestre?.receberRolagem(r, escondida)
        await (mestre ? mestre.registrarRolagem(r, quemSou(), escondida) : registrarNoLog(servicos().db, campanha, r, quemSou(), false))
      },
    })
    const daConta = await armazenamentoNuvemDaConta()
    return mestre?.armazenamentoDaFicha(daConta) ?? daConta
  }
  const origem = preparar()
  onDestroy(() => usarDestinoLog(null))
</script>

<aside class="ao-lado" aria-label="Ficha" data-tema={tema.daFicha}>
  <header>
    <strong class="letra-tema">{ficha.agente?.info.name || 'Ficha'}</strong>
    {#if mestre}<label title="As rolagens desta ficha não aparecem para os jogadores"><input type="checkbox" bind:checked={secreta} /> Só eu vejo</label>{/if}
    <a class="botao-icone" href={enderecoDa({ pagina: 'ficha', id })} target="_blank" aria-label="Abrir em outra aba" title="Abrir em outra aba"><Icone nome="link" /></a>
    <button class="botao-icone" onclick={fechar} aria-label="Fechar a ficha" title="Fechar a ficha"><Icone nome="fechar" /></button>
  </header>
  <div class="conteudo">
    {#await origem}
      <p>Carregando ficha…</p>
    {:then armazenamento}
      {#key id}<Ficha {id} compacta {pedida} origem={armazenamento} />{/key}
    {:catch}
      <p>Não foi possível abrir a ficha. Confira a internet e tente de novo.</p>
    {/await}
  </div>
</aside>

<style>
  .ao-lado {
    position: absolute;
    z-index: 2;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    right: var(--space-3);
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    width: 430px;
    border: 1px solid var(--borda-forte);
    border-top: 3px solid var(--destaque);
    border-radius: var(--raio-p);
    background: var(--fundo-pagina), var(--bg);
    box-shadow: var(--sombra);
    overflow: hidden;
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--borda);
    background: var(--bg-elevado);
  }
  strong {
    font-size: calc(19px * var(--escala-titulo));
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--texto-p);
    white-space: nowrap;
  }
  header :is(a, button) {
    display: inline-grid;
    place-items: center;
    min-width: 36px;
    min-height: 36px;
  }
  .conteudo {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  /* O que fica à direita e embaixo sai de baixo da ficha. */
  @media (min-width: 701px) {
    :global(body:has(.ao-lado) .avisos),
    :global(body:has(.ao-lado) .a-direita) {
      right: calc(430px + 2 * var(--space-3));
    }
    :global(body:has(.ao-lado) .faixa) {
      left: calc((100% - 430px - var(--space-3)) / 2);
      max-width: calc(100% - 430px - 3 * var(--space-3));
    }
  }
  /* No celular, a ficha ocupa a tela toda, por cima dos botões. */
  @media (max-width: 700px) {
    .ao-lado {
      z-index: 3;
      inset: 0;
      width: auto;
      border: none;
      border-radius: 0;
      padding-top: env(safe-area-inset-top);
    }
    header :is(a, button) {
      min-width: 40px;
      min-height: 40px;
    }
  }
</style>
