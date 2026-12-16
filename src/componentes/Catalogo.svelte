<script lang="ts" module>
  export interface FiltroCatalogo<E> {
    nome: string
    filtro: (e: E) => boolean
  }
  export interface AbaCatalogo<E> extends FiltroCatalogo<E> {
    /** Subfiltros (chips). O primeiro chip "Todos" é automático. */
    chips?: FiltroCatalogo<E>[]
  }
</script>

<script lang="ts" generics="E extends { id: string; nome: string; fonte: [string, number] }">
  // Janela de catálogo: escolha de livros, abas, chips de subfiltro, busca sem acentos
  // e lista recolhível com botão de adicionar. Fica aberta para adicionar várias entradas.
  import type { Snippet } from 'svelte'
  import Modal from './Modal.svelte'
  import Icone from './Icone.svelte'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { LIVROS, textoFonte } from '../lib/catalogo'

  let {
    aberto,
    titulo,
    onfechar,
    entradas,
    abas,
    etiqueta,
    detalhes,
    onadicionar,
    jaAdicionados = new Set<string>(),
    ordem = (e: E) => e.nome,
  }: {
    aberto: boolean
    titulo: string
    onfechar: () => void
    entradas: E[]
    abas: AbaCatalogo<E>[]
    /** Texto curto ao lado do nome (ex.: "Sangue 2", "Cat. I"). */
    etiqueta?: (e: E) => string
    /** Dados de regra mostrados ao expandir a entrada. */
    detalhes: Snippet<[E]>
    onadicionar: (e: E) => void
    /** Chave de ordenação (padrão: o nome). */
    ordem?: (e: E) => string
    /** ids do catálogo já presentes na ficha (marcados com um visto). */
    jaAdicionados?: Set<string>
  } = $props()

  // Livros oficiais começam ligados; material não oficial (homebrew) só aparece se a pessoa ligar.
  let livros = $state<Record<string, boolean>>(Object.fromEntries(LIVROS.map((l) => [l.chave, l.oficial])))
  let abaAtual = $state(0)
  let chipAtual = $state(-1)
  let busca = $state('')
  let abertos = $state<Record<string, boolean>>({})

  const naoOficiais: Set<string> = new Set(LIVROS.filter((l) => !l.oficial).map((l) => l.chave))
  /** Só os livros que têm alguma entrada neste catálogo. */
  const livrosDisponiveis = $derived(LIVROS.filter((l) => entradas.some((e) => e.fonte[0] === l.chave)))
  const dosLivros = $derived(entradas.filter((e) => livros[e.fonte[0]]))
  /** Abas sem nenhuma entrada nos livros ligados ficam escondidas (ex.: classes do homebrew). */
  const abasVisiveis = $derived(abas.filter((a) => dosLivros.some(a.filtro)))
  const aba = $derived(abasVisiveis[abaAtual] ?? abasVisiveis[0] ?? abas[0])
  const visiveis = $derived.by(() => {
    const chip = chipAtual >= 0 ? aba.chips?.[chipAtual] : undefined
    return ordenarPorNome(
      dosLivros.filter(
        (e) =>
          aba.filtro(e) &&
          (!chip || chip.filtro(e)) &&
          contemTexto(`${e.nome} ${etiqueta?.(e) ?? ''}`, busca),
      ),
      ordem,
    )
  })

  function trocarAba(i: number) {
    abaAtual = i
    chipAtual = -1
  }
</script>

