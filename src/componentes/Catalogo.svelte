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
  import { untrack, type Snippet } from 'svelte'
  import Modal from './Modal.svelte'
  import Icone from './Icone.svelte'
  import Simbolo from './Simbolo.svelte'
  import { elementoDe } from '../lib/temas'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { LIVROS, textoFonte } from '../lib/catalogo'
  import { conta } from '../lib/conta.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { carregarDescricoes, descricaoDe, descricoes, salvarDescricao } from '../lib/descricoes.svelte'
  import { LIMITE_DESCRICAO, paragrafos, trecho } from '../lib/descricoesTexto'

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
    comNaoOficiais = false,
    verbo = 'Adicionar',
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
    /** Começa com o material não oficial ligado (criação de ficha com classe do homebrew). */
    comNaoOficiais?: boolean
    /** O que o botão de cada entrada faz. */
    verbo?: string
  } = $props()

  // Livros oficiais começam ligados; material não oficial (homebrew) só aparece se a pessoa ligar.
  let livros = $state<Record<string, boolean>>(Object.fromEntries(LIVROS.map((l) => [l.chave, l.oficial || untrack(() => comNaoOficiais)])))
  let abaAtual = $state(0)
  let chipAtual = $state(-1)
  let busca = $state('')
  /** Entradas abertas: descrição completa e dados de regra. Fechada, a descrição mostra só o começo. */
  let abertos = $state<Record<string, boolean>>({})
  /** Entrada com a descrição em edição e o rascunho do texto. */
  let editando = $state<{ id: string; texto: string } | null>(null)
  let salvando = $state(false)

  // As descrições ficam na conta: só carregam para quem entrou com um e-mail liberado.
  $effect(() => {
    if (aberto && conta.permitido) carregarDescricoes()
  })
  const comDescricoes = $derived(conta.permitido && descricoes.carregado)

  async function salvarEdicao(e: E) {
    if (!editando) return
    salvando = true
    try {
      await salvarDescricao(e.fonte[0], e.id, editando.texto)
      editando = null
    } catch (erro) {
      avisar({ tipo: 'erro', titulo: 'A descrição não foi salva', texto: mensagemAmigavel(erro) })
    } finally {
      salvando = false
    }
  }

  const naoOficiais: Set<string> = new Set(LIVROS.filter((l) => !l.oficial).map((l) => l.chave))
  /** Só os livros que têm alguma entrada neste catálogo. */
  const livrosDisponiveis = $derived(LIVROS.filter((l) => entradas.some((e) => e.fonte[0] === l.chave)))
  const ligados = $derived(livrosDisponiveis.filter((l) => livros[l.chave]).length)
  const dosLivros = $derived(entradas.filter((e) => livros[e.fonte[0]]))
  /** Abas sem nenhuma entrada nos livros ligados ficam escondidas (ex.: classes do homebrew). */
  const abasVisiveis = $derived(abas.filter((a) => dosLivros.some(a.filtro)))
  const aba = $derived(abasVisiveis[abaAtual] ?? abasVisiveis[0] ?? abas[0])
  /** Com texto na busca, a lista junta todas as abas visíveis (aba e chip deixam de filtrar). */
  const buscando = $derived(busca.trim() !== '')
  const achados = $derived(
    buscando ? dosLivros.filter((e) => contemTexto(`${e.nome} ${etiqueta?.(e) ?? ''}`, busca)) : [],
  )
  /** Quantos resultados da busca cada aba visível tem. */
  const contagens = $derived(abasVisiveis.map((a) => achados.filter(a.filtro).length))
  /** Abas "de tudo" (que aceitam todas as entradas, ex.: "Todos") não servem de origem. */
  const abasDeOrigem = $derived(abasVisiveis.filter((a) => !dosLivros.every(a.filtro)))
  const visiveis = $derived.by(() => {
    if (buscando) {
      // Cada entrada é filtrada uma vez só: não se repete mesmo valendo para várias abas.
      return ordenarPorNome(
        achados.filter((e) => abasVisiveis.some((a) => a.filtro(e))),
        ordem,
      )
    }
    const chip = chipAtual >= 0 ? aba.chips?.[chipAtual] : undefined
    return ordenarPorNome(
      dosLivros.filter((e) => aba.filtro(e) && (!chip || chip.filtro(e))),
      ordem,
    )
  })

  /**
   * Abas de origem de uma entrada no resultado da busca. Omite as que a etiqueta já mostra
   * (ex.: o elemento do ritual) e resume quando são muitas.
   */
  function origem(e: E): { texto: string; completo: string } | null {
    const nomes = abasDeOrigem.filter((a) => a.filtro(e)).map((a) => a.nome)
    const etq = etiqueta?.(e) ?? ''
    if (!nomes.length || nomes.some((n) => contemTexto(etq, n))) return null
    const completo = nomes.join(', ')
    const texto = nomes.length > 2 ? `${nomes.slice(0, 2).join(' · ')} +${nomes.length - 2}` : nomes.join(' · ')
    return { texto, completo }
  }

  function trocarAba(i: number) {
    abaAtual = i
    chipAtual = -1
    busca = ''
  }
