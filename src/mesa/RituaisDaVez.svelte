<script lang="ts">
  // Os rituais da ficha na barra "Sua vez": tocar no nome mostra as formas, e tocar na forma gasta o PE e rola.
  import { totalDePontos } from '../lib/pontosTemporarios'
  import { ordenarPorNome } from '../lib/agentes'
  import type { Agente, Ritual } from '../lib/esquema'
  import { contaDoRitual } from '../lib/conjurar'
  import { comecarConjuracao } from '../lib/conjuracao.svelte'
  import { formasDoRitual, NOMES_FORMAS, recursoDoGasto, type FormaRitual } from '../lib/gasto'
  import { lerAlcance, type ChaveAlcance } from '../lib/mesa/alcance'
  import { vidaDoRitual } from '../lib/vidaTemporaria'
  import { getContext } from 'svelte'
  import { Destinos, paraConjurar } from '../lib/destinoDoRitual.svelte'
  import { naoCabe, ritualQueFica } from '../lib/efeitosDeRitual'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import ParaQuem from '../ficha/ParaQuem.svelte'
  import PassoDoRitual from '../ficha/PassoDoRitual.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { agente, chega, desligado, usar }: { agente: Agente; /** O alvo está neste alcance? */ chega: (alcance: ChaveAlcance) => boolean; desligado: boolean; usar: (r: Ritual, forma: FormaRitual, para: ReturnType<typeof paraConjurar>) => void } = $props()
  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const destinos = new Destinos()

  const recurso = $derived(recursoDoGasto(agente))
  const tem = $derived(Math.max(0, agente.resources[recurso.chave].current) + totalDePontos(agente.scene))
  const rituais = $derived(ordenarPorNome(agente.rituals.list, (r) => r.name))
  /** Só as formas de um ritual à vista por vez. */
  let aberto = $state('')
  /** Só avisa: em ritual de área ou em si mesmo o alvo não conta. */
  function longe(r: Ritual) {
    const alcance = r.target.trim() && !r.area.trim() ? lerAlcance(r.range) : null
    return !!alcance && !chega(alcance)
  }
</script>

<ul class="rituais">
  {#each rituais as r (r.id)}
    <li>
      <button class="abrir" aria-expanded={aberto === r.id} onclick={() => (aberto = aberto === r.id ? '' : r.id)}>
        <span class="seta"><Icone nome="chevron" tamanho={14} /></span>
        <span class="nome"><strong>{r.name || 'Ritual'}</strong> <small class:longe={longe(r)}>{longe(r) ? 'Alvo fora do alcance' : [r.range, r.resistance].filter(Boolean).join(' · ')}</small></span>
      </button>
      {#if aberto === r.id && agente.optionalRules.complexCasting}
        <button class="comecar botao-primario" disabled={desligado} onclick={() => comecarConjuracao(r)}>Começar a conjurar, em três rodadas</button>
      {:else if aberto === r.id}
      <ParaQuem {agente} {r} destino={destinos.de(r.id)} />
      <div class="formas">
        {#each formasDoRitual(r) as f (f)}
          {@const conta = contaDoRitual(agente, r, f)}
          {@const custo = conta.pe}
          {@const dados = r.forms[f].trim() && `${r.forms[f].trim()}${conta.dano ? `+${conta.dano}` : ''}`}
          {@const vida = vidaDoRitual(r, f)?.valor}
          {@const falta = naoCabe(ritualQueFica(r, f), destinos.de(r.id))}
          <button disabled={desligado || !!falta} onclick={() => usar(r, f, paraConjurar(r, f, destinos.de(r.id), mesa))} aria-label="Usar {r.name || 'ritual'}, forma {NOMES_FORMAS[f]}: {custo} {recurso.sigla}{dados ? ` e rolar ${dados}` : vida ? `, +${vida} de Vida temporária` : ''}">
            <small>{NOMES_FORMAS[f]} <b class:falta={custo > tem}>{custo} {recurso.sigla}</b></small>
            <span>{#if dados}<Icone nome="d20" tamanho={14} /> {dados}{:else if vida}+{vida} de Vida temp.{:else}{falta || 'Usar'}{/if}</span>
          </button>
        {/each}
      </div>
      <PassoDoRitual {agente} {r} />
      {/if}
    </li>
  {:else}
    <li class="sem">A ficha ainda não tem rituais.</li>
  {/each}
</ul>

<style>
  /* Mais forte que as duas colunas do cartão. */
  ul.rituais.rituais {
    grid-template-columns: 1fr;
  }
  .abrir {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 44px;
    padding: 4px var(--space-2);
    text-align: left;
    overflow-wrap: anywhere;
  }
  .comecar {
    width: 100%;
    min-height: 44px;
    margin-top: 2px;
  }
  .seta {
    flex: none;
    display: inline-grid;
    transform: rotate(-90deg);
  }
  [aria-expanded='true'] .seta {
    transform: none;
  }
  .nome small {
    color: var(--texto-suave);
  }
  .nome .longe,
  .falta {
    color: var(--aviso);
  }
  .formas {
    display: flex;
    gap: var(--space-1);
    margin-top: 2px;
  }
  .formas button {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 48px;
    padding: 4px;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  .formas small {
    font-size: 12px;
  }
</style>