<Modal {aberto} {titulo} {onfechar} largura="760px">
  <div class="catalogo">
    <div class="livros" role="group" aria-label="Livros">
      {#each livrosDisponiveis as l (l.chave)}
        <button
          type="button"
          class="livro"
          class:ativo={livros[l.chave]}
          class:nao-oficial={!l.oficial}
          aria-pressed={livros[l.chave]}
          onclick={() => (livros[l.chave] = !livros[l.chave])}
        >
          <Icone nome="livro" tamanho={20} />
          <span>{l.nome}</span>
          <small>{l.oficial ? l.sigla : `${l.sigla} · não oficial`}</small>
        </button>
      {/each}
    </div>
    <p class="aviso-direitos">
      Só os dados de regra e a página do livro. A descrição fica em branco para você escrever.
    </p>

    {#if abasVisiveis.length > 1}
      <nav class="abas" aria-label="Categorias">
        {#each abasVisiveis as a, i (a.nome)}
          <button type="button" class:ativa={i === abaAtual} onclick={() => trocarAba(i)}>{a.nome}</button>
        {/each}
      </nav>
    {/if}

    {#if aba.chips?.length}
      <div class="chips">
        <button type="button" class:ativo={chipAtual === -1} onclick={() => (chipAtual = -1)}>Todos</button>
        {#each aba.chips as c, i (c.nome)}
          <button type="button" class:ativo={chipAtual === i} onclick={() => (chipAtual = i)}>{c.nome}</button>
        {/each}
      </div>
    {/if}

    <label class="busca">
      <Icone nome="lupa" />
      <input type="search" placeholder="Buscar" bind:value={busca} aria-label="Buscar no catálogo" />
    </label>

    <ul class="lista">
      {#each visiveis as e (e.id)}
        <li class:expandido={abertos[e.id]}>
          <div class="linha">
            <button
              type="button"
              class="alternar"
              aria-expanded={!!abertos[e.id]}
              onclick={() => (abertos[e.id] = !abertos[e.id])}
            >
              <span class="seta"><Icone nome="chevron" tamanho={16} /></span>
              <strong>{e.nome}</strong>
              {#if etiqueta}<small>{etiqueta(e)}</small>{/if}
              {#if naoOficiais.has(e.fonte[0])}<span class="selo-hb" title="Material não oficial">não oficial</span>{/if}
              {#if jaAdicionados.has(e.id)}
                <span class="na-ficha" title="Já está na ficha"><Icone nome="check" tamanho={14} /></span>
              {/if}
            </button>
            <button
              type="button"
              class="botao-primario adicionar"
              onclick={() => onadicionar(e)}
              aria-label="Adicionar {e.nome}"
              title="Adicionar à ficha"
            >
              <Icone nome="mais" tamanho={16} />
            </button>
          </div>
          {#if abertos[e.id]}
            <div class="detalhes">
              {@render detalhes(e)}
              <p class="fonte">{textoFonte(e.fonte)}</p>
            </div>
          {/if}
        </li>
      {:else}
        <li class="vazio">Nada encontrado com esses filtros.</li>
      {/each}
    </ul>
  </div>
</Modal>

<style>
  .catalogo {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .livros {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .livro {
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto auto;
    column-gap: var(--space-2);
    align-items: center;
    text-align: left;
    min-width: 200px;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
    color: var(--texto-fraco);
  }
  .livro :global(svg) {
    grid-row: span 2;
  }
  .livro span {
    font-weight: 700;
  }
  .livro small {
    font-size: var(--texto-p);
  }
  .livro.ativo {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
    color: var(--texto);
  }
  .livro.ativo :global(svg) {
    color: var(--destaque);
  }
  .livro.nao-oficial {
    border-style: dashed;
  }
  .livro.nao-oficial.ativo {
    border-color: var(--aviso);
    background: transparent;
  }
  .livro.nao-oficial.ativo :global(svg) {
    color: var(--aviso);
  }
  .selo-hb {
    padding: 0 var(--space-1);
    border: 1px dashed var(--aviso);
    border-radius: var(--raio);
    color: var(--aviso);
    font-size: var(--texto-p);
    white-space: nowrap;
  }
  .aviso-direitos {
    margin: 0;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .abas {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    border-bottom: 1px solid var(--borda);
  }
  .abas button {
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    padding: var(--space-1) 0 var(--space-2);
    color: var(--texto-suave);
  }
  .abas button.ativa {
    color: var(--texto);
    border-bottom-color: var(--destaque);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .chips button {
    padding: 2px var(--space-3);
    border-radius: 999px;
    font-size: var(--texto-p);
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    color: var(--texto-suave);
  }
  .chips button.ativo {
    color: var(--destaque-forte);
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  .busca {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
    color: var(--texto-fraco);
  }
  .busca input {
    flex: 1;
    border: none;
    background: none;
    padding: var(--space-2) 0;
  }
  .busca input:focus {
    outline: none;
  }
  .busca:focus-within {
    border-color: var(--destaque);
  }
  .lista {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    height: min(50vh, 520px);
    overflow-y: auto;
  }
  .lista > li {
    flex-shrink: 0;
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-2);
  }
  .alternar {
    flex: 1;
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    background: none;
    border: none;
    text-align: left;
    padding: var(--space-2) var(--space-1);
    color: var(--texto);
  }
  .seta {
    align-self: center;
    display: inline-grid;
    color: var(--destaque);
    transition: transform 0.15s;
    transform: rotate(-90deg);
  }
  .expandido .seta {
    transform: none;
  }
  .alternar small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .na-ficha {
    align-self: center;
    display: inline-grid;
    color: var(--sucesso);
  }
  .adicionar {
    display: inline-grid;
    place-items: center;
    padding: var(--space-1);
    width: 32px;
    height: 32px;
  }
  .detalhes {
    padding: 0 var(--space-4) var(--space-3) calc(var(--space-4) + 20px);
    color: var(--texto-suave);
  }
  .detalhes :global(dl) {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0;
  }
  .detalhes :global(dt) {
    color: var(--texto-fraco);
  }
  .detalhes :global(dd) {
    margin: 0;
    color: var(--texto);
  }
  .fonte {
    margin: var(--space-2) 0 0;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .vazio {
    padding: var(--space-4);
    text-align: center;
    color: var(--texto-fraco);
    border: none !important;
    background: none !important;
  }
</style>