</script>

<Modal {aberto} {titulo} {onfechar} largura="760px">
  <div class="catalogo">
    <label class="busca">
      <Icone nome="lupa" />
      <input type="search" placeholder="Buscar em todas as abas" bind:value={busca} aria-label="Buscar no catálogo" />
    </label>

    <details class="escolha-livros">
      <summary>Livros <small>{ligados} de {livrosDisponiveis.length} ligados</small></summary>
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
    </details>
    {#if !comDescricoes}
      <p class="aviso-direitos">
        {#if conta.permitido && descricoes.carregando}
          Carregando as descrições…
        {:else if conta.permitido && descricoes.erro}
          Não deu para carregar as descrições: {descricoes.erro}
        {:else}
          Só os dados de regra e a página do livro. Entre com a sua conta para ver as descrições.
        {/if}
      </p>
    {/if}

    {#if abasVisiveis.length > 1}
      <nav class="abas" aria-label="Categorias">
        {#each abasVisiveis as a, i (a.nome)}
          <button
            type="button"
            class:ativa={!buscando && i === abaAtual}
            class:sem-resultado={buscando && !contagens[i]}
            title={buscando ? 'Limpar a busca e abrir esta aba' : undefined}
            onclick={() => trocarAba(i)}
          >
            {a.nome}
            <!-- Sempre reservado (invisível sem busca) para as abas não mudarem de largura. -->
            <span class="contagem" class:oculta={!buscando} aria-hidden={!buscando}>{contagens[i] ?? 0}</span>
          </button>
        {/each}
      </nav>
    {/if}

    {#if aba.chips?.length}
      <div class="chips" class:inativos={buscando} title={buscando ? 'A busca procura em todas as abas' : undefined}>
        <button type="button" disabled={buscando} class:ativo={!buscando && chipAtual === -1} onclick={() => (chipAtual = -1)}>Todos</button>
        {#each aba.chips as c, i (c.nome)}
          {@const el = elementoDe(c.nome)}
          <button type="button" disabled={buscando} class:ativo={!buscando && chipAtual === i} onclick={() => (chipAtual = i)}
            >{#if el}<span class="simbolo" style:color="var(--el-{el})"><Simbolo elemento={el} tamanho={14} /></span>{/if}{c.nome}</button
          >
        {/each}
      </div>
    {/if}

    <ul class="lista">
      {#each visiveis as e (e.id)}
        {@const orig = buscando ? origem(e) : null}
        {@const el = elementoDe(etiqueta?.(e) ?? '')}
        <li class:expandido={abertos[e.id]}>
          <div class="linha">
            <button
              type="button"
              class="alternar"
              aria-expanded={!!abertos[e.id]}
              onclick={() => (abertos[e.id] = !abertos[e.id])}
            >
              <span class="seta"><Icone nome="chevron" tamanho={16} /></span>
              {#if el}<span class="simbolo" style:color="var(--el-{el})"><Simbolo elemento={el} tamanho={18} /></span>{/if}
              <strong>{e.nome}</strong>
              {#if etiqueta}<small>{etiqueta(e)}</small>{/if}
              {#if orig}<span class="origem" title="Aba: {orig.completo}">{orig.texto}</span>{/if}
              {#if naoOficiais.has(e.fonte[0])}<span class="selo-hb" title="Material não oficial">não oficial</span>{/if}
              {#if jaAdicionados.has(e.id)}
                <span class="na-ficha" title="Já está na ficha"><Icone nome="check" tamanho={14} /></span>
              {/if}
            </button>
            <button
              type="button"
              class="botao-primario adicionar"
              onclick={() => onadicionar(e)}
              aria-label="{verbo} {e.nome}"
              title={verbo === 'Adicionar' ? 'Adicionar à ficha' : verbo}
            >
              {#if verbo === 'Adicionar'}<Icone nome="mais" tamanho={16} />{:else}{verbo}{/if}
            </button>
          </div>
          {#if comDescricoes && descricaoDe(e.id) && editando?.id !== e.id}
            {@const desc = descricaoDe(e.id)}
            {@const curto = trecho(desc)}
            <div class="descricao">
              {#if abertos[e.id]}
                {#each paragrafos(desc) as p, i (i)}<p>{p}</p>{/each}
              {:else}
                <p>{curto.texto}</p>
                {#if curto.cortado || paragrafos(desc).length > 1}
                  <button type="button" class="ler-mais" aria-label="Ler mais sobre {e.nome}" onclick={() => (abertos[e.id] = true)}>Ler mais</button>
                {/if}
              {/if}
            </div>
          {/if}
          {#if editando?.id === e.id}
            <div class="descricao">
              <textarea
                rows="8"
                maxlength={LIMITE_DESCRICAO}
                bind:value={editando.texto}
                aria-label="Descrição de {e.nome}"
                placeholder="Cole aqui o texto do livro. Deixe uma linha em branco entre os parágrafos."
              ></textarea>
              <div class="acoes-edicao">
                <small>Fica salva para todo o grupo.</small>
                <button type="button" onclick={() => (editando = null)} disabled={salvando}>Cancelar</button>
                <button type="button" class="botao-primario" onclick={() => salvarEdicao(e)} disabled={salvando}>
                  {salvando ? 'Salvando…' : 'Salvar descrição'}
                </button>
              </div>
            </div>
          {/if}
          {#if abertos[e.id]}
            <div class="detalhes">
              {@render detalhes(e)}
              <p class="fonte">
                {textoFonte(e.fonte)}
                {#if comDescricoes && editando?.id !== e.id}
                  · <button type="button" class="ler-mais" onclick={() => (editando = { id: e.id, texto: descricaoDe(e.id) })}>
                    {descricaoDe(e.id) ? 'Editar descrição' : 'Escrever descrição'}
                  </button>
                {/if}
              </p>
            </div>
          {/if}
        </li>
      {:else}
        <li class="vazio">{buscando ? 'Nada encontrado em nenhuma aba.' : 'Nada encontrado com esses filtros.'}</li>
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
  .escolha-livros {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    padding: 0 var(--space-3);
  }
  .escolha-livros summary {
    padding: 11px 0;
    font-weight: 600;
    cursor: pointer;
  }
  .escolha-livros summary small {
    margin-left: var(--space-1);
    color: var(--texto-suave);
    font-size: var(--texto-p);
    font-weight: 400;
  }
  .livros {
    padding-bottom: var(--space-3);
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
    color: var(--destaque-forte);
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
  .abas button.sem-resultado {
    color: var(--texto-fraco);
    opacity: 0.6;
  }
  .contagem {
    display: inline-block;
    min-width: 3ch;
    margin-left: var(--space-1);
    padding: 0 var(--space-1);
    border-radius: 999px;
    background: var(--destaque-fundo);
    color: var(--destaque-forte);
    font-size: var(--texto-p);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .sem-resultado .contagem {
    background: none;
    color: var(--texto-fraco);
  }
  .contagem.oculta {
    visibility: hidden;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .simbolo {
    display: inline-grid;
    align-self: center;
    flex: none;
  }
  .chips button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: 2px var(--space-3);
    border-radius: 999px;
    font-size: var(--texto-p);
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    color: var(--texto-suave);
  }
  .chips.inativos button {
    opacity: 0.45;
    cursor: default;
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
    color: var(--destaque-forte);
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
  .origem {
    padding: 0 var(--space-1);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    color: var(--texto-suave);
    font-size: var(--texto-p);
    white-space: nowrap;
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
    /* Com texto ("Escolher"), cresce para ele caber. */
    width: max-content;
    min-width: 32px;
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
  .descricao {
    padding: 0 var(--space-4) var(--space-3) calc(var(--space-4) + 20px);
    color: var(--texto-suave);
    font-size: var(--texto-p);
    line-height: 1.5;
  }
  .descricao p {
    margin: 0 0 var(--space-2);
    white-space: pre-line;
  }
  .descricao textarea {
    width: 100%;
    resize: vertical;
  }
  .ler-mais {
    padding: 0;
    border: none;
    background: none;
    color: var(--destaque-forte);
    font-size: var(--texto-p);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .acoes-edicao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .acoes-edicao small {
    flex: 1;
    color: var(--texto-fraco);
  }
  /* No celular, abas e filtros numa linha que corre para o lado: a lista fica com a tela. */
  @media (max-width: 600px) {
    .abas,
    .chips {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      margin-right: calc(var(--space-4) * -1);
      padding-right: var(--space-4);
    }
    .abas button,
    .chips button {
      flex: none;
      min-height: 40px;
      white-space: nowrap;
    }
    .livro {
      flex: 1 1 45%;
      min-width: 0;
      grid-template-columns: 1fr;
    }
    .livro :global(svg) {
      display: none;
    }
    .adicionar {
      min-width: 44px;
      height: 44px;
    }
    .lista {
      height: auto;
      min-height: 45dvh;
      overflow: visible;
    }
  }
  .vazio {
    padding: var(--space-4);
    text-align: center;
    color: var(--texto-fraco);
    border: none !important;
    background: none !important;
  }
</style>
