<script lang="ts">
  import { NOME_SITE } from '../lib/marca'
  // Quem abre o link de convite: vê a campanha, escolhe qual ficha vai jogar e entra.
  import { onMount } from 'svelte'
  import type { Campanha } from '../lib/campanhaMapeamento'
  import type { Agente } from '../lib/esquema'
  import { apiCampanhas, conta, minhasFichasNaConta, quemSou, recarregarCampanhas } from '../lib/conta.svelte'
  import { avisar, enderecoDa, irPara } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { tema } from '../lib/tema.svelte'
  import AvisoConta from '../campanha/AvisoConta.svelte'
  import CapaCampanha from '../campanha/CapaCampanha.svelte'
  import EscolherFicha from '../campanha/EscolherFicha.svelte'

  let { id, codigo }: { id: string; codigo: string } = $props()

  let estado = $state<'carregando' | 'pronto' | 'inexistente'>('carregando')
  let campanha = $state<Campanha | null>(null)
  let fichas = $state<Agente[]>([])
  let escolhida = $state<string | null>(null)
  let ocupado = $state(false)
  let erro = $state('')

  const pode = $derived(!!conta.usuario && conta.permitido)
  const souMestre = $derived(!!campanha && campanha.gmUid === conta.usuario?.uid)
  const jaEstou = $derived(!!campanha && !!conta.usuario && campanha.members.includes(conta.usuario.uid))

  $effect.pre(() => tema.usarDaCampanha(campanha?.theme ?? ''))

  onMount(async () => {
    if (!pode) return
    try {
      const { db, obterCampanha } = await apiCampanhas()
      campanha = await obterCampanha(db, id)
      if (!campanha) {
        estado = 'inexistente'
        return
      }
      fichas = await minhasFichasNaConta()
      // Sugere a ficha que já está nesta campanha, ou a única que a pessoa tem.
      escolhida = fichas.find((f) => f.campaignId === id)?.id ?? (fichas.length === 1 ? fichas[0].id : null)
      estado = 'pronto'
    } catch (e) {
      console.error(e)
      erro = mensagemAmigavel(e)
      estado = 'inexistente'
    }
  })

  async function entrarNela() {
    if (!campanha) return
    ocupado = true
    try {
      const { db, entrarNaCampanha } = await apiCampanhas()
      await entrarNaCampanha(db, quemSou(), campanha.id, codigo, escolhida)
      await recarregarCampanhas()
      avisar({ tipo: 'info', titulo: `Você entrou em ${campanha.name}` })
      irPara({ pagina: 'campanha', id: campanha.id })
    } catch (e) {
      console.error(e)
      const codigoErro = (e as { code?: string }).code
      avisar({
        tipo: 'erro',
        titulo: 'Não foi possível entrar',
        texto:
          codigoErro === 'permission-denied'
            ? 'Este link de convite não vale mais. Peça um link novo ao mestre.'
            : mensagemAmigavel(e),
      })
    } finally {
      ocupado = false
    }
  }
</script>

<svelte:head><title>Convite · {NOME_SITE}</title></svelte:head>

<div class="pagina">
  {#if !pode}
    <h1>Convite para campanha</h1>
    <AvisoConta acao="aceitar o convite" />
  {:else if estado === 'carregando'}
    <p class="vazio">Abrindo convite…</p>
  {:else if estado === 'inexistente' || !campanha}
    <div class="painel vazio">
      <p>{erro || 'Esta campanha não existe mais. Peça um link novo ao mestre.'}</p>
      <a href="#/campanhas">Ver suas campanhas</a>
    </div>
  {:else}
    <section class="painel">
      {#if campanha.photo}<div class="capa"><CapaCampanha {campanha} /></div>{/if}
      <p class="fraco">Convite para a campanha</p>
      <h1>{campanha.name}</h1>
      <p class="fraco">Mestre: {campanha.gmName || 'sem nome'}</p>

      {#if souMestre}
        <p>Você é o mestre desta campanha. Mande este link para os jogadores.</p>
        <a class="botao-link" href={enderecoDa({ pagina: 'campanha', id: campanha.id })}>Abrir a campanha</a>
      {:else if jaEstou}
        <p>Você já está nesta campanha.</p>
        <a class="botao-link" href={enderecoDa({ pagina: 'campanha', id: campanha.id })}>Abrir a campanha</a>
      {:else}
        <h2 class="titulo-secao">Qual ficha você vai jogar?</h2>
        {#if !fichas.length}
          <p class="fraco">
            Você ainda não tem fichas na sua conta. Pode entrar agora e escolher a ficha depois, na página da campanha.
          </p>
        {/if}
        <EscolherFicha {fichas} campanhaId={campanha.id} bind:escolhida />
        <p class="fraco pequeno">O mestre vai ver esta ficha no Escudo do Mestre, mesmo se ela for privada.</p>
        <div class="acoes">
          <a href="#/">Agora não</a>
          <button class="botao-primario" onclick={entrarNela} disabled={ocupado}>
            {ocupado ? 'Entrando…' : 'Entrar na campanha'}
          </button>
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .pagina {
    max-width: 560px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .capa {
    margin-bottom: var(--space-3);
    overflow: hidden;
    border-radius: var(--raio-p);
  }
  h1 {
    margin-bottom: var(--space-1);
  }
  h2 {
    margin-top: var(--space-4);
  }
  .fraco {
    color: var(--texto-fraco);
  }
  .pequeno {
    font-size: var(--texto-p);
    margin-top: var(--space-2);
  }
  .acoes {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: var(--space-4);
    margin-top: var(--space-4);
  }
  .botao-link {
    display: inline-block;
    margin-top: var(--space-2);
  }
</style>
