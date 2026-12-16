<script lang="ts">
  import { onMount } from 'svelte'
  import type { Agente } from '../lib/esquema'
  import {
    apagarAgente,
    armazenamentoLocal,
    listarAgentes,
    obterAgente,
    salvarAgente,
  } from '../lib/armazenamento'
  import { armazenamentoNuvemDaConta, conta, usuarioAcesso } from '../lib/conta.svelte'
  import { planejarSincronizacao, type PlanoSincronizacao } from '../lib/sincronizacao'
  import { podeAdministrar, podeEditar } from '../lib/acesso'
  import { metaDoAgente } from '../lib/nuvemMapeamento'
  import { contemTexto, criarAgente, ordenarPorNome } from '../lib/agentes'
  import {
    baixarArquivo,
    copiarAgente,
    gerarJsonExportacao,
    lerJson,
    nomeArquivoExportacao,
    type ErroImportacao,
  } from '../lib/importacao'
  import { avisar, irPara } from '../lib/estado.svelte'
  import { reduzirSeGrande } from '../lib/imagens'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'

  let agentes = $state<Agente[]>([])
  let carregando = $state(true)
  let busca = $state('')
  let entradaArquivo: HTMLInputElement | undefined = $state()

  const visiveis = $derived(
    ordenarPorNome(
      agentes.filter((a) => contemTexto(`${a.info.name} ${a.info.class} ${a.info.player}`, busca)),
      (a) => a.info.name,
    ),
  )

  const formatoData = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })

  const naNuvem = $derived(conta.modo === 'nuvem')

  async function recarregar() {
    try {
      agentes = await listarAgentes()
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo: 'Não foi possível carregar as fichas', texto: String(e) })
    }
    carregando = false
  }

  /** Na nuvem, a lista vem sem as imagens (só a foto): exportar e duplicar buscam a ficha completa. */
  async function completo(agente: Agente): Promise<Agente> {
    if (!naNuvem) return $state.snapshot(agente) as Agente
    return (await obterAgente(agente.id)) ?? ($state.snapshot(agente) as Agente)
  }

  function ehMinha(agente: Agente) {
    return !naNuvem || podeAdministrar(metaDoAgente(agente), usuarioAcesso())
  }

  async function tentar(titulo: string, acao: () => Promise<void>) {
    try {
      await acao()
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo, texto: String(e) })
    }
  }

  onMount(recarregar)

  async function novo() {
    await tentar('Não foi possível criar a ficha', async () => {
      const agente = criarAgente()
      await salvarAgente(agente)
      irPara({ pagina: 'ficha', id: agente.id })
    })
  }

  async function duplicar(agente: Agente) {
    await tentar('Não foi possível duplicar', async () => {
      await salvarAgente(copiarAgente(await completo(agente)))
      await recarregar()
    })
  }

  async function apagar(agente: Agente) {
    const nome = agente.info.name || 'Agente sem nome'
    if (!confirm(`Apagar "${nome}"? Isso não pode ser desfeito.\nDica: exporte o JSON antes, se quiser guardar uma cópia.`)) return
    await tentar('Não foi possível apagar', async () => {
      await apagarAgente(agente.id)
      await recarregar()
    })
  }

  async function exportar(lista: Agente[]) {
    if (!lista.length) return
    await tentar('Não foi possível exportar', async () => {
      const dados: Agente[] = []
      for (const a of lista) dados.push(await completo(a))
      baixarArquivo(nomeArquivoExportacao(dados), gerarJsonExportacao(dados))
    })
  }

  // ---------- Importação ----------

  type Acao = 'novo' | 'copia' | 'substituir' | 'ignorar'
  interface Pendente {
    agente: Agente
    conflito: Agente | null
    repetido: boolean
    acao: Acao
    avisos: string[]
  }

  /** Reduz fotos e imagens embutidas grandes, para a ficha não pesar no navegador. */
  async function reduzirImagensDoAgente(agente: Agente) {
    agente.info.photoUrl = await reduzirSeGrande(agente.info.photoUrl, 320)
    for (const h of agente.abilities) h.image = await reduzirSeGrande(h.image, 160)
    for (const i of agente.inventory.items) i.image = await reduzirSeGrande(i.image, 160)
  }

  let importacao = $state<{
    aberta: boolean
    titulo: string
    pendentes: Pendente[]
    erros: ErroImportacao[]
  }>({
    aberta: false,
    titulo: 'Importar agentes',
    pendentes: [],
    erros: [],
  })

  function montarPendentes(lista: { agente: Agente; avisos: string[] }[]): Pendente[] {
    const existentes = new Map(agentes.map((a) => [a.id, a]))
    const vistos = new Set<string>()
    return lista.map(({ agente, avisos }) => {
      const conflito = existentes.get(agente.id) ?? null
      const repetido = vistos.has(agente.id)
      vistos.add(agente.id)
      return { agente, conflito, repetido, acao: conflito || repetido ? 'copia' : 'novo', avisos }
    })
  }

  // ---------- Cópia em bloco entre navegador e nuvem (com confirmação) ----------

  type Direcao = 'baixar' | 'enviar'
  let copia = $state<{
    aberta: boolean
    direcao: Direcao
    preparando: boolean
    executando: boolean
    plano: PlanoSincronizacao | null
    semPermissao: Agente[]
  }>({ aberta: false, direcao: 'baixar', preparando: false, executando: false, plano: null, semPermissao: [] })

  const nomes = (lista: Agente[]) => lista.map((a) => a.info.name || 'Agente sem nome').join(', ')

  /** Monta o plano e abre a tela "Você tem certeza?"; nada é gravado até confirmar. */
  async function prepararCopia(direcao: Direcao) {
    copia = { aberta: false, direcao, preparando: true, executando: false, plano: null, semPermissao: [] }
    await tentar('Não foi possível comparar as fichas', async () => {
      const nuvem = await armazenamentoNuvemDaConta()
      const naNuvemResumo = await nuvem.listar()
      const locais = await armazenamentoLocal.listar()
      if (direcao === 'baixar') {
        copia.plano = planejarSincronizacao(naNuvemResumo, locais)
      } else {
        // Na nuvem, só entra o que eu posso gravar: fichas novas (ficam minhas) ou que posso editar.
        const porId = new Map(naNuvemResumo.map((a) => [a.id, a]))
        const u = usuarioAcesso()
        const permitidas: Agente[] = []
        for (const a of locais) {
          const remota = porId.get(a.id)
          if (remota && !podeEditar(metaDoAgente(remota), u)) copia.semPermissao.push(a)
          else permitidas.push(a)
        }
        copia.plano = planejarSincronizacao(permitidas, naNuvemResumo)
      }
      copia.aberta = true
    })
    copia.preparando = false
  }

  async function executarCopia() {
    const plano = copia.plano
    if (!plano) return
    copia.executando = true
    const falhas: string[] = []
    try {
      const nuvem = await armazenamentoNuvemDaConta()
      for (const a of plano.gravar) {
        try {
          if (copia.direcao === 'baixar') {
            // A lista da nuvem vem sem as imagens: busca a ficha completa antes de guardar.
            await armazenamentoLocal.salvar((await nuvem.obter(a.id)) ?? (a as Agente))
          } else {
            const agente = $state.snapshot(a) as Agente
            await reduzirImagensDoAgente(agente)
            await nuvem.salvar(agente)
          }
        } catch (e) {
          console.error(e)
          falhas.push(`${a.info.name || 'Agente sem nome'}: ${e instanceof Error ? e.message : String(e)}`)
        }
      }
    } catch (e) {
      falhas.push(String(e))
    }
    const total = plano.gravar.length - falhas.length
    copia.aberta = false
    copia.executando = false
    await recarregar()
    avisar({
      tipo: 'info',
      titulo: copia.direcao === 'baixar' ? 'Navegador atualizado com a nuvem' : 'Fichas enviadas para a nuvem',
      texto: `${total} ficha(s) gravada(s).`,
    })
    if (falhas.length) avisar({ tipo: 'erro', titulo: 'Algumas fichas não foram gravadas', texto: falhas.join('\n') }, 12000)
  }

  async function lerArquivos(arquivos: FileList | null) {
    if (!arquivos?.length) return
    const lidos: { agente: Agente; avisos: string[] }[] = []
    const erros: ErroImportacao[] = []

    for (const arquivo of arquivos) {
      const r = lerJson(await arquivo.text(), arquivo.name)
      erros.push(...r.erros)
      for (const agente of r.agentes) {
        await reduzirImagensDoAgente(agente)
        lidos.push({ agente, avisos: r.avisos.filter((a) => a.id === agente.id).flatMap((a) => a.mensagens) })
      }
    }
    importacao = { aberta: true, titulo: 'Importar agentes', pendentes: montarPendentes(lidos), erros }
    if (entradaArquivo) entradaArquivo.value = ''
  }

  async function confirmarImportacao() {
    let total = 0
    const falhas: string[] = []
    for (const p of importacao.pendentes) {
      if (p.acao === 'ignorar') continue
      const agente = $state.snapshot(p.agente) as Agente
      try {
        await salvarAgente(p.acao === 'copia' ? copiarAgente(agente, ' (importado)') : agente)
        total++
      } catch (e) {
        console.error(e)
        falhas.push(`${agente.info.name || 'Agente sem nome'}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    importacao.aberta = false
    await recarregar()
    if (total) avisar({ tipo: 'info', titulo: 'Importação concluída', texto: `${total} agente(s) importado(s).` })
    if (falhas.length) avisar({ tipo: 'erro', titulo: 'Algumas fichas não foram salvas', texto: falhas.join('\n') }, 12000)
  }

  const totalAImportar = $derived(importacao.pendentes.filter((p) => p.acao !== 'ignorar').length)
</script>

<section class="cabecalho">
  <div>
    <h1>Agentes</h1>
    <p class="sub">
      {agentes.length}
      {agentes.length === 1 ? 'ficha' : 'fichas'}
      {naNuvem ? 'na nuvem (suas e as visíveis do grupo)' : agentes.length === 1 ? 'salva neste navegador' : 'salvas neste navegador'}
    </p>
  </div>
  <div class="acoes">
    <button class="botao-primario" onclick={novo}><Icone nome="mais" tamanho={16} /> Novo agente</button>
    <button onclick={() => entradaArquivo?.click()}><Icone nome="subir" tamanho={16} /> Importar JSON</button>
    {#if !naNuvem && conta.usuario && conta.permitido}
      <button
        onclick={() => prepararCopia('baixar')}
        disabled={copia.preparando}
        title="Copia para este navegador as fichas da nuvem (pede confirmação antes)"
      >
        <Icone nome="baixar" tamanho={16} />
        {copia.preparando ? 'Comparando…' : 'Atualizar com a nuvem'}
      </button>
    {/if}
    {#if naNuvem}
      <button
        onclick={() => prepararCopia('enviar')}
        disabled={copia.preparando}
        title="Copia as fichas guardadas neste navegador para a sua conta (pede confirmação antes)"
      >
        <Icone nome="subir" tamanho={16} />
        {copia.preparando ? 'Comparando…' : 'Enviar fichas deste navegador'}
      </button>
    {/if}
    <button onclick={() => exportar(agentes)} disabled={!agentes.length}>
      <Icone nome="baixar" tamanho={16} /> Exportar todos
    </button>
    <input
      bind:this={entradaArquivo}
      class="sr-only"
      type="file"
      accept=".json,application/json"
      multiple
      onchange={(e) => lerArquivos(e.currentTarget.files)}
    />
  </div>
</section>

{#if agentes.length}
  <input class="busca" type="search" placeholder="Buscar por nome, classe ou jogador" bind:value={busca} />
{/if}

{#if carregando}
  <p class="vazio">Carregando…</p>
{:else if !agentes.length}
  <div class="vazio painel">
    <p>Nenhum agente ainda.</p>
    <p>Crie uma ficha nova ou importe um arquivo JSON exportado.</p>
  </div>
{:else}
  <ul class="grade">
    {#each visiveis as agente (agente.id)}
      <li class="cartao">
        <div class="foto">
          {#if agente.info.photoUrl}
            <img src={agente.info.photoUrl} alt="" />
          {:else}
            <span>{(agente.info.name || '?').slice(0, 1).toUpperCase()}</span>
          {/if}
        </div>
        <div class="info">
          <h2>{agente.info.name || 'Agente sem nome'}</h2>
          <p>{agente.info.class || agente.info.classCalc} · NEX {agente.nex}%</p>
          <p class="data">Registrado em {formatoData.format(new Date(agente.createdAt))}</p>
          {#if naNuvem && !ehMinha(agente)}<p class="dono">Ficha de outra pessoa do grupo</p>{/if}
          {#if naNuvem && agente.sharing.private}<p class="dono">Privada</p>{/if}
        </div>
        <div class="botoes">
          <a class="botao-primario acessar" href="#/agente/{encodeURIComponent(agente.id)}">Acessar ficha</a>
          <button class="botao-icone" title="Exportar JSON" onclick={() => exportar([agente])}>
            <Icone nome="baixar" />
          </button>
          <button class="botao-icone" title="Duplicar" onclick={() => duplicar(agente)}>
            <Icone nome="copiar" />
          </button>
          {#if ehMinha(agente)}
            <button class="botao-icone botao-perigo" title="Apagar" onclick={() => apagar(agente)}>
              <Icone nome="lixeira" />
            </button>
          {/if}
        </div>
      </li>
    {:else}
      <li class="vazio">Nenhum agente encontrado para "{busca}".</li>
    {/each}
  </ul>
{/if}

<Modal
  aberto={copia.aberta}
  titulo="Você tem certeza?"
  largura="520px"
  onfechar={() => !copia.executando && (copia.aberta = false)}
>
  {#if copia.plano}
    {@const p = copia.plano}
    <p class="explica">
      {#if copia.direcao === 'baixar'}
        As fichas que você vê na nuvem vão ser copiadas para <strong>este navegador</strong>. Nada muda na nuvem.
      {:else}
        As fichas deste navegador vão ser copiadas para a <strong>nuvem</strong>, na sua conta. Elas continuam também
        neste navegador.
      {/if}
    </p>
    <ul class="plano">
      {#if p.novas}
        <li>
          <strong>{p.novas}</strong>
          {copia.direcao === 'baixar' ? 'ficha(s) nova(s) entram neste navegador.' : 'ficha(s) nova(s) entram na nuvem, como suas.'}
        </li>
      {/if}
      {#if p.substituidas}
        <li class="atencao">
          <strong>{p.substituidas}</strong>
          {copia.direcao === 'baixar'
            ? 'ficha(s) deste navegador serão substituídas pela versão da nuvem, que é mais nova:'
            : 'ficha(s) da nuvem serão substituídas pela versão deste navegador, que é mais nova:'}
          {nomes(p.listaSubstituidas)}.
        </li>
      {/if}
      {#if p.iguais}<li><strong>{p.iguais}</strong> já estão em dia (nada muda).</li>{/if}
      {#if p.destinoMaisNovo.length}
        <li>
          Ficam como estão, porque a versão {copia.direcao === 'baixar' ? 'deste navegador' : 'da nuvem'} foi alterada
          depois: {nomes(p.destinoMaisNovo)}.
        </li>
      {/if}
      {#if copia.semPermissao.length}
        <li>Não serão enviadas (fichas de outra pessoa que você não pode editar): {nomes(copia.semPermissao)}.</li>
      {/if}
      <li class="fraco">
        Fichas que só existem {copia.direcao === 'baixar' ? 'neste navegador' : 'na nuvem'} não são tocadas.
      </li>
    </ul>
    {#if !p.gravar.length}<p class="explica">Não há nada para gravar.</p>{/if}
  {/if}
  {#snippet rodape()}
    <button onclick={() => (copia.aberta = false)} disabled={copia.executando}>Cancelar</button>
    <button class="botao-primario" onclick={executarCopia} disabled={copia.executando || !copia.plano?.gravar.length}>
      {#if copia.executando}Gravando…{:else if copia.direcao === 'baixar'}Sim, atualizar este navegador{:else}Sim, enviar para a nuvem{/if}
    </button>
  {/snippet}
</Modal>

<Modal aberto={importacao.aberta} titulo={importacao.titulo} onfechar={() => (importacao.aberta = false)}>
  {#if importacao.pendentes.length}
    <h3 class="titulo-secao">Prontos para importar</h3>
    <ul class="importados">
      {#each importacao.pendentes as p, i (i)}
        <li>
          <div>
            <strong>{p.agente.info.name || 'Agente sem nome'}</strong>
            <small>{p.agente.info.class || p.agente.info.classCalc} · NEX {p.agente.nex}%</small>
            {#if p.repetido && !p.conflito}
              <small class="alerta">Mesmo id de outro agente deste arquivo</small>
            {/if}
            {#if p.conflito}
              <small class="alerta">Já existe uma ficha com este id: "{p.conflito.info.name || 'sem nome'}"</small>
            {/if}
            {#each p.avisos as aviso, j (j)}<small class="observacao">{aviso}</small>{/each}
          </div>
          <select bind:value={p.acao} aria-label="O que fazer com este agente">
            {#if !p.conflito && !p.repetido}<option value="novo">Importar</option>{/if}
            <option value="copia">Importar como cópia</option>
            {#if p.conflito}<option value="substituir">Substituir a existente</option>{/if}
            <option value="ignorar">Não importar</option>
          </select>
        </li>
      {/each}
    </ul>
  {/if}

  {#if importacao.erros.length}
    <h3 class="titulo-secao erros-titulo">Com problemas</h3>
    <ul class="erros">
      {#each importacao.erros as erro, i (i)}
        <li>
          <strong>{erro.mensagem}</strong>
          <small>Arquivo: {erro.origem}</small>
          {#if erro.detalhes.length}
            <ul>
              {#each erro.detalhes.slice(0, 8) as d, j (j)}<li>{d}</li>{/each}
              {#if erro.detalhes.length > 8}<li>… e mais {erro.detalhes.length - 8} problema(s).</li>{/if}
            </ul>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#snippet rodape()}
    <button onclick={() => (importacao.aberta = false)}>Cancelar</button>
    <button class="botao-primario" onclick={confirmarImportacao} disabled={!totalAImportar}>
      Importar {totalAImportar || ''}
    </button>
  {/snippet}
</Modal>

<style>
  .cabecalho {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  h1 {
    font-size: 24px;
  }
  .sub {
    color: var(--texto-fraco);
    margin: var(--space-1) 0 0;
  }
  .acoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .acoes button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
  }
  .busca {
    width: 100%;
    max-width: 420px;
    margin-bottom: var(--space-4);
    padding: var(--space-2) var(--space-3);
  }
  .grade {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--space-3);
  }
  .grade > .vazio {
    grid-column: 1 / -1;
  }
  .cartao {
    display: grid;
    grid-template-columns: 64px 1fr;
    gap: var(--space-3);
    background: var(--bg-elevado);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    padding: var(--space-3);
  }
  .foto {
    width: 64px;
    height: 64px;
    border-radius: var(--raio);
    background: var(--bg-campo);
    border: 1px solid var(--borda);
    display: grid;
    place-items: center;
    overflow: hidden;
    font-size: 26px;
    font-weight: 700;
    color: var(--destaque);
  }
  .foto img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .info h2 {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  .info p {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  .info .data {
    color: var(--texto-fraco);
  }
  .info .dono {
    color: var(--destaque);
  }
  .explica {
    color: var(--texto-suave);
    margin-top: 0;
  }
  .plano {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-left: var(--space-4);
    margin: 0 0 var(--space-3);
  }
  .plano .atencao {
    color: var(--aviso);
  }
  .plano .fraco {
    color: var(--texto-fraco);
  }
  .botoes {
    grid-column: 1 / -1;
    display: flex;
    gap: var(--space-1);
    align-items: center;
  }
  .acessar {
    flex: 1;
    text-align: center;
    text-decoration: none;
    padding: var(--space-2);
    border-radius: var(--raio-p);
  }
  .importados,
  .observacao {
    color: var(--texto-fraco);
  }
  .erros {
    list-style: none;
    padding: 0;
    margin: 0 0 var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .importados > li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
    background: var(--bg-campo);
    border-radius: var(--raio);
    padding: var(--space-2) var(--space-3);
  }
  .importados div,
  .erros > li {
    display: flex;
    flex-direction: column;
  }
  small {
    color: var(--texto-fraco);
  }
  .alerta {
    color: var(--pe);
  }
  .erros-titulo {
    color: var(--perigo);
  }
  .erros > li {
    background: color-mix(in srgb, var(--perigo) 10%, transparent);
    border: 1px solid color-mix(in srgb, var(--perigo) 35%, transparent);
    border-radius: var(--raio);
    padding: var(--space-2) var(--space-3);
  }
  .erros ul {
    margin: var(--space-1) 0 0;
    padding-left: var(--space-4);
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
</style>
