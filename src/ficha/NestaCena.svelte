<script lang="ts">
  // O que vale só até o fim da cena: habilidades em uso, Vida e PE temporários.
  import { totalDePontos } from '../lib/pontosTemporarios'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { emUsoNaCena, nomeBonito } from '../lib/habilidadesAutomaticas'
  import { acabarCena, passarVeneno, tirarPontosTemporarios, tirarVidaTemporaria } from '../lib/rolagens'
  import { PERIGOS } from '../lib/perigos'
  import { efeitosEmUso } from '../lib/efeitosDeCena'
  import Icone from '../componentes/Icone.svelte'

  /** No computador, o painel de Status já mostra. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const emUso = $derived(emUsoNaCena(agente))
  const efeitos = $derived(efeitosEmUso(agente))
  const venenos = $derived(agente.scene.poisons.filter((v) => PERIGOS[v.key]))
  const PONTOS = [{ chave: 'tempPe', ate: 'até o fim da cena' }, { chave: 'lastingPe', ate: 'até gastar' }] as const
  /** Há algo que acaba com a cena. */
  const daCena = $derived(emUso.length > 0 || efeitos.length > 0 || agente.scene.tempPe > 0 || venenos.length > 0 || agente.scene.tempPv.length > 0)
</script>

{#if emUso.length || efeitos.length || totalDePontos(agente.scene) || agente.scene.tempPv.length || venenos.length}
  <div class="cena" class:soNoCelular role="group" aria-label="Nesta cena">
    <strong>{daCena ? 'Nesta cena' : 'Guardado'}</strong>
    {#each PONTOS as { chave, ate } (chave)}
      {@const n = agente.scene[chave]}
      {#if n}
        <span class="item">
          <span>+{n} {recursoDoGasto(agente).sigla} {n > 1 ? 'temporários' : 'temporário'} <small>{ate}</small></span>
          {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => tirarPontosTemporarios(chave)} aria-label="Tirar os {recursoDoGasto(agente).sigla} temporários, {ate}"><Icone nome="fechar" tamanho={14} /></button>{/if}
        </span>
      {/if}
    {/each}
    {#each agente.scene.tempPv as v (v.source)}
      <span class="item">
        <span>+{v.amount} de Vida temporária <small>{v.source}{v.physical ? ', só contra dano físico' : ''}</small></span>
        {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => tirarVidaTemporaria(v.source)} aria-label="Tirar a Vida temporária: {v.source}"><Icone nome="fechar" tamanho={14} /></button>{/if}
      </span>
    {/each}
    {#each venenos as v (v.attack)}
      {@const p = PERIGOS[v.key]}
      <span class="item">
        <span>{p.nome} <small>em {agente.attacks.find((a) => a.id === v.attack)?.name || 'uma arma'}, até acertar: Fortitude DT {p.dt}</small></span>
        {#if !ficha.somenteLeitura}<button class="botao-icone" onclick={() => passarVeneno(v.attack, '')} aria-label="Tirar {p.nome}"><Icone nome="fechar" tamanho={14} /></button>{/if}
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
    {#each efeitos as x (x.chave)}
      <span class="item">
        <span>{x.efeito.nome}{x.forca > 1 ? ` ×${x.forca}` : ''} <small>{x.efeito.resumo}</small></span>
        {#if !ficha.somenteLeitura}
          <button class="botao-icone" onclick={() => acabarCena(x.chave)} aria-label="Tirar {x.efeito.nome}"><Icone nome="fechar" tamanho={14} /></button>
        {/if}
      </span>
    {/each}
    {#if daCena && !ficha.somenteLeitura}<button class="fim" onclick={() => acabarCena()}>Fim da cena</button>{/if}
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
