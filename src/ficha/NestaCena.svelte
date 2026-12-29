<script lang="ts">
  // O que vale só até o fim da cena: habilidades em uso e PE temporários.
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { emUsoNaCena, nomeBonito } from '../lib/habilidadesAutomaticas'
  import { acabarCena } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'

  /** No computador, o painel de Status já mostra. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const emUso = $derived(emUsoNaCena(agente))
</script>

{#if emUso.length || agente.scene.tempPe}
  <div class="cena" class:soNoCelular role="group" aria-label="Nesta cena">
    <strong>Nesta cena</strong>
    {#if agente.scene.tempPe}<span class="item">+{agente.scene.tempPe} {recursoDoGasto(agente).sigla} {agente.scene.tempPe > 1 ? 'temporários' : 'temporário'}</span>{/if}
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
