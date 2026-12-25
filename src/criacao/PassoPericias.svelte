<script lang="ts">
  import { atributosFinais, criacaoDaClasse, periciasDaCriacao, podeSerPerito, sugerirPericias, treinoDe } from '../lib/criacao'
  import { GRAUS_TREINO, NOMES_ATRIBUTOS, PERICIAS, nomePericia } from '../lib/regras'
  import Contagem from './Contagem.svelte'
  import { alternar, escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const classe = $derived(criacaoDaClasse(e))
  const p = $derived(periciasDaCriacao(e))
  const atr = $derived(atributosFinais(e))
  const cheio = $derived(p.livres !== null && e.pericias.length >= p.livres)
  /** De onde vem o total de escolhas: "3 da classe + 1 de Intelecto + 1 no lugar de Ocultismo". */
  const conta = $derived(
    [
      classe?.livres && `${classe.livres} da classe`,
      atr.INT && `${atr.INT} de Intelecto`,
      p.extras && `${p.extras} de Treinamento em Perícia`,
      p.repetidas.length && `${p.repetidas.length} a mais por repetição`,
    ]
      .filter(Boolean)
      .join(' + '),
  )
  const perito = $derived(e.classe === 'Especialista')

  type Lista = 'grau35' | 'grau70' | 'perito'
  /** Colunas extras: o que se marca só em perícia já treinada. */
  const colunas = $derived(
    [
      { lista: 'grau35' as Lista, nome: 'NEX 35%', limite: p.grau, ajuda: 'para subir de grau no NEX 35%', usa: e.nex >= 35 },
      { lista: 'grau70' as Lista, nome: 'NEX 70%', limite: p.grau, ajuda: 'para subir de grau no NEX 70%', usa: e.nex >= 70 },
      { lista: 'perito' as Lista, nome: 'Perito', limite: 2, ajuda: 'para a habilidade Perito (menos Luta e Pontaria)', usa: perito },
    ].filter((c) => c.usa),
  )

  function mudarOpcao(i: number, valor: string) {
    const opcoesClasse = [...e.opcoesClasse]
    opcoesClasse[i] = valor
    escolher({ opcoesClasse })
  }
  const nomeGrau = (valor: number) => GRAUS_TREINO.find((g) => g.valor === valor)!.nome
</script>

{#if !classe}
  <p class="painel">Escolha a classe primeiro: é ela que diz quantas perícias você treina. <a href="#/criar/classe">Ir para Classe</a></p>
{:else}
  <section class="painel resumo">
    {#if p.origem.length}<p><span class="rotulo">Da origem</span> {p.origem.map(nomePericia).join(' e ')}</p>{/if}
    {#if classe.fixas.length}<p><span class="rotulo">Da classe</span> {classe.fixas.map(nomePericia).join(' e ')}</p>{/if}
    {#if p.repetidas.length}
      <p class="repetida">
        {p.repetidas.map(nomePericia).join(' e ')}: você já tem pela origem. {p.repetidas.length === 1
          ? 'Ganhou uma perícia a mais para escolher.'
          : `Ganhou ${p.repetidas.length} perícias a mais para escolher.`}
      </p>
    {/if}
    {#each classe.opcoes as par, i (i)}
      <fieldset>
        <legend class="rotulo">Da classe, escolha uma</legend>
        {#each par as chave (chave)}
          <label><input type="radio" name="opcao-{i}" checked={e.opcoesClasse[i] === chave} onchange={() => mudarOpcao(i, chave)} /> {nomePericia(chave)}</label>
        {/each}
      </fieldset>
    {/each}
  </section>

  <section class="painel">
    <div class="topo">
      <div aria-live="polite">
        <Contagem tem={e.pericias.length} total={p.livres} um="perícia" varios="perícias" grande />
        {#if p.livres !== null}<p class="de-onde">Total de {p.livres}: {conta}</p>{/if}
        {#each colunas as c (c.lista)}
          <Contagem tem={e[c.lista].length} total={c.limite} onde={c.ajuda} />
        {/each}
        {#if p.livres === null}<p class="sem-numero">O site ainda não sabe quantas perícias {e.classe} treina. Escolha conforme o PDF.</p>{/if}
      </div>
      <button type="button" disabled={cheio} onclick={() => escolher({ pericias: sugerirPericias(e) })}>Completar com sugestões</button>
    </div>

    <ul>
      {#each PERICIAS as d (d.chave)}
        {@const daOrigem = p.origem.includes(d.chave)}
        {@const daClasse = p.classe.includes(d.chave)}
        {@const treinada = p.treinadas.includes(d.chave)}
        {@const treino = treinoDe(e, d.chave, p.treinadas)}
        <li class:treinada>
          <label class="pericia">
            <input
              type="checkbox"
              checked={treinada}
              disabled={daOrigem || daClasse || (!treinada && cheio)}
              onchange={() => escolher({ pericias: alternar(e.pericias, d.chave) })}
            />
            <span class="nome">{d.nome}</span>
            <small title={NOMES_ATRIBUTOS[d.atributo]}>{d.atributo} {atr[d.atributo]}</small>
            {#if daOrigem || daClasse}<small class="de">{daOrigem ? 'origem' : 'classe'}</small>{/if}
          </label>
          {#if treinada && (colunas.length || treino > 5)}
            <span class="extras">
              {#each colunas as c (c.lista)}
                {#if c.lista !== 'perito' || podeSerPerito(d.chave)}
                  {@const marcada = e[c.lista].includes(d.chave)}
                  <button
                    type="button"
                    class:ativo={marcada}
                    aria-pressed={marcada}
                    aria-label="{c.nome}: {d.nome}"
                    disabled={!marcada && c.limite !== null && e[c.lista].length >= c.limite}
                    onclick={() => escolher({ [c.lista]: alternar(e[c.lista], d.chave) })}>{c.nome}</button
                  >
                {/if}
              {/each}
            </span>
          {/if}
          <span class="bonus" title={nomeGrau(treino)}>{treino ? `+${treino}` : ''}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .resumo {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3) var(--space-6);
    margin-bottom: var(--space-3);
  }
  .resumo p {
    margin: 0;
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    border: none;
    margin: 0;
    padding: 0;
  }
  fieldset label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 32px;
  }
  .topo {
    display: flex;
    flex-wrap: wrap;
    align-items: start;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .resumo .repetida {
    flex-basis: 100%;
    order: 1;
    color: var(--sucesso);
  }
  .de-onde {
    margin: 0 0 var(--space-1);
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .sem-numero {
    margin: var(--space-1) 0 0;
    color: var(--aviso);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    columns: 2;
    column-gap: var(--space-5);
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--space-2);
    min-height: 40px;
    border-bottom: 1px solid var(--borda);
    break-inside: avoid;
    color: var(--texto-suave);
  }
  li.treinada {
    color: var(--texto);
  }
  .pericia {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    cursor: pointer;
  }
  .treinada .nome {
    font-weight: 650;
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
    white-space: nowrap;
  }
  .de {
    padding: 0 var(--space-1);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
  }
  .extras {
    display: flex;
    gap: var(--space-1);
  }
  .extras button {
    padding: 2px var(--space-2);
    min-height: 30px;
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .extras button.ativo {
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
  @media (max-width: 860px) {
    ul {
      columns: 1;
    }
  }
</style>
