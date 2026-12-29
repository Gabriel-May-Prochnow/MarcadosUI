<script lang="ts">
  import { NOME_SITE } from '../lib/marca'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { armazenamentoAtual, type ArmazenamentoAgentes } from '../lib/armazenamento'
  import type { Agente } from '../lib/esquema'
  import { enderecoDa, ficha, log } from '../lib/estado.svelte'
  import { apiCampanhas, conta, usuarioAcesso } from '../lib/conta.svelte'
  import { podeAdministrar, podeEditar } from '../lib/acesso'
  import { ativarCampanha } from '../lib/campanhaAtiva.svelte'
  import { esquecerNaoSalva, guardarNaoSalva, lerNaoSalva, oQueMudou, porCima, recuperar } from '../lib/naoSalvas'
  import { metaDoAgente } from '../lib/nuvemMapeamento'
  import { MediaQuery } from 'svelte/reactivity'
  import SeletorTema from '../componentes/SeletorTema.svelte'
  import { semUso } from '../lib/habilidadesClasse'
  import { nomeTema } from '../lib/temas'
  import { ABA_PERICIAS, ABAS_FICHA, SECAO_AGENTE, SEM_RECURSOS, type ChaveSecao, type PedidoAba } from '../ficha/secoes'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import Identificacao from '../ficha/Identificacao.svelte'
  import Atributos from '../ficha/Atributos.svelte'
  import Status from '../ficha/Status.svelte'
  import FaixaRecursos from '../ficha/FaixaRecursos.svelte'
  import Defesa from '../ficha/Defesa.svelte'
  import Pericias from '../ficha/Pericias.svelte'
  import Abas from '../ficha/Abas.svelte'

  interface Props {
    id: string
    /** Ao lado do mapa, na mesa: uma coluna só, sem os atalhos do site. */
    compacta?: boolean
    /** Aba para abrir, ao lado do mapa. */
    pedida?: PedidoAba
    /** De onde ler; sem isto, do modo em uso. */
    origem?: ArmazenamentoAgentes
  }
  let { id, compacta = false, origem, pedida }: Props = $props()

  let estado = $state<'carregando' | 'pronto' | 'inexistente'>('carregando')
  let situacaoSalvamento = $state<'salvo' | 'salvando' | 'erro'>('salvo')
  let erroSalvamento = $state('')

  // O modo (local/nuvem) é fixado ao abrir: a última gravação pendente nunca vai para o outro modo.
  const armazenamento = untrack(() => origem) ?? armazenamentoAtual()
  const naNuvem = armazenamento.tipo === 'nuvem'

  let dono = $state(true)
  let compartilhamentoAberto = $state(false)
  let temaAberto = $state(false)

  // No celular a ficha é dividida em partes, trocadas pela barra de baixo, em vez de uma página comprida.
  const celular = new MediaQuery('max-width: 760px')
  let secao = $state<ChaveSecao>('agente')
  function irParaSecao(chave: ChaveSecao) {
    secao = chave
    window.scrollTo({ top: 0 })
  }

  /** `updatedAt` da última versão conhecida (carregada, gravada aqui ou recebida ao vivo). */
  let ultimaVersao = ''
  let pararDeAcompanhar: (() => void) | undefined
  /** A ficha como está na conta: o que difere dela é o que falta salvar. */
  let naConta: Agente | null = null
  /** Versões gravadas por esta página: quando voltam da conta, não são novidade. */
  const minhas = new Set<string>()
  const uid = untrack(() => conta.usuario?.uid ?? '')

  function atualizarPermissoes(agente: Agente) {
    if (!naNuvem) return
    // Na nuvem, só grava quem pode editar (as regras recusariam de qualquer jeito).
    ficha.somenteLeitura = !podeEditar(metaDoAgente(agente), usuarioAcesso())
    dono = podeAdministrar(metaDoAgente(agente), usuarioAcesso())
  }

  // O componente é recriado ({#key}) quando o id muda, então basta carregar ao montar.
  onMount(async () => {
    try {
      const agente = await armazenamento.obter(id)
      if (agente) atualizarPermissoes(agente)
      const faltou = agente && naNuvem && !ficha.somenteLeitura ? lerNaoSalva(uid, id) : null
      const recuperada = faltou && recuperar(agente!, faltou)
      naConta = agente ?? null
      ficha.agente = recuperada || (agente ?? null)
      ultimaVersao = agente?.updatedAt ?? ''
      // A página fechou antes de salvar: a mudança entra agora e é gravada como qualquer outra.
      if (recuperada) primeiraLeitura = false
      else if (faltou) esquecerNaoSalva(uid, id)
      estado = agente ? 'pronto' : 'inexistente'
      // Na conta, a ficha acompanha gravações de outras pessoas (o mestre ajustando PV, outra aba...).
      if (agente && armazenamento.observar) pararDeAcompanhar = armazenamento.observar(id, receberDeFora)
    } catch (e) {
      console.error(e)
      estado = 'inexistente'
    }
  })

  /** Versão nova gravada em outro lugar: entra na tela se não houver alteração local esperando. */
  function receberDeFora(agente: Agente) {
    if (agente.updatedAt === ultimaVersao || minhas.has(agente.updatedAt)) return
    const daqui = pendente ?? (situacaoSalvamento === 'erro' ? ($state.snapshot(ficha.agente) as Agente) : null)
    if (daqui && naConta) {
      // Há mudança daqui esperando: ela entra por cima, e o que o outro mudou no resto não se perde.
      const juntas = porCima(agente, oQueMudou(naConta, daqui))
      naConta = agente
      atualizarPermissoes(agente)
      ficha.agente = juntas
      return
    }
    if (situacaoSalvamento === 'salvando') return // a gravação que está indo passa por cima
    naConta = agente
    ultimaVersao = agente.updatedAt
    ignorarProxima = true
    atualizarPermissoes(agente)
    ficha.agente = agente
  }

  // Numa ficha de campanha (de que a pessoa participa), as rolagens vão para o log da campanha.
  const campanhaDaFicha = $derived(
    naNuvem && ficha.agente?.campaignId ? conta.campanhas.find((c) => c.id === ficha.agente?.campaignId) : undefined,
  )
  $effect(() => {
    const c = campanhaDaFicha
    // Na mesa, quem cuida do destino das rolagens é o painel.
    if (!c || compacta) return
    let cancelado = false
    let desativar: (() => void) | undefined
    untrack(() => ativarCampanha(c)).then((d) => (cancelado ? d() : (desativar = d)))
    return () => {
      cancelado = true
      desativar?.()
    }
  })

  // O mestre pode exigir o teste de Ocultismo na campanha: vale na hora, também com a ficha aberta.
  // Sem internet, fica o que a cópia das campanhas diz.
  $effect(() => {
    const c = campanhaDaFicha
    ficha.testeExigido = !!c?.ritualTest
    if (!c) return
    let parar: (() => void) | undefined
    let cancelado = false
    untrack(() => apiCampanhas())
      .then(({ db, observarCampanha }) => {
        if (cancelado) return
        parar = observarCampanha(db, c.id, (nova) => (ficha.testeExigido = !!nova?.ritualTest), (e) => console.error('Falha ao acompanhar a campanha', e))
      })
      .catch((e) => console.error('Falha ao acompanhar a campanha', e))
    return () => {
      cancelado = true
      parar?.()
      ficha.testeExigido = false
    }
  })

  // Salvamento automático: qualquer alteração no agente agenda uma gravação.
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let primeiraLeitura = true
  /** Cada gravação na conta manda a ficha inteira: vários toques seguidos viram uma só. */
  const ESPERA = naNuvem ? 1200 : 400
  /** Quem não para de mexer também é salvo de tempos em tempos. */
  const ESPERA_MAXIMA = 6000
  let desdeQuando = 0
  let ignorarProxima = false
  let pendente: Agente | null = null

  async function gravar() {
    if (!pendente) return
    clearTimeout(temporizador)
    const agente = pendente
    pendente = null
    minhas.add(agente.updatedAt)
    try {
      await armazenamento.salvar(agente)
      naConta = agente
      if (naNuvem) esquecerNaoSalva(uid, id, agente.updatedAt)
      if (pendente) return
      situacaoSalvamento = 'salvo'
      erroSalvamento = ''
    } catch (e) {
      console.error(e)
      situacaoSalvamento = 'erro'
      erroSalvamento = e instanceof Error ? e.message : String(e)
    }
  }

  $effect(() => {
    if (!ficha.agente) return
    const copia = $state.snapshot(ficha.agente) as Agente
    if (primeiraLeitura || ignorarProxima || ficha.somenteLeitura) {
      primeiraLeitura = false
      ignorarProxima = false
      return
    }
    copia.updatedAt = new Date().toISOString()
    ultimaVersao = copia.updatedAt
    if (!pendente) desdeQuando = Date.now()
    pendente = copia
    situacaoSalvamento = 'salvando'
    clearTimeout(temporizador)
    temporizador = setTimeout(() => (ficha.gravacao = gravar()), Math.max(0, Math.min(ESPERA, desdeQuando + ESPERA_MAXIMA - Date.now())))
  })

  /** A página foi escondida ou está fechando: grava já, e guarda aqui o que a conta talvez não receba a tempo. */
  function gravarJa() {
    if (!ficha.agente || ficha.somenteLeitura || situacaoSalvamento === 'salvo') return
    if (naNuvem && naConta) {
      const agora = pendente ?? ($state.snapshot(ficha.agente) as Agente)
      const mudancas = oQueMudou(naConta, agora)
      if (mudancas.length) guardarNaoSalva(uid, id, { quando: pendente?.updatedAt ?? ultimaVersao, mudancas })
    }
    if (pendente) ficha.gravacao = gravar()
  }

  onDestroy(() => {
    pararDeAcompanhar?.()
    clearTimeout(temporizador)
    gravarJa()
    ficha.agente = null
    ficha.somenteLeitura = false
    ficha.modoTeste = false
    ficha.bonusArmado = null
    ficha.ultimoUso = semUso()
  })

  const textoSalvamento = { salvo: 'Salvo', salvando: 'Salvando…', erro: 'Erro ao salvar' }
