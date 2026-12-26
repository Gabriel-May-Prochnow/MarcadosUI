<script lang="ts">
  import {
    MAXIMO_INICIAL,
    atributosFinais,
    aumentosDoNex,
    aumentosRestantes,
    criacaoDaClasse,
    podeAumentar,
    podeMudarBase,
    pontosRestantes,
  } from '../lib/criacao'
  import { ATRIBUTOS, NOMES_ATRIBUTOS, type Atributo } from '../lib/regras'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const finais = $derived(atributosFinais(e))
  const pontos = $derived(pontosRestantes(e))
  const totalAumentos = $derived(aumentosDoNex(e.nex))
  const aumentos = $derived(aumentosRestantes(e))
  const classe = $derived(criacaoDaClasse(e))

  const PARA_QUE: Record<Atributo, string> = {
    AGI: 'Defesa, Pontaria, Reflexos, Furtividade',
    FOR: 'Luta, dano corpo a corpo, carga',
    INT: 'Mais perícias, Investigação, Tecnologia',
    PRE: 'Pontos de Esforço, Percepção, Vontade',
    VIG: 'Pontos de Vida, Fortitude',
  }

  const mudar = (campo: 'base' | 'aumentos', a: Atributo, passo: number) => escolher({ [campo]: { ...e[campo], [a]: e[campo][a] + passo } })

  function alternarLivres(livres: boolean) {
    // Ao digitar à mão, os valores já escolhidos continuam; ao voltar para os pontos, recomeça.
    if (livres) escolher({ atributosLivres: true, base: { ...finais }, aumentos: { AGI: 0, FOR: 0, INT: 0, PRE: 0, VIG: 0 } })
    else escolher({ atributosLivres: false, base: { AGI: 1, FOR: 1, INT: 1, PRE: 1, VIG: 1 }, aumentos: { AGI: 0, FOR: 0, INT: 0, PRE: 0, VIG: 0 } })
  }
</script>

<section class="painel">
  <div class="topo">
    {#if e.atributosLivres}
      <p class="conta">Digite os valores que a mesa combinou.</p>
    {:else}
      <p class="conta" class:pronto={pontos === 0} aria-live="polite">
        <b>{pontos}</b> {pontos === 1 ? 'ponto' : 'pontos'} para distribuir
        {#if totalAumentos}<span class:pronto={aumentos === 0}><b>{aumentos}</b> {aumentos === 1 ? 'aumento' : 'aumentos'} do NEX</span>{/if}
      </p>
      {#if classe}
        <button type="button" onclick={() => escolher({ base: { ...classe.atributos } })}>Usar sugestão para {e.classe}</button>
      {/if}
    {/if}
  </div>

  <ul>
    {#each ATRIBUTOS as a (a)}
      <li>
        <div class="nome">
          <strong>{NOMES_ATRIBUTOS[a]}</strong>
          <small>{PARA_QUE[a]}</small>
        </div>
        {#if e.atributosLivres}
          <CampoNumero bind:valor={() => e.base[a], (v) => v !== null && escolher({ base: { ...e.base, [a]: v } })} min={0} max={20} aria-label={NOMES_ATRIBUTOS[a]} />
        {:else}
          <div class="passador">
            <button type="button" disabled={!podeMudarBase(e, a, -1)} onclick={() => mudar('base', a, -1)} aria-label="Diminuir {NOMES_ATRIBUTOS[a]}">−</button>
            <output aria-label="{NOMES_ATRIBUTOS[a]} inicial">{e.base[a]}</output>
            <button type="button" disabled={!podeMudarBase(e, a, 1)} onclick={() => mudar('base', a, 1)} aria-label="Aumentar {NOMES_ATRIBUTOS[a]}">+</button>
          </div>
          {#if totalAumentos}
            <div class="passador nex">
              <button type="button" disabled={!e.aumentos[a]} onclick={() => mudar('aumentos', a, -1)} aria-label="Tirar aumento de {NOMES_ATRIBUTOS[a]}">−</button>
              <output aria-label="Aumentos de {NOMES_ATRIBUTOS[a]}">+{e.aumentos[a]}</output>
              <button type="button" disabled={!podeAumentar(e, a)} onclick={() => mudar('aumentos', a, 1)} aria-label="Adicionar aumento em {NOMES_ATRIBUTOS[a]}">+</button>
            </div>
            <span class="total letra-tema" aria-label="Total de {NOMES_ATRIBUTOS[a]}">{finais[a]}</span>
          {/if}
        {/if}
      </li>
    {/each}
  </ul>

  {#if !e.atributosLivres}
    <p class="regra">
      Todos começam em 1, com 4 pontos para distribuir e máximo de {MAXIMO_INICIAL}. Você pode baixar um deles para 0 e usar esse ponto em outro.
      {#if totalAumentos}A segunda coluna são os aumentos dos NEX 20%, 50%, 80% e 95%, até o máximo de 5.{/if}
    </p>
  {/if}
  <label class="marcar">
    <input type="checkbox" checked={e.atributosLivres} onchange={(ev) => alternarLivres(ev.currentTarget.checked)} />
    <span>Digitar os valores à mão, sem conta de pontos</span>
  </label>
</section>

<style>
  .topo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .conta {
    margin: 0;
    color: var(--aviso);
  }
  .conta span {
    margin-left: var(--space-4);
    color: var(--aviso);
  }
  .conta b {
    font-size: 22px;
  }
  .conta.pronto,
  .conta .pronto {
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0 0 var(--space-3);
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3) var(--space-5);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--borda);
  }
  .nome {
    flex: 1;
  }
  .nome strong {
    display: block;
    font-size: 16px;
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .passador {
    display: flex;
    align-items: center;
  }
  .passador button {
    width: 42px;
    height: 42px;
    font-size: 20px;
    padding: 0;
  }
  .passador output {
    min-width: 44px;
    text-align: center;
    font-size: 22px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .nex output {
    color: var(--texto-suave);
    font-size: var(--texto-g);
  }
  .total {
    min-width: 32px;
    text-align: right;
    font-size: 28px;
  }
  li :global(input[type='number']) {
    width: 72px;
    min-height: 42px;
    text-align: center;
    font-size: 18px;
  }
  .regra {
    color: var(--texto-suave);
  }
  .marcar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  @media (max-width: 600px) {
    li:has(.nex) {
      flex-wrap: wrap;
      justify-content: space-between;
    }
    li:has(.nex) .nome {
      flex-basis: 100%;
    }
  }
</style>
