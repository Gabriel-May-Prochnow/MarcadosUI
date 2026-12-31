<script lang="ts">
  // Bônus guardados no interlúdio e na folga. Tocar em "Usar" soma um deles à próxima rolagem em que vale.
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { atributosDoBonus, BONUS_GUARDADOS, bonusComMais, bonusNoDano, dadoDoBonus, limiteDoBonus } from '../lib/interludio'
  import { nomePericia } from '../lib/regras'
  import { acabarMissao, armarBonus, rolarBonus } from '../lib/rolagens'

  /** `status`: no painel de Status; nas outras partes da ficha, só aparece no celular. */
  let { status = false }: { status?: boolean } = $props()
  const agente = $derived(ficha.agente!)
  const guardados = $derived(BONUS_GUARDADOS.filter((b) => agente.restBonuses[b.chave] > 0))
  /** O que a folga e o manual deixaram, sem nada para usar. */
  const outros = $derived([
    ...(agente.restBonuses.leisure ? [`Lazer: ${agente.restBonuses.leisure > 0 ? '+' : '−'}${Math.abs(agente.restBonuses.leisure)} no máximo de ${recursoDoGasto(agente).sigla}`] : []),
    ...(agente.restBonuses.manual ? [`Manual de ${nomePericia(agente.restBonuses.manual)}, até o próximo interlúdio`] : []),
    ...(agente.restBonuses.rehearsal ? [`Ensaio: +${agente.restBonuses.rehearsal} na margem dos ataques, até o próximo interlúdio`] : []),
    ...(agente.restBonuses.trouble === 'relacionamento' ? ['Relacionamento com problema: sem relaxar até resolver no interlúdio'] : []),
    ...(agente.restBonuses.trouble === 'trabalho' ? ['Trabalho com problema: em cada interlúdio, role 1d4; no 1, gaste uma ação para resolver'] : []),
  ])
</script>

{#if guardados.length || (status && outros.length)}
  <div class="bonus" class:repetido={!status} role="group" aria-label="Bônus do interlúdio">
    {#each guardados as b (b.chave)}
      {@const armado = ficha.bonusArmado === b.chave}
      {@const limite = limiteDoBonus(agente, b.chave)}
      {@const onde = atributosDoBonus(agente, b.chave).join(', ') || 'Qualquer teste'}
      <div class="linha" class:armado>
        <span class="nome">
          <span><strong>{b.nome}</strong> +{dadoDoBonus(agente, b.chave, armado && ficha.bonusPago ? 1 : 0)} <b>{agente.restBonuses[b.chave]}{#if limite !== Infinity}<small>/{limite}</small>{/if}</b></span>
          <small>{armado ? (ficha.bonusNoDano ? 'Entra no próximo dano de ataque' : `Entra no próximo teste${onde === 'Qualquer teste' ? '' : ` de ${onde}`}`) : onde}</small>
        </span>
        <span class="botoes">
          {#if armado}
            <button aria-pressed="true" onclick={() => armarBonus(null)} aria-label="Não usar o bônus de {b.nome}">Cancelar</button>
          {:else}
            <button aria-pressed="false" onclick={() => armarBonus(b.chave)} aria-label="Usar o bônus de {b.nome}">Usar</button>
            {#if bonusComMais(agente, b.chave)}<button onclick={() => armarBonus(b.chave, false, true)} aria-label="Usar o bônus de {b.nome} com um dado a mais, 2 {recursoDoGasto(agente).sigla}">{dadoDoBonus(agente, b.chave, 1)} <b>2 {recursoDoGasto(agente).sigla}</b></button>{/if}
            {#if bonusNoDano(agente, b.chave)}<button onclick={() => armarBonus(b.chave, true)} aria-label="Usar o bônus de {b.nome} no dano">No dano</button>{/if}
            {#if b.chave === 'tactics'}<button onclick={() => rolarBonus(b.chave)} aria-label="Só rolar um dado de tática">Só rolar</button>{/if}
          {/if}
        </span>
      </div>
    {/each}
    {#if status}
      {#each outros as texto (texto)}<small class="outro">{texto}</small>{/each}
      {#if !ficha.somenteLeitura}<button class="fim" onclick={acabarMissao}>Fim da missão: apagar os bônus</button>{/if}
    {/if}
  </div>
{/if}

<style>
  .bonus {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .repetido {
    margin-bottom: var(--space-3);
  }
  .linha {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .armado {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 14%, var(--bg-campo));
  }
  .nome {
    display: flex;
    flex-direction: column;
  }
  .nome > small {
    color: var(--texto-suave);
  }
  .nome b {
    margin-left: var(--space-1);
  }
  .linha button {
    min-width: 84px;
    min-height: 44px;
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
    margin-left: auto;
  }
  .outro {
    padding: 0 var(--space-3);
    color: var(--texto-suave);
  }
  .fim {
    align-self: flex-start;
    background: none;
    border: none;
    padding: var(--space-2) 0;
    color: var(--texto-suave);
    font-size: var(--texto-p);
    text-decoration: underline;
  }
  /* No computador, o Status está ao lado: não precisa repetir. */
  @media (min-width: 761px) {
    .repetido {
      display: none;
    }
  }
</style>
