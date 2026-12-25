<script lang="ts">
  import { NOME_SITE } from '../lib/marca'
  import { onDestroy, onMount, untrack } from 'svelte'
  import { armazenamentoAtual, type ArmazenamentoAgentes } from '../lib/armazenamento'
  import type { Agente } from '../lib/esquema'
  import { enderecoDa, ficha, log } from '../lib/estado.svelte'
  import { conta, usuarioAcesso } from '../lib/conta.svelte'
  import { podeAdministrar, podeEditar } from '../lib/acesso'
  import { ativarCampanha } from '../lib/campanhaAtiva.svelte'
  import { metaDoAgente } from '../lib/nuvemMapeamento'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import Identificacao from '../ficha/Identificacao.svelte'
  import Atributos from '../ficha/Atributos.svelte'
  import Status from '../ficha/Status.svelte'
  import Defesa from '../ficha/Defesa.svelte'
  import Pericias from '../ficha/Pericias.svelte'
  import Abas from '../ficha/Abas.svelte'

  interface Props {
    id: string
    /** Ao lado do mapa, na mesa: uma coluna só, sem os atalhos do site. */
    compacta?: boolean
    /** De onde ler; sem isto, do modo em uso. */
    origem?: ArmazenamentoAgentes
  }
  let { id, compacta = false, origem }: Props = $props()

  let estado = $state<'carregando' | 'pronto' | 'inexistente'>('carregando')
  let situacaoSalvamento = $state<'salvo' | 'salvando' | 'erro'>('salvo')
  let erroSalvamento = $state('')

  // O modo (local/nuvem) é fixado ao abrir: a última gravação pendente nunca vai para o outro modo.
  const armazenamento = untrack(() => origem) ?? armazenamentoAtual()
  const naNuvem = armazenamento.tipo === 'nuvem'

  /** Na nuvem, só grava quem pode editar (as regras recusariam de qualquer jeito). */
  let somenteLeitura = $state(false)
  let dono = $state(true)
  let compartilhamentoAberto = $state(false)

  /** `updatedAt` da última versão conhecida (carregada, gravada aqui ou recebida ao vivo). */
  let ultimaVersao = ''
  let pararDeAcompanhar: (() => void) | undefined

  function atualizarPermissoes(agente: Agente) {
    if (!naNuvem) return
    somenteLeitura = !podeEditar(metaDoAgente(agente), usuarioAcesso())
    dono = podeAdministrar(metaDoAgente(agente), usuarioAcesso())
  }

  // O componente é recriado ({#key}) quando o id muda, então basta carregar ao montar.
  onMount(async () => {
    try {
      const agente = await armazenamento.obter(id)
      if (agente) atualizarPermissoes(agente)
      ficha.agente = agente ?? null
      ultimaVersao = agente?.updatedAt ?? ''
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
    if (agente.updatedAt === ultimaVersao) return
    if (pendente || situacaoSalvamento === 'salvando') return // a alteração local vence (grava por cima)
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

  // Salvamento automático: qualquer alteração no agente agenda uma gravação.
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let primeiraLeitura = true
  let ignorarProxima = false
  let pendente: Agente | null = null

  async function gravar() {
    if (!pendente) return
    const agente = pendente
    pendente = null
    try {
      await armazenamento.salvar(agente)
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
    if (primeiraLeitura || ignorarProxima || somenteLeitura) {
      primeiraLeitura = false
      ignorarProxima = false
      return
    }
    copia.updatedAt = new Date().toISOString()
    ultimaVersao = copia.updatedAt
    pendente = copia
    situacaoSalvamento = 'salvando'
    clearTimeout(temporizador)
    temporizador = setTimeout(gravar, 400)
  })

  onDestroy(() => {
    pararDeAcompanhar?.()
    clearTimeout(temporizador)
    gravar()
    ficha.agente = null
  })

  const textoSalvamento = { salvo: 'Salvo', salvando: 'Salvando…', erro: 'Erro ao salvar' }
</script>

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
  <p class="salvamento {somenteLeitura ? 'leitura' : situacaoSalvamento}" title={erroSalvamento}>
    {somenteLeitura ? 'Somente leitura: o que você mudar aqui não fica' : textoSalvamento[situacaoSalvamento]}
  </p>
  <div class="coluna">
    <Status />
    <Abas compacta />
  </div>
{:else}
  <div class="barra">
    <a class="voltar" href="#/"><Icone nome="voltar" tamanho={16} /> Agentes</a>
    {#if somenteLeitura}
      <span class="salvamento leitura" title="Você pode ver esta ficha, mas não editar: alterações não são salvas">
        Somente leitura
      </span>
    {:else}
      <span class="salvamento {situacaoSalvamento}" title={erroSalvamento}>
        {textoSalvamento[situacaoSalvamento]}{naNuvem ? ' na conta' : ' neste aparelho'}
      </span>
    {/if}
    {#if dono}
      <button class="botao-compartilhar" onclick={() => (compartilhamentoAberto = true)}>Compartilhamento</button>
    {/if}
    {#if campanhaDaFicha}
      <a class="link-campanha" href={enderecoDa({ pagina: 'campanha', id: campanhaDaFicha.id })} title="Abrir a página da campanha">
        <Icone nome="pessoas" tamanho={16} /> {campanhaDaFicha.name}
      </a>
    {/if}
    <button class="botao-log" onclick={() => (log.aberto = !log.aberto)}>
      <Icone nome="log" tamanho={16} /> Resultados
    </button>
  </div>

  <div class="ficha">
    <div class="coluna">
      <Identificacao />
      <Atributos />
      <Status />
      <Defesa />
    </div>
    <div class="coluna">
      <Pericias />
    </div>
    <div class="coluna abas">
      <Abas />
    </div>
  </div>

  <button class="flutuante" onclick={() => (log.aberto = !log.aberto)} aria-label="Abrir resultados">
    <Icone nome="log" tamanho={22} />
  </button>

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
  .botao-log {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .ficha {
    display: grid;
    grid-template-columns: minmax(300px, 1fr) minmax(380px, 1.15fr) minmax(380px, 1.3fr);
    gap: var(--space-3);
    align-items: start;
  }
  .coluna {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  .flutuante {
    display: none;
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
    .ficha {
      grid-template-columns: 1fr;
    }
    .botao-log {
      display: none;
    }
    .flutuante {
      display: grid;
      place-items: center;
      position: fixed;
      right: var(--space-4);
      bottom: var(--space-4);
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--destaque);
      color: #06201b;
      border: none;
      box-shadow: var(--sombra);
      z-index: 30;
    }
  }
</style>
