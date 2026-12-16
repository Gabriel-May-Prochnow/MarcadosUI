<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { armazenamentoAtual } from '../lib/armazenamento'
  import type { Agente } from '../lib/esquema'
  import { ficha, log } from '../lib/estado.svelte'
  import { conta, usuarioAcesso } from '../lib/conta.svelte'
  import { podeAdministrar, podeEditar } from '../lib/acesso'
  import { metaDoAgente } from '../lib/nuvemMapeamento'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import Identificacao from '../ficha/Identificacao.svelte'
  import Atributos from '../ficha/Atributos.svelte'
  import Status from '../ficha/Status.svelte'
  import Defesa from '../ficha/Defesa.svelte'
  import Pericias from '../ficha/Pericias.svelte'
  import Abas from '../ficha/Abas.svelte'

  let { id }: { id: string } = $props()

  let estado = $state<'carregando' | 'pronto' | 'inexistente'>('carregando')
  let situacaoSalvamento = $state<'salvo' | 'salvando' | 'erro'>('salvo')
  let erroSalvamento = $state('')

  // O modo (local/nuvem) é fixado ao abrir: a última gravação pendente nunca vai para o outro modo.
  const armazenamento = armazenamentoAtual()
  const naNuvem = armazenamento.tipo === 'nuvem'

  /** Na nuvem, só grava quem pode editar (as regras recusariam de qualquer jeito). */
  let somenteLeitura = $state(false)
  let dono = $state(true)
  let compartilhamentoAberto = $state(false)

  // O componente é recriado ({#key}) quando o id muda, então basta carregar ao montar.
  onMount(async () => {
    try {
      const agente = await armazenamento.obter(id)
      if (agente && naNuvem) {
        somenteLeitura = !podeEditar(metaDoAgente(agente), usuarioAcesso())
        dono = podeAdministrar(metaDoAgente(agente), usuarioAcesso())
      }
      ficha.agente = agente ?? null
      estado = agente ? 'pronto' : 'inexistente'
    } catch (e) {
      console.error(e)
      estado = 'inexistente'
    }
  })

  // Salvamento automático: qualquer alteração no agente agenda uma gravação.
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let primeiraLeitura = true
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
    if (primeiraLeitura || somenteLeitura) {
      primeiraLeitura = false
      return
    }
    copia.updatedAt = new Date().toISOString()
    pendente = copia
    situacaoSalvamento = 'salvando'
    clearTimeout(temporizador)
    temporizador = setTimeout(gravar, 400)
  })

  onDestroy(() => {
    clearTimeout(temporizador)
    gravar()
    ficha.agente = null
  })

  const textoSalvamento = { salvo: 'Salvo', salvando: 'Salvando…', erro: 'Erro ao salvar' }
</script>

<svelte:head>
  <title>{ficha.agente?.info.name ? `${ficha.agente.info.name} · Ficha de Agente` : 'Ficha de Agente'}</title>
</svelte:head>

{#if estado === 'carregando'}
  <p class="vazio">Carregando ficha…</p>
{:else if estado === 'inexistente' || !ficha.agente}
  <div class="vazio painel">
    <p>{naNuvem ? 'Esta ficha não está na sua conta ou não está visível para você.' : 'Esta ficha não está guardada neste aparelho.'}</p>
    <a href="#/">Voltar para a lista de agentes</a>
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
        Vale para a versão online: quem do grupo pode ver e editar esta ficha.
      {:else}
        Esta ficha está só neste aparelho; estas opções passam a valer quando ela for enviada para a sua conta.
      {/if}
    </p>
    <label class="opcao">
      <input type="checkbox" bind:checked={ficha.agente.sharing.private} />
      <span><strong>Privada</strong><small>Só você e o mestre da campanha veem a ficha.</small></span>
    </label>
    <label class="opcao">
      <input type="checkbox" bind:checked={ficha.agente.sharing.gmCanEdit} />
      <span><strong>Mestre pode editar</strong><small>O mestre da campanha da ficha pode alterá-la.</small></span>
    </label>
    <label class="opcao">
      <input type="checkbox" bind:checked={ficha.agente.sharing.anyoneCanEdit} disabled={ficha.agente.sharing.private} />
      <span><strong>Qualquer pessoa do grupo pode editar</strong><small>Não vale para ficha privada.</small></span>
    </label>
    {#if conta.usuario && naNuvem}
      <p class="explicacao">Campanha: {ficha.agente.campaignId ?? 'nenhuma (as campanhas chegam na próxima etapa)'}</p>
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
