<script lang="ts">
  // Janela do mestre para arrumar cenas, mapas, tokens e documentos: pastas, nomes, tamanho dos
  // tokens e apagar, um ou vários de uma vez. Os tokens têm três tipos, cada um com as suas pastas.
  import { contemTexto } from '../lib/agentes'
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { lerPasta, nomeDoTipo, pastaDoTipo, pastaPorExtenso, SEM_TIPO, TIPOS_TOKEN, type TipoPasta, type TipoToken } from '../lib/mesa/biblioteca'
  import type { Guardado, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import ImportarOwlbear from './ImportarOwlbear.svelte'
  import Miniatura from './Miniatura.svelte'
  import TamanhoToken from './TamanhoToken.svelte'

  let {
    sala,
    tipo = $bindable(),
    fechar,
    abrirCena,
    usarMapa,
    porNoMapa,
    mostrar,
  }: {
    sala: SalaMestre
    tipo: TipoPasta | null
    fechar: () => void
    abrirCena: (id: string) => void
    usarMapa: (hash: string) => void
    porNoMapa: (lista: Guardado[]) => void
    mostrar: (hash: string) => void
  } = $props()

  const ABAS = [
    { tipo: 'cena', nome: 'Cenas', um: 'cena' },
    { tipo: 'mapa', nome: 'Mapas', um: 'mapa' },
    { tipo: 'token', nome: 'Tokens', um: 'token' },
    { tipo: 'imagem', nome: 'Documentos', um: 'documento' },
  ] as const
  const NOVA = '\u0000'
  const TIPOS: { id: TipoToken; nome: string }[] = [...TIPOS_TOKEN, { id: '', nome: SEM_TIPO }]

  const aba = $derived(ABAS.find((a) => a.tipo === tipo) ?? ABAS[0])
  /** null = tudo; '' = o que está fora das pastas. Nos tokens, o tipo sozinho mostra tudo o que é dele. */
  let pasta = $state<string | null>(null)
  let busca = $state('')
  let escolhidos = $state.raw<string[]>([])
  let ocupado = $state(false)
  let importando = $state(false)
  let recado = $state<{ texto: string; erro?: boolean } | null>(null)
  let levando = $state.raw<string[]>([])
  /** Pasta embaixo do que está sendo arrastado. */
  let sobre = $state<string | null>(null)

  const todos = $derived(sala.guardados(aba.tipo))
  const pastas = $derived(sala.pastas[aba.tipo])
  const naPasta = $derived(pasta === null ? todos : todos.filter((g) => estaEm(g, pasta!)))
  /** Nome da pasta aberta; vazio se for "Tudo", "Sem pasta" ou um tipo inteiro. */
  const nomeAberta = $derived(pasta === null ? '' : lerPasta(pasta).nome)
  const itens = $derived(busca ? naPasta.filter((g) => contemTexto(g.nome, busca)) : naPasta)
  const marcados = $derived(todos.filter((g) => escolhidos.includes(g.id)))
  const ladoDosMarcados = $derived(marcados.length && marcados.every((g) => g.lado === marcados[0].lado) ? marcados[0].lado : null)

  const estaEm = (g: Guardado, onde: string) => (aba.tipo === 'token' && !lerPasta(onde).nome ? lerPasta(g.pasta).tipo === lerPasta(onde).tipo : g.pasta === onde)
  const rotulo = (onde: string) => pastaPorExtenso(onde) || (aba.tipo === 'token' ? SEM_TIPO : 'Sem pasta')

  $effect(() => sala.pedirMiniaturasDe(itens))

  function irPara(nova: string | null) {
    pasta = nova
    escolhidos = []
    recado = null
  }

  function trocarAba(nova: TipoPasta) {
    tipo = nova
    busca = ''
    irPara(null)
  }

  /** Os avisos do site ficariam atrás desta janela: o erro aparece nela. */
  async function fazer(acao: () => Promise<unknown>) {
    ocupado = true
    recado = null
    try {
      await acao()
    } catch (e) {
      console.warn('Organizar', e)
      recado = { texto: mensagemAmigavel(e), erro: true }
    } finally {
      ocupado = false
    }
  }

  const marcar = (id: string) => (escolhidos = escolhidos.includes(id) ? escolhidos.filter((i) => i !== id) : [...escolhidos, id])
  const quantos = (n: number) => `${n} ${aba.um}${n === 1 ? '' : 's'}`

  async function novaPasta(tipo: TipoToken = ''): Promise<string> {
    const nome = (await perguntar(aba.tipo === 'token' ? `Nome da pasta em ${nomeDoTipo(tipo)}` : 'Nome da pasta', '', { botao: 'Criar' }))?.trim()
    let criada = ''
    if (nome) await fazer(async () => (criada = await sala.criarPasta(aba.tipo, pastaDoTipo(tipo, nome))))
    return criada
  }

  async function criarEAbrir(tipo?: TipoToken) {
    const criada = await novaPasta(tipo)
    if (criada) irPara(criada)
  }

  async function renomearPasta(de: string) {
    const { tipo, nome: atual } = lerPasta(de)
    const nome = (await perguntar('Novo nome da pasta', atual))?.trim()
    if (nome) await fazer(async () => (pasta = await sala.renomearPasta(aba.tipo, de, pastaDoTipo(tipo, nome))))
  }

  /** A pasta vai inteira para outro tipo; se lá já houver uma com o mesmo nome, as duas viram uma. */
  async function mudarTipo(e: Event & { currentTarget: HTMLSelectElement }, de: string) {
    const para = e.currentTarget.value as TipoToken
    await fazer(async () => (pasta = await sala.renomearPasta('token', de, pastaDoTipo(para, lerPasta(de).nome))))
    if (!recado) recado = { texto: `Pasta em "${nomeDoTipo(para)}".` }
  }

  async function apagarPasta(nome: string) {
    const dentro = todos.filter((g) => g.pasta === nome).length
    if (dentro && !(await confirmar(`Apagar a pasta "${lerPasta(nome).nome}"? Nada do que está nela é apagado: ${dentro === 1 ? 'fica' : 'ficam'} em "${rotulo(pastaDoTipo(lerPasta(nome).tipo))}" ${quantos(dentro)}.`, { botao: 'Apagar pasta' }))) return
    await fazer(() => sala.apagarPasta(aba.tipo, nome))
    irPara(aba.tipo === 'token' ? pastaDoTipo(lerPasta(nome).tipo) : null)
  }

  async function levar(ids: string[], destino: string) {
    await fazer(() => sala.porNaPasta(aba.tipo, ids, destino))
    if (recado) return
    recado = { texto: `${quantos(ids.length)} em "${rotulo(destino)}".` }
    escolhidos = []
  }

  async function moverPara(e: Event & { currentTarget: HTMLSelectElement }) {
    const campo = e.currentTarget
    const ids = escolhidos
    let destino = campo.value.slice(1)
    campo.value = ''
    if (destino.startsWith(NOVA) && !(destino = await novaPasta(destino.slice(1) as TipoToken))) return
    await levar(ids, destino)
  }

  async function renomear(g: Guardado) {
    const nome = (await perguntar(`Novo nome ${aba.tipo === 'cena' ? 'da cena' : `do ${aba.um}`}`, g.nome))?.trim()
    if (nome) await fazer(() => (aba.tipo === 'cena' ? sala.renomearCena(g.id, nome) : sala.renomearItem(g.id, nome)))
  }

  async function apagar(lista: Guardado[]) {
    const oque = lista.length === 1 ? `"${lista[0].nome || 'Sem nome'}"` : quantos(lista.length)
    const nota = aba.tipo !== 'cena' ? '' : lista.some((g) => sala.cenasNoAr.includes(g.id)) ? ' Os mapas e as figuras continuam guardados. Os jogadores que estão nela vão para outra cena.' : ' Os mapas e as figuras continuam guardados.'
    if (!(await confirmar(`Apagar ${oque}?${nota}`, { botao: 'Apagar', perigo: true }))) return
    await fazer(async () => {
      const falhas: { g: Guardado; e: unknown }[] = []
      for (const g of lista) {
        try {
          await (aba.tipo === 'cena' ? sala.apagarCena(g.id) : g.modelo ? sala.apagarModelo(g.id) : sala.apagarDaBiblioteca(g.id))
        } catch (e) {
          falhas.push({ g, e })
        }
      }
      escolhidos = falhas.map((f) => f.g.id)
      if (!falhas.length) return
      if (lista.length === 1) throw falhas[0].e
      throw new Error(`Não foi possível apagar ${quantos(falhas.length)}. "${falhas[0].g.nome}": ${mensagemAmigavel(falhas[0].e)}`)
    })
  }

  async function abrirArquivos(e: Event & { currentTarget: HTMLInputElement }) {
    const lista = [...(e.currentTarget.files ?? [])]
    e.currentTarget.value = ''
    const { tipo } = aba
    if (!lista.length || tipo === 'cena') return
    const novos: string[] = []
    await fazer(async () => {
      for (const f of lista) {
        const nome = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
        novos.push((await sala.guardarNaBiblioteca(f, nome, tipo, { pasta: pasta || undefined, abrir: false })).hash)
      }
    })
    // Já escolhidos: o próximo passo costuma ser dar o tamanho ou guardar numa pasta.
    escolhidos = [...new Set(novos)]
    busca = ''
  }

  async function novaCena() {
    const nome = (await perguntar('Nome da cena', `Cena ${sala.cenas.length + 1}`, { botao: 'Criar' }))?.trim()
    if (!nome) return
    const onde = pasta
    await fazer(async () => {
      await sala.criarCena(nome)
      if (onde) await sala.porNaPasta('cena', [sala.cenaId], onde)
    })
  }

  async function criarCenas(lista: Guardado[]) {
    await fazer(async () => {
      const n = (await sala.criarCenasDosMapas(lista.map((g) => g.id))).length
      recado = { texto: `${n === 1 ? 'Cena criada' : `${n} cenas criadas`}. Só você vê, até mostrar aos jogadores.` }
      escolhidos = []
    })
  }

  function usar(g: Guardado) {
    if (ocupado) return
    if (aba.tipo === 'cena') abrirCena(g.id)
    else if (aba.tipo === 'mapa') usarMapa(g.id)
    else if (aba.tipo === 'token') porNoMapa([g])
    else mostrar(g.id)
  }

  function soltar(e: DragEvent, destino: string) {
    if (!levando.length) return
    e.preventDefault()
    levar(levando, destino)
    levando = []
    sobre = null
  }
</script>

{#snippet botaoPasta(nome: string, valor: string | null, n: number, jeito = '')}
  <button
    class="pasta {jeito}"
    class:sobre={levando.length && valor !== null && sobre === valor}
    aria-pressed={pasta === valor}
    onclick={() => irPara(valor)}
    ondragover={(e) => {
      if (!levando.length || valor === null) return
      e.preventDefault()
      sobre = valor
    }}
    ondragleave={() => sobre === valor && (sobre = null)}
    ondrop={(e) => valor !== null && soltar(e, valor)}
  >
    {#if valor && lerPasta(valor).nome}<Icone nome="dossie" tamanho={16} />{/if}<span>{nome}</span> <small>{n}</small>
  </button>
{/snippet}

<Modal aberto titulo="Organizar" onfechar={fechar} largura="1000px" {rodape}>
  <div class="tudo">
    <div class="topo">
      <div class="abas" role="group" aria-label="O que organizar">
        {#each ABAS as a (a.tipo)}<button aria-pressed={a.tipo === aba.tipo} onclick={() => trocarAba(a.tipo)} disabled={ocupado}>{a.nome}</button>{/each}
      </div>
      <input type="search" bind:value={busca} placeholder="Buscar {aba.um}" aria-label="Buscar {aba.um}" />
      {#if aba.tipo === 'cena'}
        <button class="botao-primario" onclick={novaCena} disabled={ocupado}><Icone nome="mais" tamanho={16} /> Nova cena</button>
      {:else}
        <label class="abrir botao-primario">
          <Icone nome="subir" tamanho={16} /> Abrir {aba.nome.toLowerCase()}
          <input class="sr-only" type="file" multiple accept={aba.tipo === 'token' ? 'image/*' : 'image/*,video/mp4,video/webm'} onchange={abrirArquivos} disabled={ocupado} aria-label="Abrir imagens de {aba.nome.toLowerCase()}" />
        </label>
      {/if}
      <button onclick={() => (importando = true)} disabled={ocupado}><Icone nome="baixar" tamanho={16} /> Importar do Owlbear</button>
    </div>

    <nav class="pastas" aria-label="Pastas">
      {@render botaoPasta('Tudo', null, todos.length)}
      {#if aba.tipo === 'token'}
        {#each TIPOS as t (t.id)}
          {@const valor = pastaDoTipo(t.id)}
          {@const aqui = pasta !== null && lerPasta(pasta).tipo === t.id}
          <div class="tipo" class:aqui>
            {@render botaoPasta(t.nome, valor, todos.filter((g) => estaEm(g, valor)).length, 'nome-tipo')}
            <button class="botao-icone mais" onclick={() => criarEAbrir(t.id)} disabled={ocupado} aria-label="Nova pasta em {t.nome}" title="Nova pasta em {t.nome}"><Icone nome="mais" tamanho={16} /></button>
          </div>
          {#each pastas.filter((p) => lerPasta(p).tipo === t.id) as p (p)}{@render botaoPasta(lerPasta(p).nome, p, todos.filter((g) => g.pasta === p).length, aqui ? 'dentro' : 'dentro longe')}{/each}
        {/each}
      {:else}
        {#each pastas as p (p)}{@render botaoPasta(p, p, todos.filter((g) => g.pasta === p).length)}{/each}
        {#if pastas.length}{@render botaoPasta('Sem pasta', '', todos.filter((g) => !g.pasta).length)}{/if}
        <button class="pasta nova" disabled={ocupado} onclick={() => criarEAbrir()}><Icone nome="mais" tamanho={16} /><span>Nova pasta</span></button>
      {/if}
    </nav>

    <section class="itens" aria-label={pasta === null ? aba.nome : rotulo(pasta)}>
      {#if nomeAberta || itens.length > 1}
        <div class="titulo">
          <strong>{pasta === null ? 'Tudo' : rotulo(pasta)}</strong>
          {#if pasta && nomeAberta}
            {@const p = pasta}
            <button onclick={() => renomearPasta(p)} disabled={ocupado}>Renomear pasta</button>
            <button onclick={() => apagarPasta(p)} disabled={ocupado}>Apagar pasta</button>
            {#if aba.tipo === 'token'}
              <label class="campo">Tipo <select value={lerPasta(p).tipo} onchange={(e) => mudarTipo(e, p)} disabled={ocupado} aria-label="Tipo da pasta">{#each TIPOS as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}</select></label>
            {/if}
          {/if}
          {#if itens.length > 1}
            {@const cheio = itens.every((g) => escolhidos.includes(g.id))}
            <button class="fim" onclick={() => (escolhidos = cheio ? [] : itens.map((g) => g.id))}>{cheio ? 'Limpar escolha' : 'Escolher todos'}</button>
          {/if}
        </div>
      {/if}
      {#if itens.length}
        <ul>
          {#each itens as g (g.id)}
            {@const onde = pasta === null ? pastaPorExtenso(g.pasta) : nomeAberta ? '' : lerPasta(g.pasta).nome}
            <li
              class:marcado={escolhidos.includes(g.id)}
              draggable="true"
              ondragstart={(e) => {
                levando = escolhidos.includes(g.id) ? escolhidos : [g.id]
                e.dataTransfer?.setData('text/plain', g.nome)
              }}
              ondragend={() => {
                levando = []
                sobre = null
              }}
            >
              <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
              <label ondblclick={() => usar(g)}>
                <input class="sr-only" type="checkbox" checked={escolhidos.includes(g.id)} onchange={() => marcar(g.id)} aria-label={g.nome || 'Sem nome'} />
                <span class="mini"><Miniatura {sala} item={g} inteira={aba.tipo === 'token'} />{#if escolhidos.includes(g.id)}<span class="certo"><Icone nome="check" tamanho={16} /></span>{/if}</span>
                <span class="nome" title={g.nome}>{g.nome || 'Sem nome'}</span>
                {#if aba.tipo === 'cena' && sala.cenasNoAr.includes(g.id)}<small class="aqui">Jogadores aqui</small>
                {:else if aba.tipo === 'cena' && g.id === sala.cenaId}<small>Aberta para você</small>
                {:else if g.modelo}<small>{g.modelo.criatura ? 'Criatura' : 'Modelo'}{g.modelo.pv ? `, ${g.modelo.pv.max} PV` : ''}</small>
                {/if}
                {#if onde}<small>{onde}</small>{/if}
              </label>
              {#if aba.tipo === 'token'}
                <TamanhoToken valor={g.lado} rotulo="Tamanho de {g.nome || 'token sem nome'} ao entrar no mapa" desligado={ocupado} mudar={(n) => fazer(() => sala.mudarLado([g.id], n))} />
              {/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="vazio">
          {#if busca}Nada com esse nome{pasta === null ? '' : ' nesta pasta'}.
          {:else if nomeAberta}Pasta vazia. Arraste para cá ou use "Mover para".
          {:else if pasta !== null && aba.tipo === 'token'}Nada em {rotulo(pasta)}. Abra tokens aqui, arraste para cá ou use "Mover para".
          {:else if aba.tipo === 'token'}Nenhum token guardado. Abra as imagens e dê o tamanho de cada um antes de adicionar ao mapa.
          {:else if aba.tipo === 'mapa'}Nenhum mapa guardado. Dá para abrir vários de uma vez.
          {:else if aba.tipo === 'imagem'}Nenhum documento guardado. Servem pistas, fotos, cartas e vídeos curtos.
          {:else}Todas as cenas estão em pastas.{/if}
        </p>
      {/if}
    </section>
  </div>
</Modal>

{#if importando}<ImportarOwlbear {sala} fechar={() => (importando = false)} />{/if}

{#snippet rodape()}
  <div class="acoes" role="group" aria-label="Com os escolhidos">
    {#if recado}<p class:erro={recado.erro} role={recado.erro ? 'alert' : 'status'}>{recado.texto}</p>{/if}
    {#if marcados.length}
      {@const unico = marcados.length === 1 ? marcados[0] : null}
      <strong>{quantos(marcados.length)}</strong>
      {#if aba.tipo === 'token'}
        <span class="campo">Tamanho <TamanhoToken valor={ladoDosMarcados} rotulo="Tamanho dos escolhidos ao entrar no mapa" desligado={ocupado} mudar={(n) => fazer(() => sala.mudarLado(escolhidos, n))} /></span>
      {/if}
      <select value="" onchange={moverPara} disabled={ocupado} aria-label="Mover os escolhidos para uma pasta">
        <option value="" disabled>Mover para…</option>
        <!-- O sinal na frente separa "Sem pasta" de nada escolhido. -->
        {#if aba.tipo === 'token'}
          {#each TIPOS as t (t.id)}
            <optgroup label={t.nome}>
              <option value="/{pastaDoTipo(t.id)}">{t.nome}, sem pasta</option>
              {#each pastas.filter((p) => lerPasta(p).tipo === t.id) as p (p)}<option value="/{p}">{lerPasta(p).nome}</option>{/each}
              <option value="/{NOVA}{t.id}">Nova pasta em {t.nome}…</option>
            </optgroup>
          {/each}
        {:else}
          {#each pastas as p (p)}<option value="/{p}">{p}</option>{/each}
          {#if marcados.some((g) => g.pasta)}<option value="/">Sem pasta</option>{/if}
          <option value="/{NOVA}">Nova pasta…</option>
        {/if}
      </select>
      {#if unico}<button onclick={() => renomear(unico)} disabled={ocupado}>Renomear</button>{/if}
      <button class="botao-perigo" onclick={() => apagar(marcados)} disabled={ocupado}>Apagar</button>
      {#if aba.tipo === 'mapa'}
        <button class:botao-primario={!unico} onclick={() => criarCenas(marcados)} disabled={ocupado}>{unico ? 'Criar cena com ele' : 'Criar uma cena para cada'}</button>
        {#if unico}<button class="botao-primario" onclick={() => usarMapa(unico.id)} disabled={ocupado}>Usar na cena aberta</button>{/if}
      {:else if aba.tipo === 'token'}
        <button class="botao-primario" onclick={() => porNoMapa(marcados)} disabled={ocupado}>Adicionar ao mapa</button>
      {:else if aba.tipo === 'imagem'}
        {#if unico}<button class="botao-primario" onclick={() => mostrar(unico.id)} disabled={ocupado}>Mostrar a todos</button>{/if}
      {:else if unico}
        <button class="botao-primario" onclick={() => abrirCena(unico.id)} disabled={ocupado}>Abrir</button>
      {/if}
    {:else if !recado}
      <p>Escolha um ou mais para mover, {aba.tipo === 'token' ? 'mudar o tamanho' : 'renomear'} ou apagar.</p>
    {/if}
  </div>
{/snippet}

<style>
  .tudo {
    display: grid;
    grid-template: auto minmax(0, 1fr) / 200px minmax(0, 1fr);
    gap: var(--space-3) var(--space-4);
    height: min(560px, calc(100dvh - 210px));
  }
  .topo {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .topo input[type='search'] {
    flex: 1 1 140px;
  }
  .topo > button,
  .abrir {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .abrir {
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    cursor: pointer;
  }
  .abrir:focus-within,
  li label:focus-within .mini {
    outline: 2px solid var(--acento-3);
    outline-offset: 1px;
  }
  .abas {
    display: flex;
  }
  .abas button[aria-pressed='true'],
  .pasta[aria-pressed='true'] {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
    color: var(--destaque-forte);
  }
  .pastas {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    overflow-y: auto;
  }
  .pasta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex: none;
    border-color: transparent;
    background: transparent;
    text-align: left;
  }
  .pasta span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pasta:hover:not(:disabled) {
    background: var(--bg-hover);
  }
  .pasta.sobre {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  .tipo {
    display: flex;
    flex: none;
    align-items: center;
  }
  .nome-tipo {
    flex: 1;
    min-width: 0;
    font-weight: 600;
  }
  .dentro {
    margin-left: var(--space-3);
  }
  .nova {
    color: var(--texto-suave);
  }
  small {
    color: var(--texto-suave);
  }
  .itens {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 0;
    overflow-y: auto;
    padding: 2px;
  }
  .titulo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .titulo strong {
    overflow-wrap: anywhere;
  }
  .fim {
    margin-left: auto;
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
    align-items: start;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  li.marcado {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  li label {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    cursor: pointer;
    user-select: none;
  }
  .mini {
    position: relative;
    display: grid;
    grid-template: 100% / 100%;
    place-items: center;
    height: 84px;
    border-radius: var(--raio-p);
    background: var(--bg-hover);
    color: var(--texto-fraco);
    overflow: hidden;
  }
  .certo {
    position: absolute;
    top: 4px;
    right: 4px;
    display: grid;
    padding: 2px;
    border-radius: var(--raio-p);
    background: var(--destaque);
    color: var(--sobre-destaque);
  }
  .nome {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .aqui {
    color: var(--destaque-forte);
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  .vazio {
    padding: var(--space-5) var(--space-3);
    text-align: center;
  }
  .acoes {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    min-height: 36px;
  }
  .acoes p {
    flex: 1 1 100%;
  }
  .acoes strong {
    margin-right: auto;
  }
  .campo {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .erro {
    color: var(--perigo);
  }
  @media (pointer: coarse) {
    .tudo :global(:is(button, select, input:not(.sr-only))),
    .abrir,
    .acoes :global(:is(button, select)) {
      min-height: 40px;
    }
  }
  @media (max-width: 700px) {
    .tudo {
      grid-template: auto auto minmax(0, 1fr) / minmax(0, 1fr);
      height: calc(100dvh - 260px);
    }
    .pastas {
      flex-direction: row;
      overflow: auto hidden;
    }
    .pasta {
      max-width: 180px;
      border-color: var(--borda);
    }
    /* Numa linha só: aparecem as pastas do tipo aberto. */
    .longe,
    .tipo:not(.aqui) .mais {
      display: none;
    }
    .dentro {
      margin-left: 0;
    }
    ul {
      grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    }
  }
</style>
