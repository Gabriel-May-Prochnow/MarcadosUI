<script lang="ts">
  // Perícias que a subida treina ou sobe de grau. Sem perícia nova para treinar, só aparecem as treinadas.
  import { podeMarcar, treinoNovo, type ListaDePericias } from '../lib/nivel'
  import { GRAUS_TREINO, NOMES_ATRIBUTOS, PERICIAS } from '../lib/regras'
  import Contagem from '../criacao/Contagem.svelte'
  import { subida } from './subida.svelte'

  const agente = $derived(subida.agente!)
  const s = $derived(subida.s!)
  const x = $derived(subida.x!)

  const colunas = $derived(
    [
      { lista: 'treino' as ListaDePericias, nome: 'Treinar', um: 'perícia para treinar', varios: 'perícias para treinar' },
      { lista: 'grau35' as ListaDePericias, nome: s.de < 35 ? 'NEX 35%' : 'Subir grau', onde: s.de < 35 ? 'para subir de grau no NEX 35%' : 'para subir de grau, de antes' },
      { lista: 'grau70' as ListaDePericias, nome: s.de < 70 ? 'NEX 70%' : 'Subir grau', onde: s.de < 70 ? 'para subir de grau no NEX 70%' : 'para subir de grau, de antes' },
    ].filter((c) => x[c.lista].total),
  )
  const lista = $derived(x.treino.total ? PERICIAS : PERICIAS.filter((d) => agente.skills[d.chave].training > 0))
  const alternar = (lista: ListaDePericias, p: string) => subida.escolher({ [lista]: s[lista].includes(p) ? s[lista].filter((q) => q !== p) : [...s[lista], p] })
  const nomeGrau = (valor: number) => GRAUS_TREINO.find((g) => g.valor === valor)!.nome
  /** Coluna que não serve para a perícia nem aparece nela. */
  const cabe = (lista: ListaDePericias, treinada: boolean, treino: number) => (lista === 'treino' ? !treinada || x.treinoEmTreinada > 0 : treino > 0)
</script>

<section class="painel">
  <div aria-live="polite">
    {#each colunas as c (c.lista)}
      <Contagem tem={s[c.lista].length} total={x[c.lista].total} um={c.um} varios={c.varios} onde={c.um ? ' ' : c.onde} grande />
    {/each}
  </div>
  {#if x.treinoEmTreinada}<p class="ajuda">Com Treinamento em Perícia, “Treinar” também sobe o grau de uma perícia que você já tem.</p>{/if}
  <ul>
    {#each lista as d (d.chave)}
      {@const antes = agente.skills[d.chave].training}
      {@const agora = treinoNovo(agente, s, d.chave)}
      <li class:treinada={agora > 0}>
        <span class="nome">{d.nome} <small title={NOMES_ATRIBUTOS[d.atributo]}>{d.atributo} {x.atributos[d.atributo]}</small></span>
        <span class="extras">
          {#each colunas as c (c.lista)}
            {#if cabe(c.lista, antes > 0, agora)}
              {@const marcada = s[c.lista].includes(d.chave)}
              <button
                type="button"
                class:ativo={marcada}
                aria-pressed={marcada}
                aria-label="{c.nome}: {d.nome}"
                disabled={!marcada && !podeMarcar(agente, s, x, c.lista, d.chave)}
                onclick={() => alternar(c.lista, d.chave)}>{c.nome}</button
              >
            {/if}
          {/each}
        </span>
        <span class="bonus" class:mudou={agora !== antes} title={nomeGrau(agora)}>{agora ? `+${agora}` : ''}</span>
      </li>
    {/each}
  </ul>
</section>

<style>
  .ajuda {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
    columns: 2;
    column-gap: var(--space-5);
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    border-bottom: 1px solid var(--borda);
    break-inside: avoid;
    color: var(--texto-suave);
  }
  li.treinada {
    color: var(--texto);
  }
  .nome {
    flex: 1;
  }
  .treinada .nome {
    font-weight: 650;
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
    font-weight: 400;
    white-space: nowrap;
  }
  .extras {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-1);
  }
  button {
    padding: 2px var(--space-2);
    min-height: 34px;
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  button.ativo {
    background: var(--destaque);
    border-color: var(--destaque);
    color: var(--sobre-destaque);
  }
  .bonus {
    min-width: 30px;
    text-align: right;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .mudou {
    color: var(--sucesso);
  }
  @media (max-width: 860px) {
    ul {
      columns: 1;
    }
  }
</style>