</script>

<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && gravarJa()} />
<svelte:window onpagehide={gravarJa} />

<svelte:head>
  {#if !compacta}<title>{ficha.agente?.info.name ? `${ficha.agente.info.name} · ${NOME_SITE}` : NOME_SITE}</title>{/if}
</svelte:head>

{#if estado === 'carregando'}
  <p class="vazio">Carregando ficha…</p>
{:else if estado === 'inexistente' || !ficha.agente}
  <div class="vazio painel">
    <p>{naNuvem ? 'Esta ficha não está na sua conta ou não está visível para você.' : 'Esta ficha não está guardada neste aparelho.'}</p>
    {#if !compacta}<a href="#/">Voltar para a lista de agentes</a>{/if}
  </div>
{:else if compacta}
  <p class="salvamento {ficha.somenteLeitura ? 'leitura' : situacaoSalvamento}" title={erroSalvamento}>
    {ficha.somenteLeitura ? 'Somente leitura: o que você mudar aqui não fica' : textoSalvamento[situacaoSalvamento]}
  </p>
  <div class="coluna">
    <Status />
    <Abas compacta {pedida} />
  </div>
{:else}
  <div class="barra">
    <a class="voltar" href="#/"><Icone nome="voltar" tamanho={16} /> Agentes</a>
    {#if ficha.somenteLeitura}
      <span class="salvamento leitura" title="Você pode ver esta ficha, mas não editar: alterações não são salvas">
        Somente leitura
      </span>
    {:else}
      <span class="salvamento {situacaoSalvamento}" title={erroSalvamento}>
        {textoSalvamento[situacaoSalvamento]}<span class="onde">{naNuvem ? ' na conta' : ' neste aparelho'}</span>
      </span>
    {/if}
    {#if campanhaDaFicha}
      <a class="link-campanha" href={enderecoDa({ pagina: 'campanha', id: campanhaDaFicha.id })} title="Abrir a página da campanha">
        <Icone nome="pessoas" tamanho={16} /> <span>{campanhaDaFicha.name}</span>
      </a>
    {/if}
    {#if dono}
      <button
        class="acao"
        onclick={() => (temaAberto = true)}
        title="Mudar o tema só desta ficha"
        aria-label="Tema da ficha: {ficha.agente.theme ? nomeTema(ficha.agente.theme) : 'igual ao site'}"
      >
        <Icone nome="paleta" tamanho={16} /> <span>Tema da ficha</span>
      </button>
      <button class="acao" onclick={() => (compartilhamentoAberto = true)} aria-label="Compartilhamento" title="Compartilhamento">
        <Icone nome="link" tamanho={16} /> <span>Compartilhamento</span>
      </button>
    {/if}
    <button class="acao" onclick={() => (log.aberto = !log.aberto)} aria-label="Resultados" title="Resultados das rolagens">
      <Icone nome="log" tamanho={16} /> <span>Resultados</span>
    </button>
  </div>

  {#if celular.current}
    <div class="coluna partes">
      {#if !SEM_RECURSOS.includes(secao)}<FaixaRecursos />{/if}
      {#if secao === 'agente'}
        <Identificacao />
        <Status />
        <Atributos />
        <Defesa />
      {:else if secao === 'pericias'}
        <Pericias />
      {:else}
        <Abas fixa={secao} />
      {/if}
    </div>
    <nav class="barra-partes" aria-label="Partes da ficha">
      {#each [SECAO_AGENTE, ABA_PERICIAS, ...ABAS_FICHA] as s (s.chave)}
        <button class:ativa={secao === s.chave} aria-current={secao === s.chave ? 'true' : undefined} onclick={() => irParaSecao(s.chave)}>
          <Icone nome={s.icone} tamanho={22} />
          <span>{s.curto}</span>
        </button>
      {/each}
    </nav>
  {:else}
    <Identificacao />
    <div class="ficha">
      <div class="coluna">
        <Status />
        <Atributos />
        <Defesa />
      </div>
      <div class="coluna">
        <Pericias />
      </div>
      <div class="coluna abas">
        <Abas />
      </div>
    </div>
  {/if}

  <SeletorTema
    aberto={temaAberto}
    onfechar={() => (temaAberto = false)}
    titulo="Tema da ficha"
    explicacao="Vale só para esta ficha e vai junto com ela: quem abrir a ficha vê estas cores."
    escolhido={ficha.agente.theme}
    podeSeguirSite
    escolher={(t) => ficha.agente && (ficha.agente.theme = t)}
  />

  <Modal aberto={compartilhamentoAberto} titulo="Compartilhamento" onfechar={() => (compartilhamentoAberto = false)}>
    <p class="explicacao">
      {#if naNuvem}
        Na conta, só você vê esta ficha. Se ela estiver numa campanha, o mestre dela também vê (no Escudo do Mestre).
      {:else}
        Esta ficha está só neste aparelho; estas opções passam a valer quando ela for enviada para a sua conta.
      {/if}
    </p>
    <label class="opcao">
      <input type="checkbox" bind:checked={ficha.agente.sharing.gmCanEdit} />
      <span><strong>Mestre pode editar</strong><small>O mestre da campanha da ficha pode alterá-la.</small></span>
    </label>
    {#if conta.usuario && naNuvem}
      <label class="campanha">
        <span><strong>Campanha</strong><small>O mestre da campanha vê esta ficha no Escudo do Mestre.</small></span>
        <select bind:value={ficha.agente.campaignId}>
          <option value={null}>Nenhuma</option>
          {#each conta.campanhas as c (c.id)}
            <option value={c.id}>{c.name}{c.gmUid === conta.usuario.uid ? ' (você é o mestre)' : ''}</option>
          {/each}
          {#if ficha.agente.campaignId && !conta.campanhas.some((c) => c.id === ficha.agente?.campaignId)}
            <option value={ficha.agente.campaignId}>Campanha de que você não participa mais</option>
          {/if}
        </select>
      </label>
      {#if !conta.campanhas.length}
        <p class="explicacao">Para entrar numa campanha, abra o link de convite que o mestre mandar.</p>
      {/if}
    {/if}
    {#snippet rodape()}
      <button class="botao-primario" onclick={() => (compartilhamentoAberto = false)}>Fechar</button>
    {/snippet}
  </Modal>
{/if}

<style>
  .barra {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .voltar {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--texto-suave);
    text-decoration: none;
  }
  .voltar:hover {
    color: var(--texto);
  }
  p.salvamento {
    margin: 0;
    text-align: right;
  }
  .salvamento {
    margin-left: auto;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .salvamento.erro {
    color: var(--perigo);
  }
  .salvamento.leitura {
    color: var(--aviso);
  }
  .explicacao {
    color: var(--texto-suave);
    margin-top: 0;
  }
  .campanha {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3) 0 var(--space-2);
    border-top: 1px solid var(--borda);
    margin-top: var(--space-2);
  }
  .campanha span {
    display: flex;
    flex-direction: column;
  }
  .campanha small {
    color: var(--texto-fraco);
  }
  .link-campanha {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--texto-suave);
    text-decoration: none;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .link-campanha:hover {
    color: var(--texto);
  }
  .opcao {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
    padding: var(--space-2) 0;
  }
  .opcao span {
    display: flex;
    flex-direction: column;
  }
  .opcao small {
    color: var(--texto-fraco);
  }
  .acao {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 34px;
    white-space: nowrap;
  }
  .ficha {
    display: grid;
    grid-template-columns: minmax(300px, 1fr) minmax(380px, 1.15fr) minmax(380px, 1.3fr);
    gap: var(--space-3);
    align-items: start;
    margin-top: var(--space-3);
  }
  .coluna {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  @media (max-width: 1280px) {
    .ficha {
      grid-template-columns: minmax(300px, 1fr) minmax(380px, 1.2fr);
    }
    .abas {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: 760px) {
    .barra {
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .acao span,
    .link-campanha span,
    .onde {
      display: none;
    }
    .acao {
      min-width: 40px;
      min-height: 40px;
      justify-content: center;
      padding: 0;
    }
    .partes {
      gap: var(--space-2);
      padding-bottom: calc(76px + env(safe-area-inset-bottom));
    }
    .barra-partes {
      position: fixed;
      inset: auto 0 0;
      z-index: 30;
      display: flex;
      padding-bottom: env(safe-area-inset-bottom);
      border-top: 2px solid var(--destaque);
      background: var(--bg-elevado);
    }
    .barra-partes button {
      flex: 1 1 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      min-width: 0;
      min-height: 56px;
      padding: 8px 0 4px;
      border: none;
      border-radius: 0;
      background: none;
      color: var(--texto-suave);
      font-size: 11px;
      font-weight: 600;
    }
    .barra-partes button.ativa {
      color: var(--texto);
      background: var(--destaque-fundo);
    }
    .barra-partes button.ativa :global(svg) {
      color: var(--acento-2);
    }
  }
</style>
