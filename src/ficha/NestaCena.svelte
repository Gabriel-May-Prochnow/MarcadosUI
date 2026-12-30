<script lang="ts">
  // O que vale só até o fim da cena: habilidades em uso, Vida e PE temporários.
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { emUsoNaCena, nomeBonito } from '../lib/habilidadesAutomaticas'
  import { acabarCena, tirarVidaTemporaria } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'

  /** No computador, o painel de Status já mostra. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const emUso = $derived(emUsoNaCena(agente))
</script>

{#if emUso.length || agente.scene.tempPe || agente.scene.tempPv.length}
  <div class="cena" class:soNoCelular role="group" aria-label="Nesta cena">
    <strong>Nesta cena</strong>
    {#if agente.scene.tempPe}<span class="item">+{agente.scene.tempPe} {recursoDoGasto(agente).sigla} {agente.scene.tempPe > 1 ? 'temporários' : 'temporário'}</span>{/if}
    {#each agente.scene.tempPv as v (v.source)}
      <span class="item">
        <span>+{v.amount} de Vida temporária <small>{v.source}{v.physical ? ', só contra dano físico' : ''}</small></span>
        {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => tirarVidaTemporaria(v.source)} aria-label="Tirar a Vida temporária: {v.source}"><Icone nome="fechar" tamanho={14} /></button>{/if}
      </span>
    {/each}
    {#each emUso as x (x.nome)}
      <span class="item">
        <span>{nomeBonito(x.h)}{x.forca > 1 ? ` ×${x.forca}` : ''} <small>{x.a.resumo}</small></span>
        {#if !ficha.somenteLeitura}
          <button class="botao-icone" onclick={() => acabarCena(x.nome)} aria-label="Tirar {nomeBonito(x.h)}"><Icone nome="fechar" tamanho={14} /></button>
        {/if}
      </span>
    {/each}
    {#if !ficha.somenteLeitura}<button class="fim" onclick={() => acabarCena()}>Fim da cena</button>{/if}
  </div>
{/if}

<style>
  .cena {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: var(--space-3) 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .item button {
    flex: none;
    min-width: 44px;
    min-height: 44px;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  .fim {
    min-height: 44px;
  }
  @media (min-width: 761px) {
    .soNoCelular {
      display: none;
    }
  }
</style>
