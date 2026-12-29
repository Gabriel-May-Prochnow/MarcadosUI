<script lang="ts">
  // O que dá para fazer com o elemento escolhido no quadro: cor, letra, cópia, camadas, trancar, apagar.
  import { CORES_CARTAO, LETRAS, type Cartao, type CorCartao, type EstiloCartao, type MudancaQuadro } from '../../lib/mesa/casos'
  import Icone from '../../componentes/Icone.svelte'

  let {
    k,
    ultimo,
    mudar,
    duplicar,
    apagar,
    ligar,
    detalhes,
  }: { k: Cartao; /** Lugar do que está na frente de todos. */ ultimo: number; mudar: (...m: MudancaQuadro[]) => void; duplicar: () => void; apagar: () => void; ligar: () => void; detalhes: () => void } = $props()

  const NOMES: Record<CorCartao, string> = { '': 'Original', branco: 'Branco', amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', rosa: 'Rosa', vermelho: 'Vermelho', preto: 'Preto' }
  let cores = $state(false)
  const estilo = (estilo: EstiloCartao) => mudar({ como: 'estilo', id: k.id, estilo })
  const letra = (fator: number) => estilo({ letra: Math.max(LETRAS.min, Math.min(LETRAS.max, Math.round(k.letra * fator))) })
</script>

<div class="barra-elemento" role="toolbar" aria-label="Elemento escolhido">
  {#if cores && !k.preso}
    <div class="linha cores" role="group" aria-label="Cor">
      {#each CORES_CARTAO as c (c)}<button class="cor {c || 'sem'}" aria-pressed={k.cor === c} aria-label={NOMES[c]} title={NOMES[c]} onclick={() => estilo({ cor: c })}></button>{/each}
    </div>
  {/if}
  <div class="linha">
    {#if !k.preso}
      {#if k.tipo !== 'documento'}
        <button class="botao-icone" onclick={() => (cores = !cores)} aria-expanded={cores} aria-label="Mudar a cor" title="Cor"><span class="cor amostra {k.cor || 'sem'}"></span></button>
        <button class="botao-icone" onclick={() => letra(1 / 1.2)} disabled={k.letra <= LETRAS.min} aria-label="Letra menor" title="Letra menor">A−</button>
        <button class="botao-icone" onclick={() => letra(1.2)} disabled={k.letra >= LETRAS.max} aria-label="Letra maior" title="Letra maior">A+</button>
      {/if}
      <button class="botao-icone" onclick={duplicar} aria-label="Duplicar" title="Duplicar (Ctrl+D)"><Icone nome="copiar" tamanho={18} /></button>
      <button class="botao-icone" onclick={() => mudar({ como: 'ordem', id: k.id, lugar: ultimo })} aria-label="Trazer para a frente" title="Trazer para a frente"><Icone nome="frente" tamanho={18} /></button>
      <button class="botao-icone" onclick={() => mudar({ como: 'ordem', id: k.id, lugar: 0 })} aria-label="Mandar para trás" title="Mandar para trás"><Icone nome="tras" tamanho={18} /></button>
      <button class="botao-icone" onclick={ligar} aria-label="Ligar a outro" title="Ligar a outro com um fio"><Icone nome="link" tamanho={18} /></button>
    {/if}
    <button class="botao-icone" aria-pressed={k.preso} onclick={() => estilo({ preso: !k.preso })} aria-label={k.preso ? 'Destrancar' : 'Trancar'} title={k.preso ? 'Destrancar' : 'Trancar: não sai do lugar'}><Icone nome="cadeado" tamanho={18} /></button>
    <button class="botao-icone" onclick={detalhes} aria-label="Detalhes" title="Detalhes"><Icone nome="lapis" tamanho={18} /></button>
    {#if !k.preso}<button class="botao-icone" onclick={apagar} aria-label="Apagar" title="Apagar (Delete)"><Icone nome="lixeira" tamanho={18} /></button>{/if}
  </div>
</div>

<style>
  .barra-elemento {
    position: absolute;
    z-index: 1;
    top: var(--space-3);
    left: calc(50% + 44px);
    display: flex;
    flex-direction: column-reverse;
    gap: var(--space-1);
    max-width: calc(100% - 100px);
    padding: var(--space-1);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    transform: translateX(-50%);
  }
  .linha {
    display: flex;
    justify-content: safe center;
    gap: 2px;
    overflow: auto hidden;
  }
  button {
    display: grid;
    flex: none;
    place-items: center;
    min-width: 40px;
    min-height: 40px;
  }
  [aria-pressed='true'] {
    color: var(--destaque-forte);
  }
  .cor {
    width: 32px;
    min-width: 32px;
    height: 32px;
    min-height: 32px;
    margin: 4px;
    padding: 0;
    border: 1px solid var(--borda);
    border-radius: 50%;
  }
  .cor[aria-pressed='true'] {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  .amostra {
    width: 20px;
    min-width: 0;
    height: 20px;
    min-height: 0;
    margin: 0;
  }
  /* As mesmas do quadro, em qualquer tema. */
  .sem {
    background: linear-gradient(135deg, #ece3cf 47%, #d3303a 47% 53%, #ece3cf 53%);
  }
  .branco {
    background: #f7f5f0;
  }
  .amarelo {
    background: #f5d565;
  }
  .verde {
    background: #a9cf9a;
  }
  .azul {
    background: #9cc3e6;
  }
  .rosa {
    background: #f0b3c4;
  }
  .vermelho {
    background: #a8242e;
  }
  .preto {
    background: #26221f;
  }
  @media (max-width: 700px) {
    .barra-elemento {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      flex-direction: column;
      max-width: none;
      padding-bottom: max(var(--space-1), env(safe-area-inset-bottom));
      border-width: 1px 0 0;
      border-radius: 0;
      transform: none;
    }
    button:not(.cor) {
      min-width: 34px;
      min-height: 46px;
      padding-inline: 0;
    }
    .linha:not(.cores) {
      justify-content: space-between;
    }
  }
</style>
