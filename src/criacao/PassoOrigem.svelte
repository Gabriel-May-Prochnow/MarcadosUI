<script lang="ts">
  import { contemTexto } from '../lib/agentes'
  import { textoFonte } from '../lib/catalogo'
  import { ORIGENS, parEscolhido, periciasDaCriacao, type Origem } from '../lib/criacao'
  import { PERICIAS, nomePericia } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import { mostrarEscolhida } from './mostrar'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  let busca = $state('')
  let livro = $state<'todas' | 'base' | 'suplementos'>('todas')
  let lista: HTMLUListElement | undefined = $state()

  const FILTROS = [
    { chave: 'todas', nome: 'Todas' },
    { chave: 'base', nome: 'Livro básico' },
    { chave: 'suplementos', nome: 'Suplementos' },
  ] as const

  const nomes = (p: string[]) => p.map(nomePericia).join(' e ')
  /** Ocultismo e Fortitude, Vontade ou Reflexos; ou os pares inteiros, quando nenhuma se repete. */
  function nomesDosPares(o: Origem) {
    const pares = o.pares!.map((x) => x.pericias)
    if (!pares.every((p) => p[0] === pares[0][0])) return pares.map(nomes).join(' ou ')
    const outras = pares.map((p) => nomePericia(p[1]))
    return `${nomePericia(pares[0][0])} e ${outras.slice(0, -1).join(', ')} ou ${outras.at(-1)}`
  }
  const textoPericias = (o: Origem) => (o.pericias ? o.pericias.map(nomePericia).join(' e ') : o.pares ? nomesDosPares(o) : o.fixa ? `${nomePericia(o.fixa)} e uma à escolha` : 'Duas perícias à escolha')
  const visiveis = $derived(
    ORIGENS.filter(
      (o) =>
        (livro === 'todas' || (o.poder.fonte[0] === 'base') === (livro === 'base')) &&
        contemTexto(`${o.nome} ${textoPericias(o)} ${o.poder.nome}`, busca),
    ),
  )

  function usar(nome: string) {
    escolher({ origem: nome, periciasOrigem: [] })
    mostrarEscolhida(lista)
  }
  function sortear() {
    if (visiveis.length) usar(visiveis[Math.floor(Math.random() * visiveis.length)].nome)
  }
  function mudarPericia(i: number, valor: string) {
    const nova = [e.periciasOrigem[0] ?? '', e.periciasOrigem[1] ?? '']
    nova[i] = valor
    escolher({ periciasOrigem: nova })
  }
</script>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Buscar por nome, perícia ou poder" bind:value={busca} aria-label="Buscar origem" />
  <div class="filtros" role="group" aria-label="Livros">
    {#each FILTROS as f (f.chave)}
      <button type="button" class:ativo={livro === f.chave} aria-pressed={livro === f.chave} onclick={() => (livro = f.chave)}>{f.nome}</button>
    {/each}
  </div>
  <button type="button" onclick={sortear}><Icone nome="d20" tamanho={16} /> Sortear</button>
</div>

<ul class="origens" bind:this={lista}>
  {#each visiveis as o (o.nome)}
    {@const escolhida = o.nome === e.origem}
    <li class:escolhida>
      <button type="button" class="cartao" aria-pressed={escolhida} onclick={() => usar(o.nome)}>
        <span class="topo">
          <strong>{o.nome}</strong>
          {#if escolhida}<Icone nome="check" tamanho={18} />{/if}
        </span>
        <span class="pericias">{textoPericias(o)}</span>
        <span class="poder">{o.poder.nome}</span>
      </button>
      {#if escolhida}
        <div class="detalhe">
          {#if o.pares}
            <p>Escolha as perícias:</p>
            <div class="escolhas" role="group" aria-label="Perícias da origem">
              {#each o.pares as par (par.pericias.join())}
                {@const usada = parEscolhido(o, e) === par.pericias}
                <button type="button" class="par" class:ativo={usada} aria-pressed={usada} onclick={() => escolher({ periciasOrigem: [...par.pericias] })}>
                  <strong>{nomes(par.pericias)}</strong>
                  {#if par.quando}<small>{par.quando}</small>{/if}
                </button>
              {/each}
            </div>
          {:else if !o.pericias}
            <p>
              {#if o.nome === 'Amnésico'}
                Nesta origem, quem escolhe as duas perícias é o mestre.
              {:else if o.fixa}
                {nomePericia(o.fixa)} já vem com a origem. Escolha a outra, ligada à premonição do personagem.
              {:else}
                O site ainda não tem as perícias desta origem. Veja no livro ({textoFonte(o.poder.fonte)}) e marque aqui.
              {/if}
            </p>
            <div class="escolhas">
              {#each o.fixa ? [1] : [0, 1] as i (i)}
                <select value={e.periciasOrigem[i] ?? ''} onchange={(ev) => mudarPericia(i, ev.currentTarget.value)} aria-label="Perícia {i + 1} da origem">
                  <option value="">Escolha a {i + 1}ª perícia</option>
                  {#each PERICIAS as p (p.chave)}
                    <option value={p.chave} disabled={(o.fixa ?? e.periciasOrigem[1 - i]) === p.chave}>{p.nome}</option>
                  {/each}
                </select>
              {/each}
            </div>
            {#if periciasDaCriacao(e).origem.length === 2}<p class="pronto"><Icone nome="check" tamanho={14} /> Perícias marcadas</p>{/if}
          {/if}
          <TextoPoder poder={o.poder} inteiro />
        </div>
      {/if}
    </li>
  {:else}
    <li class="vazio">Nenhuma origem encontrada.</li>
  {/each}
</ul>

<style>
  .filtros {
    display: flex;
  }
  .filtros button {
    border-radius: 0;
    margin-left: -1px;
  }
  .filtros button.ativo {
    background: var(--destaque-fundo);
    border-color: var(--destaque);
    position: relative;
  }
  .barra-ferramentas button {
    min-height: 34px;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .origens {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    grid-auto-flow: dense;
    gap: var(--space-3);
  }
  .origens > li {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    scroll-margin: 90px;
  }
  .origens > li.vazio {
    border: none;
    background: none;
    grid-column: 1 / -1;
  }
  .origens > li.escolhida {
    grid-column: 1 / -1;
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  .cartao {
    display: grid;
    gap: 2px;
    width: 100%;
    height: 100%;
    align-content: start;
    padding: var(--space-3);
    border: none;
    background: none;
    text-align: left;
  }
  .escolhida .cartao {
    height: auto;
  }
  /* No celular o toque deixa a cor de passar o mouse, que partia o cartão em dois. */
  .escolhida .cartao,
  .escolhida .cartao:hover:not(:disabled) {
    background: none;
  }
  .topo {
    display: flex;
    justify-content: space-between;
    color: var(--destaque-forte);
  }
  .topo strong {
    color: var(--texto);
    font-size: 16px;
  }
  .pericias {
    color: var(--texto-suave);
  }
  .poder {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .detalhe {
    padding: 0 var(--space-3) var(--space-3);
  }
  .escolhas {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .par {
    display: grid;
    min-height: 44px;
    text-align: left;
  }
  .par.ativo {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .escolhas select {
    min-height: 38px;
  }
  .pronto {
    color: var(--sucesso);
  }
  @media (max-width: 600px) {
    .origens {
      gap: var(--space-2);
      grid-template-columns: 1fr;
    }
  }
</style>
