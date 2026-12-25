<script lang="ts">
  import { ficha } from '../lib/estado.svelte'
  import { rolarPericia } from '../lib/rolagens'
  import { ATRIBUTOS, GRAUS_TREINO, PERICIAS } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)

  const sinal = (n: number) => (n > 0 ? `+${n}` : `${n}`)
</script>

<section class="painel">
  <h2 class="titulo-secao">Perícias</h2>
  {#if calc.sobrecarregado}
    <p class="aviso-carga">Sobrecarregado: perícias marcadas com + sofrem penalidade de carga.</p>
  {/if}
  <table>
    <thead>
      <tr>
        <th><span class="sr-only">Rolar</span></th>
        <th class="esq">Perícia</th>
        <th>Dados</th>
        <th>Bônus</th>
        <th>Treino</th>
        <th>Outros</th>
      </tr>
    </thead>
    <tbody>
      {#each PERICIAS as def (def.chave)}
        {@const p = agente.skills[def.chave]}
        {@const c = calc.pericias[def.chave]}
        <tr class="treino-{p.training}">
          <td>
            <button class="botao-icone rolar" onclick={() => rolarPericia(def.chave)} title="Rolar {def.nome}">
              <Icone nome="d20" tamanho={18} />
            </button>
          </td>
          <td class="esq nome">
            {def.nome}{#if def.carga}<sup title="Penalidade de carga">+</sup>{/if}{#if def.somenteTreinada}<sup
                title="Somente treinada">*</sup
              >{/if}
          </td>
          <td>
            <select bind:value={p.attr} aria-label="Atributo de {def.nome}" title="{c.valorAtributo}d20">
              {#each ATRIBUTOS as a (a)}<option value={a}>({a})</option>{/each}
            </select>
          </td>
          <td class="bonus">({sinal(c.bonus)})</td>
          <td>
            <select bind:value={p.training} aria-label="Treino em {def.nome}">
              {#each GRAUS_TREINO as g (g.valor)}<option value={g.valor} title={g.nome}>{g.valor}</option>{/each}
            </select>
          </td>
          <td>
            <CampoNumero bind:valor={p.other} aria-label="Outros bônus de {def.nome}" class="outros" />
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  <p class="legenda">
    <span>+ Penalidade de carga.</span>
    <span>* Somente treinada.</span>
    <span class="cores">
      {#each GRAUS_TREINO as g (g.valor)}<span class="treino-{g.valor}">● {g.nome}</span>{/each}
    </span>
  </p>
</section>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    font-size: var(--texto-p);
    font-weight: 500;
    color: var(--texto-fraco);
    padding: var(--space-1);
  }
  td {
    padding: 2px var(--space-1);
    text-align: center;
    border-top: 1px solid var(--borda);
  }
  .esq {
    text-align: left;
  }
  .nome {
    font-weight: 500;
    color: var(--cor-treino);
    width: 100%;
  }
  sup {
    color: var(--texto-fraco);
    margin-left: 1px;
  }
  .bonus {
    font-weight: 700;
    color: var(--cor-treino);
    white-space: nowrap;
  }
  select {
    background: transparent;
    border-color: transparent;
    padding: 2px;
    color: var(--cor-treino);
  }
  select:hover {
    border-color: var(--borda);
  }
  td :global(.outros) {
    width: 3.2em;
    text-align: center;
    padding: 2px;
  }
  .rolar {
    color: var(--destaque-forte);
  }
  tr:hover td {
    background: var(--bg-hover);
  }
  .rolar:hover:not(:disabled) {
    color: var(--sobre-destaque);
    background: var(--destaque);
  }
  tr,
  .cores {
    --cor-treino: var(--treino-0);
  }
  .treino-5 {
    --cor-treino: var(--treino-5);
  }
  .treino-10 {
    --cor-treino: var(--treino-10);
  }
  .treino-15 {
    --cor-treino: var(--treino-15);
  }
  .legenda {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin-top: var(--space-3);
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .cores {
    display: flex;
    gap: var(--space-3);
  }
  .cores span {
    color: var(--cor-treino);
  }
  @media (max-width: 480px) {
    table {
      font-size: var(--texto-p);
    }
    th {
      letter-spacing: 0;
      padding: var(--space-1) 1px;
    }
    td {
      padding: 2px 1px;
    }
    select {
      padding: 2px 0;
    }
    td :global(.outros) {
      width: 2.6em;
    }
    .rolar {
      min-width: 24px;
    }
  }
  .aviso-carga {
    font-size: var(--texto-p);
    color: var(--aviso);
  }
</style>
