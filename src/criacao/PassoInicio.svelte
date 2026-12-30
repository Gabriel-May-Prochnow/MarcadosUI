<script lang="ts">
  import { NEX_ATRIBUTO, NEX_PODER } from '../lib/catalogo/criacao'
  import { OPCOES_NEX } from '../lib/regras'
  import { NEX_AFINIDADE } from '../lib/temas'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  /** O que um agente deste NEX já escolheu, além do básico. */
  const ganhos = $derived(
    [
      e.nex >= 10 && 'a trilha',
      e.nex >= NEX_PODER[0] && 'poderes da classe',
      e.nex >= NEX_ATRIBUTO[0] && 'aumentos de atributo',
      e.nex >= 35 && 'perícias com grau maior',
      e.nex >= NEX_AFINIDADE && 'a afinidade',
    ].filter((x): x is string => !!x),
  )
  const juntar = new Intl.ListFormat('pt-BR')
</script>

<section class="painel">
  <div class="campos">
    <label>
      <span class="rotulo">Nome do agente</span>
      <input type="text" bind:value={rascunho.e.nome} autocomplete="off" maxlength="80" />
    </label>
    <label>
      <span class="rotulo">Jogador</span>
      <input type="text" bind:value={rascunho.e.jogador} autocomplete="off" maxlength="80" />
    </label>
    <label>
      <span class="rotulo">NEX inicial</span>
      <select disabled={e.classe === 'Sobrevivente'} value={e.nex} onchange={(ev) => escolher({ nex: Number(ev.currentTarget.value) })}>
        {#each OPCOES_NEX as n (n)}<option value={n}>{n}%</option>{/each}
      </select>
    </label>
  </div>
  <p class="dica">
    {#if e.classe === 'Sobrevivente'}
      Sobrevivente começa no NEX 0%, no 1º estágio. Para escolher o NEX, troque a classe.
    {:else if ganhos.length}
      Com NEX {e.nex}%, você também vai escolher {juntar.format(ganhos)}.
    {:else}
      Agente novo começa com NEX 5%. Aumente só se o mestre pedir uma ficha mais avançada.
    {/if}
  </p>
  <label class="marcar">
    <input type="checkbox" checked={e.naoOficial} onchange={(ev) => escolher({ naoOficial: ev.currentTarget.checked })} />
    <span>Mostrar as classes não oficiais (Arcano e Holista, do Homebrews 1.1)</span>
  </label>
</section>

<style>
  .campos {
    display: grid;
    grid-template-columns: 2fr 2fr 1fr;
    gap: var(--space-4);
  }
  .campos label {
    display: grid;
    gap: var(--space-1);
  }
  .campos input,
  .campos select {
    min-height: 42px;
    font-size: 16px;
  }
  .dica {
    margin: var(--space-4) 0;
    color: var(--texto-suave);
  }
  .marcar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  @media (max-width: 700px) {
    .campos {
      grid-template-columns: 1fr;
    }
  }
</style>
