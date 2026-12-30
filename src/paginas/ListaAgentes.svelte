<script module lang="ts">
  /**
   * Últimas contagens de fichas (a da conta, por uid). A página é refeita ao trocar entre conta e aparelho:
   * lembrar daqui evita mostrar um número errado enquanto as fichas carregam.
   */
  const contagem = { local: null as number | null, conta: new Map<string, number>() }
</script>

<script lang="ts">
  import { rotuloDoNex } from '../lib/sobrevivente'
  import { imagemDaFicha } from '../lib/foto'
  import { confirmar } from '../lib/dialogos.svelte'
  import { onMount, tick } from 'svelte'
  import type { Agente } from '../lib/esquema'
  import {
    apagarAgente,
    armazenamentoLocal,
    armazenamentoAtual,
    listarAgentes,
    obterAgente,
    salvarAgente,
  } from '../lib/armazenamento'
  import { armazenamentoNuvemDaConta, conta, usuarioAcesso } from '../lib/conta.svelte'
  import { limitarNovas, ondeMaisNova, planejarSincronizacao, type PlanoSincronizacao } from '../lib/sincronizacao'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { LIMITE_FICHAS, podeAdministrar, podeEditar } from '../lib/acesso'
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
  import { avisar, ficha, irPara } from '../lib/estado.svelte'
  import { temRascunho } from '../criacao/rascunho.svelte'
  import { reduzirSeGrande } from '../lib/imagens'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
  import EditorFoto from '../componentes/EditorFoto.svelte'
  import FotoEnquadrada from '../componentes/FotoEnquadrada.svelte'
  import Icone from '../componentes/Icone.svelte'
  import MenuMais from '../componentes/MenuMais.svelte'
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
  const logadoNoGrupo = $derived(!!conta.usuario && conta.permitido)
  /** Quantas fichas a pessoa tem na conta online (limite de LIMITE_FICHAS). */
  let minhasNaConta = $state(contagem.conta.get(conta.usuario?.uid ?? '') ?? null)
  let nesteAparelho = $state(contagem.local)
  const contaCheia = $derived(minhasNaConta !== null && minhasNaConta >= LIMITE_FICHAS)

  /** Fichas guardadas nos dois lugares com versões diferentes: onde está a mais atualizada. */
  let maisNova = $state<ReturnType<typeof ondeMaisNova>>(new Map())

  /** O aviso é um extra: se a comparação falhar (sem internet), a lista segue sem ele. */
  async function compararVersoes() {
    if (!logadoNoGrupo) return void (maisNova = new Map())
    try {
      maisNova = naNuvem
        ? ondeMaisNova(agentes, await armazenamentoLocal.listar())
        : ondeMaisNova((await (await armazenamentoNuvemDaConta()).versoes?.()) ?? [], agentes)
    } catch (e) {
      console.warn('Não deu para comparar as fichas com a conta', e)
      maisNova = new Map()
    }
  }

  async function recarregar() {
    const uid = conta.usuario?.uid ?? ''
    const usadas = async () => (await (await armazenamentoNuvemDaConta()).cota?.())?.usadas ?? null
    const contar = (total: number | null) => {
      minhasNaConta = total
      if (total !== null) contagem.conta.set(uid, total)
    }
    try {
      if (naNuvem) {
        // Quem volta da ficha vê logo a lista que já tinha, com o que mudou nela; a da conta chega em seguida.
        await tick()
        const deAntes = carregando && armazenamentoAtual().ultimaLista?.()
        if (deAntes) {
          agentes = deAntes
          carregando = false
        }
        // A última mudança da ficha ainda pode estar indo; sem internet, ela não chega nunca.
        await Promise.race([ficha.gravacao, new Promise((ok) => setTimeout(ok, 1000))])
        // A lista e a contagem mudam juntas na tela.
        const [lista, total] = await Promise.all([listarAgentes(), usadas()])
        agentes = lista
        contar(total)
      } else {
        agentes = await listarAgentes()
        nesteAparelho = contagem.local = agentes.length
        if (logadoNoGrupo) contar(await usadas())
      }
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo: 'Não foi possível carregar as fichas', texto: mensagemAmigavel(e) })
    }
    carregando = false
    await compararVersoes()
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
      avisar({ tipo: 'erro', titulo, texto: mensagemAmigavel(e) }, 10000)
    }
  }

  onMount(recarregar)

  let criando = $state(false)

  async function novo() {
    criando = false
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

  /** Ficha com a janela da foto aberta. */
  let comFoto = $state<Agente | null>(null)

  async function salvarFoto(id: string, foto: Pick<Agente['info'], 'photoUrl' | 'photoFocus'>) {
    await tentar('Não foi possível salvar a foto', async () => {
      // Busca a versão completa e atual: a da lista vem sem as outras imagens.
      const agente = await obterAgente(id)
      if (!agente) throw new Error('Esta ficha não está mais aqui.')
      Object.assign(agente.info, foto)
      agente.updatedAt = new Date().toISOString()
      await salvarAgente(agente)
      await recarregar()
    })
  }

  async function apagar(agente: Agente) {
    const nome = agente.info.name || 'Agente sem nome'
    const onde = naNuvem ? 'da sua conta online' : 'deste aparelho'
    const ok = await confirmar(`Apagar "${nome}" ${onde}? Isso não pode ser desfeito.\nDica: antes, use "Baixar arquivo", nos três pontos da ficha, para guardar uma cópia.`, {
      titulo: 'Apagar ficha',
      botao: 'Apagar',
      perigo: true,
    })
    if (!ok) return
    await tentar('Não foi possível apagar', async () => {
      await apagarAgente(agente.id)
      await recarregar()
    })
  }

  async function exportar(lista: Agente[]) {
    if (!lista.length) return
    await tentar('Não foi possível baixar o arquivo', async () => {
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
    titulo: 'Abrir arquivo de ficha',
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
    naoCabem: Agente[]
  }>({
    aberta: false,
    direcao: 'baixar',
    preparando: false,
    executando: false,
    plano: null,
    semPermissao: [],
    naoCabem: [],
  })

  const nomes = (lista: Agente[]) => lista.map((a) => a.info.name || 'Agente sem nome').join(', ')

  /**
   * Monta o plano e abre a tela "Você tem certeza?"; nada é gravado até confirmar.
   * `apenas`: copiar só estas fichas (botão e aviso em cada ficha).
   */
  async function prepararCopia(direcao: Direcao, apenas?: Agente[]) {
    copia = {
      aberta: false,
      direcao,
      preparando: true,
      executando: false,
      plano: null,
      semPermissao: [],
      naoCabem: [],
    }
    await tentar('Não foi possível comparar as fichas', async () => {
      const nuvem = await armazenamentoNuvemDaConta()
      const todasNaConta = await nuvem.listar()
      const todosLocais = await armazenamentoLocal.listar()
      const ids = apenas && new Set(apenas.map((a) => a.id))
      const naNuvemResumo = ids ? todasNaConta.filter((a) => ids.has(a.id)) : todasNaConta
      const locais = ids ? todosLocais.filter((a) => ids.has(a.id)) : todosLocais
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
        // Limite de fichas por pessoa na conta: só entram as novas que couberem.
        const usadas = (await nuvem.cota?.())?.usadas ?? 0
        const limitado = limitarNovas(planejarSincronizacao(permitidas, naNuvemResumo), LIMITE_FICHAS - usadas)
        copia.plano = limitado.plano
        copia.naoCabem = limitado.naoCabem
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
          falhas.push(`${a.info.name || 'Agente sem nome'}: ${mensagemAmigavel(e)}`)
        }
      }
    } catch (e) {
      falhas.push(mensagemAmigavel(e))
    }
    const total = plano.gravar.length - falhas.length
    copia.aberta = false
    copia.executando = false
    await recarregar()
    avisar({
      tipo: 'info',
      titulo: copia.direcao === 'baixar' ? 'Fichas trazidas para este aparelho' : 'Fichas enviadas para a sua conta',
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
    importacao = { aberta: true, titulo: 'Abrir arquivo de ficha', pendentes: montarPendentes(lidos), erros }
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
        falhas.push(`${agente.info.name || 'Agente sem nome'}: ${mensagemAmigavel(e)}`)
      }
    }
    importacao.aberta = false
    await recarregar()
    if (total) avisar({ tipo: 'info', titulo: 'Pronto', texto: `${total} ficha(s) aberta(s) do arquivo.` })
    if (falhas.length) avisar({ tipo: 'erro', titulo: 'Algumas fichas não foram salvas', texto: falhas.join('\n') }, 12000)
  }

  const totalAImportar = $derived(importacao.pendentes.filter((p) => p.acao !== 'ignorar').length)
</script>

<section class="cabecalho">
  <div>
    <h1>Agentes</h1>
    <p class="sub">
      {#if naNuvem}
        Sua conta online{minhasNaConta === null ? '' : `: ${minhasNaConta} de ${LIMITE_FICHAS} fichas suas`}
      {:else if nesteAparelho === null}
        &nbsp;
      {:else}
        {nesteAparelho}
        {nesteAparelho === 1 ? 'ficha guardada' : 'fichas guardadas'} só neste aparelho
      {/if}
    </p>
    {#if naNuvem && contaCheia}
      <p class="limite">
        Você chegou ao limite de {LIMITE_FICHAS} fichas por pessoa. Para criar outra, apague uma das suas.
      </p>
    {/if}
  </div>
  <div class="acoes">
    <button
      class="botao-primario novo"
      onclick={() => (criando = true)}
      disabled={naNuvem && contaCheia}
      title={naNuvem && contaCheia ? `Limite de ${LIMITE_FICHAS} fichas por pessoa atingido` : 'Criar uma ficha nova'}
    >
      <Icone nome="mais" tamanho={16} /> Novo agente
    </button>
    {#if logadoNoGrupo}
      <button
        onclick={() => prepararCopia('enviar')}
        disabled={copia.preparando}
        title="Copia as fichas deste aparelho para a sua conta online. Antes, mostra um resumo para você confirmar"
      >
        <Icone nome="subir" tamanho={16} /> Enviar para a conta
      </button>
      <button
        onclick={() => prepararCopia('baixar')}
        disabled={copia.preparando}
        title="Guarda neste aparelho uma cópia das fichas da sua conta online. Antes, mostra um resumo para você confirmar"
      >
        <Icone nome="baixar" tamanho={16} /> Trazer para o aparelho
      </button>
    {/if}
    <span class="mais">
      <MenuMais
        rotulo="Arquivos e cópias"
        opcoes={[
          { nome: 'Abrir arquivo', icone: 'subir', detalhe: 'Ficha salva em arquivo, inclusive do C.R.I.S.', acao: () => entradaArquivo?.click() },
          { nome: 'Baixar cópia de todas', icone: 'baixar', detalhe: 'Um arquivo com todas as fichas desta lista', desligada: !agentes.length, acao: () => exportar(agentes) },
        ]}
      />
    </span>
  </div>
</section>

<input
  bind:this={entradaArquivo}
  class="sr-only"
  type="file"
  accept=".json,application/json"
  multiple
  onchange={(e) => lerArquivos(e.currentTarget.files)}
/>

{#if agentes.length}
  <input class="busca" type="search" placeholder="Buscar por nome, classe ou jogador" bind:value={busca} />
{/if}

{#if carregando}
  <p class="vazio">Carregando…</p>
{:else if !agentes.length}
  <div class="vazio painel">
    <span class="simbolo-vazio"><Simbolo elemento={tema.atual} tamanho={140} selo /></span>
    <p>Nenhum agente ainda.</p>
    <p>Crie uma ficha nova ou abra uma ficha salva em arquivo.</p>
    <button onclick={() => entradaArquivo?.click()}>Abrir arquivo</button>
  </div>
{:else}
  <ul class="grade">
    {#each visiveis as agente (agente.id)}
      {@const elemento = agente.theme || tema.site}
      <li class="cartao" data-tema={elemento}>
        <a class="capa" href="#/agente/{encodeURIComponent(agente.id)}" tabindex="-1" aria-hidden="true">
          <span class="selo-capa"><Simbolo {elemento} tamanho={190} selo /></span>
          {#if imagemDaFicha(agente.info.photoUrl)}
            <FotoEnquadrada url={imagemDaFicha(agente.info.photoUrl)} foco={agente.info.photoFocus} />
          {/if}
          <span class="nex">{rotuloDoNex(agente)}</span>
        </a>
        <div class="info">
          <h2>{agente.info.name || 'Agente sem nome'}</h2>
          <p>{agente.info.class || agente.info.classCalc}{agente.info.track ? ` · ${agente.info.track}` : ''}</p>
          <p class="data">Registrado em {formatoData.format(new Date(agente.createdAt))}</p>
          {#if naNuvem && !ehMinha(agente)}<p class="dono">Ficha de outra pessoa do grupo</p>{/if}
        </div>
        {#if maisNova.has(agente.id)}
          {@const naConta = maisNova.get(agente.id) === 'conta'}
          <p class="versao">
            <span>{naConta ? 'Mais atualizada na conta' : 'Mais atualizada neste aparelho'}</span>
            <button disabled={copia.preparando} onclick={() => prepararCopia(naConta ? 'baixar' : 'enviar', [agente])}>
              {naConta ? 'Trazer para o aparelho' : 'Enviar para a conta'}
            </button>
          </p>
        {/if}
        <div class="botoes">
          <a class="botao-primario acessar" href="#/agente/{encodeURIComponent(agente.id)}">Abrir ficha</a>
          {#if !naNuvem && logadoNoGrupo}
            <button
              class="botao-icone"
              title="Enviar esta ficha para a sua conta online"
              aria-label="Enviar esta ficha para a sua conta online"
              onclick={() => prepararCopia('enviar', [agente])}
            >
              <Icone nome="subir" />
            </button>
          {/if}
          {#if ehMinha(agente)}
            <button class="botao-icone botao-perigo" title="Apagar esta ficha" aria-label="Apagar esta ficha" onclick={() => apagar(agente)}>
              <Icone nome="lixeira" />
            </button>
          {/if}
          <MenuMais
            rotulo={`Mais opções de ${agente.info.name || 'Agente sem nome'}`}
            opcoes={[
              ...(ehMinha(agente)
                ? [{ nome: agente.info.photoUrl ? 'Ajustar foto' : 'Adicionar foto', icone: 'imagem' as const, acao: () => (comFoto = agente) }]
                : []),
              { nome: 'Baixar arquivo', icone: 'baixar', acao: () => exportar([agente]) },
              {
                nome: 'Fazer uma cópia',
                icone: 'copiar',
                desligada: naNuvem && contaCheia,
                detalhe: naNuvem && contaCheia ? `Limite de ${LIMITE_FICHAS} fichas atingido` : undefined,
                acao: () => duplicar(agente),
              },
            ]}
          />
        </div>
      </li>
    {:else}
      <li class="vazio">Nenhum agente encontrado para "{busca}".</li>
    {/each}
  </ul>
{/if}

{#if comFoto}
  {@const { id, info } = comFoto}
  <EditorFoto foto={info} onfechar={() => (comFoto = null)} salvar={(f) => salvarFoto(id, f)} />
{/if}

<Modal aberto={criando} titulo="Novo agente" largura="520px" onfechar={() => (criando = false)}>
  <div class="jeitos">
    <button onclick={() => irPara({ pagina: 'criar', passo: 'inicio' })}>
      <Icone nome="dossie" tamanho={26} />
      <strong>{temRascunho() ? 'Continuar o passo a passo' : 'Passo a passo'}</strong>
      <small>
        {temRascunho()
          ? 'Você começou uma ficha e não terminou. As escolhas estão guardadas neste aparelho.'
          : 'Origem, classe, atributos, perícias e equipamento, um de cada vez. O site faz as contas.'}
      </small>
    </button>
    <button onclick={novo}>
      <Icone nome="lapis" tamanho={26} />
      <strong>Ficha em branco</strong>
      <small>Abre a ficha vazia, para preencher do seu jeito.</small>
    </button>
  </div>
</Modal>

<Modal
  aberto={copia.aberta}
  titulo="Você tem certeza?"
  largura="520px"
  onfechar={() => !copia.executando && (copia.aberta = false)}
>
  {#if copia.plano}
    {@const p = copia.plano}
    {@const aqui = copia.direcao === 'baixar'}
    <p class="explica">
      {#if aqui}
        Vamos guardar <strong>neste aparelho</strong> uma cópia das fichas da sua conta online. Na conta, nada muda.
      {:else}
        Vamos copiar fichas <strong>deste aparelho para a sua conta online</strong>. Elas continuam guardadas aqui também.
      {/if}
    </p>
    <ul class="plano">
      {#if p.novas}
        <li>
          <strong>{p.novas}</strong>
          {p.novas === 1 ? 'ficha nova vai' : 'fichas novas vão'}
          {aqui ? 'aparecer neste aparelho' : 'para a sua conta'}: {nomes(p.gravar.filter((a) => !p.listaSubstituidas.some((b) => b.id === a.id)))}.
        </li>
      {/if}
      {#if p.substituidas}
        <li class="atencao">
          <strong>{p.substituidas}</strong>
          {p.substituidas === 1 ? 'ficha vai ser atualizada' : 'fichas vão ser atualizadas'}
          {aqui ? 'com a versão da conta, que é mais recente' : 'com a versão deste aparelho, que é mais recente'}:
          {nomes(p.listaSubstituidas)}.
        </li>
      {/if}
      {#if p.iguais}
        <li><strong>{p.iguais}</strong> {p.iguais === 1 ? 'ficha já está igual' : 'fichas já estão iguais'} nos dois lugares.</li>
      {/if}
      {#if p.destinoMaisNovo.length}
        <li>
          Não mexemos em {nomes(p.destinoMaisNovo)}, porque {aqui ? 'a versão deste aparelho' : 'a versão da conta'} foi
          alterada depois. Nada se perde.
        </li>
      {/if}
      {#if copia.naoCabem.length}
        <li class="atencao">
          Não {copia.naoCabem.length === 1 ? 'cabe' : 'cabem'} na sua conta: {nomes(copia.naoCabem)}. Cada pessoa pode ter no máximo
          {LIMITE_FICHAS} fichas online; apague alguma da conta para abrir espaço.
        </li>
      {/if}
      {#if copia.semPermissao.length}
        <li>Não vão ser enviadas, porque são de outra pessoa e você não pode editá-las: {nomes(copia.semPermissao)}.</li>
      {/if}
      <li class="fraco">
        {aqui ? 'Fichas que só existem neste aparelho continuam aqui.' : 'Fichas que já estão só na sua conta continuam lá.'}
      </li>
    </ul>
    {#if !p.gravar.length}<p class="explica">Não há nada para copiar.</p>{/if}
  {/if}
  {#snippet rodape()}
    <button onclick={() => (copia.aberta = false)} disabled={copia.executando}>Cancelar</button>
    <button class="botao-primario" onclick={executarCopia} disabled={copia.executando || !copia.plano?.gravar.length}>
      {#if copia.executando}Copiando…{:else if copia.direcao === 'baixar'}Sim, trazer para este aparelho{:else}Sim, enviar para a conta{/if}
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
            <small>{p.agente.info.class || p.agente.info.classCalc} · {rotuloDoNex(p.agente)}</small>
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
  .sub {
    color: var(--texto-fraco);
    margin: var(--space-1) 0 0;
  }
  .acoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .acoes > button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
  }
  .mais {
    display: grid;
    align-items: center;
  }
  @media (max-width: 600px) {
    .cabecalho .acoes {
      width: 100%;
    }
    .cabecalho .acoes > button {
      flex: 1 1 calc(50% - var(--space-2));
      min-width: 0;
      justify-content: center;
      padding-inline: var(--space-1);
    }
    /* "Novo agente" e os três pontos na primeira linha; conta e aparelho na segunda. */
    .cabecalho .acoes > .novo {
      flex-basis: calc(100% - 60px);
    }
    .mais {
      order: -1;
    }
    .novo {
      order: -2;
    }
    .botoes > a,
    .botoes > :global(button) {
      min-height: 42px;
    }
    .botoes > :global(.botao-icone),
    .mais > :global(.botao-icone) {
      min-width: 42px;
      min-height: 42px;
    }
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
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: var(--space-3);
  }
  .grade > .vazio {
    grid-column: 1 / -1;
  }
  .cartao {
    display: flex;
    flex-direction: column;
    background: var(--bg-elevado);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
    overflow: hidden;
    transition: border-color 0.15s, transform 0.15s;
  }
  .cartao:hover {
    border-color: var(--destaque-forte);
    transform: translateY(-2px);
  }
  .capa {
    position: relative;
    display: grid;
    place-items: center;
    height: 190px;
    overflow: hidden;
    background: var(--fundo-pagina), var(--bg);
    border-bottom: 3px solid var(--destaque);
    color: var(--destaque-forte);
  }
  .selo-capa {
    display: grid;
    opacity: 0.55;
  }
  .nex {
    position: absolute;
    left: 0;
    bottom: 0;
    padding: 3px 10px;
    background: var(--destaque);
    color: var(--sobre-destaque);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .info {
    flex: 1;
    padding: var(--space-3) var(--space-3) 0;
  }
  .info h2 {
    font-size: calc(23px * var(--escala-titulo));
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  .info p {
    margin: var(--space-1) 0 0;
    color: var(--texto-suave);
  }
  .info .data {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .info .dono {
    color: var(--destaque-forte);
  }
  .versao {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 var(--space-2);
    margin: var(--space-2) var(--space-3) 0;
    padding-left: var(--space-2);
    border-left: 2px solid var(--aviso);
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  .versao button {
    padding: var(--space-1) 0;
    border-color: transparent;
    background: none;
    color: var(--destaque-forte);
    font-size: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .simbolo-vazio {
    color: var(--destaque-forte);
  }

  .limite {
    margin-top: var(--space-2);
    color: var(--aviso);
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
    padding: var(--space-3);
    display: flex;
    gap: var(--space-1);
    align-items: center;
  }
  .jeitos {
    display: grid;
    gap: var(--space-3);
  }
  .jeitos button {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0 var(--space-3);
    align-items: center;
    padding: var(--space-4);
    text-align: left;
  }
  .jeitos button > :global(svg) {
    grid-row: span 2;
    color: var(--destaque-forte);
  }
  .jeitos strong {
    font-size: var(--texto-g);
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
    color: var(--aviso);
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
