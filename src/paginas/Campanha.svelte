<script lang="ts">
  import { NOME_SITE } from '../lib/marca'
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  // Página da campanha. Mestre: convite, Escudo do Mestre, jogadores, rolagem (também secreta).
  // Jogador: escolher a ficha, ver os jogadores e o log ao vivo, sair.
  import { onDestroy, onMount, untrack } from 'svelte'
  import { podeEditar } from '../lib/acesso'
  import { abrirAbaDaMesa } from '../lib/aba'
  import { ativarCampanha, campanhaAtiva } from '../lib/campanhaAtiva.svelte'
  import { LIMITE_IMAGEM_CAMPANHA, linkConvite, type Campanha, type Membro } from '../lib/campanhaMapeamento'
  import type { MudancaCampanha } from '../lib/campanhas'
  import { apiCampanhas, conta, minhasFichasNaConta, quemSou, recarregarCampanhas, usuarioAcesso } from '../lib/conta.svelte'
  import type { Agente } from '../lib/esquema'
  import { avisar, enderecoDa, irPara, log } from '../lib/estado.svelte'
  import { comInternet, conferirInternet, ehFaltaDeInternet, internet } from '../lib/internet.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { ultimaPresenca } from '../lib/mesa/presenca'
  import { mesaGuardadaDaCampanha } from '../lib/mesa/semInternet'
  import FraseSemInternet from '../mesa/FraseSemInternet.svelte'
  import { documentoParaAgente, metaDoAgente, type DocumentoFicha } from '../lib/nuvemMapeamento'
  import { rolarLivre } from '../lib/rolagens'
  import { reduzirAteCaber } from '../lib/imagens'
  import { tema } from '../lib/tema.svelte'
  import { nomeTema, type Tema } from '../lib/temas'
  import AtalhoDados from '../componentes/AtalhoDados.svelte'
  import AvisoConta from '../campanha/AvisoConta.svelte'
  import CapaCampanha from '../campanha/CapaCampanha.svelte'
  import CartaoEscudo from '../campanha/CartaoEscudo.svelte'
  import EscolherFicha from '../campanha/EscolherFicha.svelte'
  import EditorFoto from '../componentes/EditorFoto.svelte'
  import Icone from '../componentes/Icone.svelte'
  import MenuMais from '../componentes/MenuMais.svelte'
  import Modal from '../componentes/Modal.svelte'
  import LogLista from '../componentes/LogLista.svelte'
  import SeletorTema from '../componentes/SeletorTema.svelte'

  let { id }: { id: string } = $props()

  let estado = $state<'carregando' | 'pronto' | 'inexistente'>('carregando')
  let campanha = $state<Campanha | null>(null)
  let membros = $state<Membro[]>([])
  let escudo = $state<{ agente: Agente; doc: DocumentoFicha }[]>([])
  let minhas = $state<Agente[]>([])
  let escolhida = $state<string | null>(null)
  let link = $state('')
  let expressao = $state('')
  let ocupado = $state(false)
  let imagemAberta = $state(false)
  let temaAberto = $state(false)
  let conviteAberto = $state(false)

  const pode = $derived(!!conta.usuario && conta.permitido)
  const uid = $derived(conta.usuario?.uid ?? '')
  const souMestre = $derived(!!campanha && campanha.gmUid === uid)
  const participo = $derived(!!campanha && (souMestre || campanha.members.includes(uid)))
  const vinculadas = $derived(minhas.filter((f) => f.campaignId === id))

  // Antes de a campanha chegar, vale o que a lista de campanhas já sabe, para a página não piscar.
  const temaDela = $derived((campanha ?? conta.campanhas.find((c) => c.id === id))?.theme ?? '')
  $effect.pre(() => tema.usarDaCampanha(temaDela))

  const paradas: (() => void)[] = []
  let desativarLog: (() => void) | undefined

  onMount(() => {
    const demora = setTimeout(() => estado === 'carregando' && void conferirInternet(), 3000)
    return () => clearTimeout(demora)
  })

  let comecou = false
  $effect(() => {
    if (internet.fora || comecou) return
    comecou = true
    untrack(() => void abrir())
  })

  async function abrir() {
    if (!pode) return
    try {
      const api = await apiCampanhas()
      let primeira = true
      paradas.push(
        api.observarCampanha(
          api.db,
          id,
          async (c) => {
            campanha = c
            const participa = !!c && (c.gmUid === uid || c.members.includes(uid))
            // Saiu, foi retirado ou a campanha foi apagada com a página aberta: volta ao log deste aparelho.
            if (!participa && desativarLog) {
              desativarLog()
              desativarLog = undefined
              recarregarCampanhas()
            }
            if (!c) {
              estado = 'inexistente'
              return
            }
            if (participa) membros = await api.listarMembros(api.db, id).catch(() => [])
            if (primeira) {
              primeira = false
              if (participa) await iniciar(c)
            }
            estado = 'pronto'
          },
          (e) => {
            console.error(e)
            estado = 'inexistente'
          },
        ),
      )
    } catch (e) {
      console.error(e)
      estado = 'inexistente'
    }
  }

  async function iniciar(c: Campanha) {
    const api = await apiCampanhas()
    desativarLog = await ativarCampanha(c)
    if (c.gmUid === uid) {
      paradas.push(
        api.observarFichasDaCampanha(
          api.db,
          id,
          async (lista) => {
            const convertidas: { agente: Agente; doc: DocumentoFicha }[] = []
            for (const { id: fichaId, doc } of lista) {
              try {
                convertidas.push({ agente: await documentoParaAgente(doc, new Map()), doc })
              } catch (e) {
                console.error(`Ficha ${fichaId} ilegível`, e)
              }
            }
            escudo = convertidas.sort((a, b) => (a.agente.info.name || '').localeCompare(b.agente.info.name || '', 'pt-BR'))
          },
          (e) => console.error('Falha ao acompanhar as fichas da campanha', e),
        ),
      )
      api
        .codigoConvite(api.db, id)
        .then((codigo) => (link = linkConvite(location.href, id, codigo)))
        .catch((e) => console.error(e))
    }
    await carregarMinhas()
  }

  async function carregarMinhas() {
    try {
      minhas = await minhasFichasNaConta()
      escolhida = minhas.find((f) => f.campaignId === id)?.id ?? null
    } catch (e) {
      console.error(e)
    }
  }

  onDestroy(() => {
    paradas.forEach((p) => p())
    desativarLog?.()
  })

  async function executar(titulo: string, acao: () => Promise<void>) {
    ocupado = true
    try {
      await acao()
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo, texto: mensagemAmigavel(e) })
    } finally {
      ocupado = false
    }
  }

  async function copiarLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      avisar({ tipo: 'info', titulo: 'Link copiado', texto: 'Mande para os jogadores (WhatsApp, Discord...).' })
    } catch {
      avisar({ tipo: 'erro', titulo: 'Não foi possível copiar', texto: 'Selecione o link e copie à mão.' })
    }
  }

  async function trocarLink() {
    if (!(await confirmar('Gerar um link novo? O link antigo para de funcionar; quem já entrou continua na campanha.', { botao: 'Gerar link novo' }))) return
    executar('Não foi possível gerar o link', async () => {
      const { db, trocarConvite } = await apiCampanhas()
      link = linkConvite(location.href, id, await trocarConvite(db, id))
      avisar({ tipo: 'info', titulo: 'Link novo pronto', texto: 'Copie e mande de novo para quem ainda não entrou.' })
    })
  }

  function abrirMesa() {
    const aba = abrirAbaDaMesa(id)
    executar('Não foi possível abrir a mesa', async () => {
      const { db } = await apiCampanhas()
      const { mesaDaCampanha, criarMesa } = await import('../lib/mesa/sinal')
      const mesa = await comInternet(async () => (await mesaDaCampanha(db, id)) ?? (souMestre ? await criarMesa(db, campanha!) : null)).catch(async (e) => {
        // Sem internet, o mestre abre a que já usou neste aparelho.
        const daqui = ehFaltaDeInternet(e) && (await mesaGuardadaDaCampanha(id))
        if (daqui) return daqui
        throw e
      })
      if (mesa) aba.ir(enderecoDa({ pagina: 'mesa', id: mesa.id }))
      else avisar({ tipo: 'info', titulo: 'O mestre ainda não criou a mesa' })
    }).finally(() => aba.desistir())
  }

  function usarFicha() {
    executar('Não foi possível trocar a ficha', async () => {
      const { db, vincularFicha } = await apiCampanhas()
      await vincularFicha(db, id, escolhida, vinculadas.map((f) => f.id))
      await carregarMinhas()
      avisar({ tipo: 'info', titulo: escolhida ? 'Ficha escolhida' : 'Ficha tirada da campanha' })
    })
  }

  async function retirar(m: Membro) {
    if (!campanha) return
    if (!(await confirmar(`Tirar ${m.name} da campanha? A ficha dele continua com ele; para voltar, ele precisa de um convite novo. Os links de convite e da mesa que você já mandou deixam de valer.`, { botao: 'Tirar da campanha', perigo: true }))) return
    executar('Não foi possível tirar o jogador', async () => {
      const { db, retirarDaCampanha, trocarMesaDaCampanha, codigoConvite } = await apiCampanhas()
      await retirarDaCampanha(db, id, m.uid, quemSou().uid)
      link = linkConvite(location.href, id, await codigoConvite(db, id))
      const mesa = await trocarMesaDaCampanha(db, id)
      avisar(
        mesa === 'aberta'
          ? { tipo: 'info', titulo: `${m.name} saiu da campanha`, texto: 'A mesa está aberta e o link dela continua o mesmo. Para trocar, use "Gerar link novo" na mesa.' }
          : { tipo: 'info', titulo: `${m.name} saiu da campanha`, texto: 'Os links antigos não valem mais. Mande os novos a quem ainda precisar.' },
      )
    })
  }

  async function sair() {
    if (!campanha) return
    if (!(await confirmar(`Sair de "${campanha.name}"? Sua ficha sai da campanha e o mestre deixa de vê-la.`, { botao: 'Sair', perigo: true }))) return
    executar('Não foi possível sair', async () => {
      const { db, vincularFicha, retirarDaCampanha } = await apiCampanhas()
      if (vinculadas.length) await vincularFicha(db, id, null, vinculadas.map((f) => f.id))
      await retirarDaCampanha(db, id, quemSou().uid, quemSou().uid)
      await recarregarCampanhas()
      irPara({ pagina: 'campanhas' })
    })
  }

  async function apagar() {
    if (!campanha) return
    const nome = campanha.name
    if (!(await confirmar(`Apagar a campanha "${nome}" para sempre? Some o log de rolagens e a lista de jogadores. As fichas continuam com os donos.`, { botao: 'Apagar campanha', perigo: true }))) return
    if (!campanha) return
    executar('Não foi possível apagar a campanha', async () => {
      const { db, apagarCampanha } = await apiCampanhas()
      paradas.forEach((p) => p())
      paradas.length = 0
      desativarLog?.()
      await apagarCampanha(db, quemSou(), campanha!)
      await recarregarCampanhas()
      avisar({ tipo: 'info', titulo: `Campanha "${nome}" apagada` })
      irPara({ pagina: 'campanhas' })
    })
  }

  async function renomear() {
    if (!campanha) return
    const novo = (await perguntar('Novo nome da campanha', campanha.name))?.trim()
    if (!novo || !campanha || novo === campanha.name) return
    executar('Não foi possível renomear', async () => {
      const { db, renomearCampanha } = await apiCampanhas()
      await renomearCampanha(db, id, novo)
      await recarregarCampanhas()
    })
  }

  function mudar(mudanca: MudancaCampanha) {
    if (!campanha) return
    const antes = campanha
    campanha = { ...campanha, ...mudanca }
    executar('Não foi possível mudar a campanha', async () => {
      try {
        const api = await apiCampanhas()
        await api.mudarCampanha(api.db, id, mudanca)
      } catch (e) {
        campanha = antes
        throw e
      }
      await recarregarCampanhas()
    })
  }

  function rolar(e: SubmitEvent) {
    e.preventDefault()
    if (expressao.trim() && rolarLivre(expressao)) expressao = ''
  }

  const nomeDoJogador = (ownerId: string | null, ownerName: string) =>
    ownerId === campanha?.gmUid ? `${ownerName || 'Mestre'} (mestre)` : membros.find((m) => m.uid === ownerId)?.name || ownerName
  const fichasDo = (uidJogador: string) => escudo.filter((f) => f.doc.ownerId === uidJogador).map((f) => f.agente.info.name || 'Agente sem nome')
</script>

<svelte:head><title>{campanha ? `${campanha.name} · Campanha` : 'Campanha'} · {NOME_SITE}</title></svelte:head>

{#if !pode}
  <div class="estreita"><AvisoConta acao="abrir a campanha" /></div>
{:else if internet.fora && !campanha}
  <div class="painel vazio estreita">
    <FraseSemInternet />
    {#if conta.mestreDe.includes(id)}
      <p>Os mapas estão neste aparelho: dá para jogar mesmo assim.</p>
      <button class="botao-primario" onclick={abrirMesa} disabled={ocupado}>Abrir a mesa</button>
    {:else}
      <p>A campanha abre sozinha quando a internet voltar.</p>
    {/if}
  </div>
{:else if estado === 'carregando'}
  <p class="vazio">Abrindo campanha…</p>
{:else if estado === 'inexistente' || !campanha}
  <div class="painel vazio estreita">
    <p>Esta campanha não existe mais ou não está visível para você.</p>
    <a href="#/campanhas">Ver suas campanhas</a>
  </div>
{:else if !participo}
  <div class="painel vazio estreita">
    <p>Você não participa de "{campanha.name}". Para entrar, peça o link de convite ao mestre.</p>
    <a href="#/campanhas">Ver suas campanhas</a>
  </div>
{:else}
  <div class="barra">
    <a class="voltar" href="#/campanhas"><Icone nome="voltar" tamanho={16} /> Campanhas</a>
  </div>

  <header class="cabecalho">
    {#if campanha.photo}<div class="capa"><CapaCampanha {campanha} /></div>{/if}
    <div class="titulo">
      <h1>{campanha.name}</h1>
      <p class="fraco">
        {souMestre ? 'Você é o mestre' : `Mestre: ${campanha.gmName || 'sem nome'}`} ·
        {campanha.members.length} {campanha.members.length === 1 ? 'jogador' : 'jogadores'}
      </p>
      {#if campanha.ritualTest}<p class="fraco">Teste de Ocultismo obrigatório ao conjurar.</p>{/if}
    </div>
    {#if souMestre}
      <div class="mudar">
        <button class="botao-primario" onclick={abrirMesa} disabled={ocupado}><Icone nome="mapa" tamanho={16} /> Abrir a mesa</button>
        <button onclick={() => (conviteAberto = true)}><Icone nome="link" tamanho={16} /> Convidar</button>
        <MenuMais
          rotulo="Mudar a campanha"
          opcoes={[
            { nome: campanha.photo ? 'Mudar imagem' : 'Adicionar imagem', icone: 'imagem', acao: () => (imagemAberta = true), desligada: ocupado },
            { nome: 'Tema da campanha', detalhe: campanha.theme ? nomeTema(campanha.theme) : 'Igual ao site', icone: 'paleta', acao: () => (temaAberto = true), desligada: ocupado },
            campanha.ritualTest
              ? { nome: 'Não exigir teste de Ocultismo', detalhe: 'Cada jogador volta a escolher na própria ficha.', icone: 'ritual', acao: () => mudar({ ritualTest: false }), desligada: ocupado }
              : { nome: 'Exigir teste de Ocultismo', detalhe: 'Ao conjurar, em todas as fichas da campanha. Falhar custa Sanidade.', icone: 'ritual', acao: () => mudar({ ritualTest: true }), desligada: ocupado },
            { nome: 'Renomear', icone: 'lapis', acao: renomear, desligada: ocupado },
          ]}
        />
      </div>
    {/if}
  </header>

  <div class="layout">
    <div class="principal">
      {#if souMestre}
        <section>
          <h2 class="titulo-secao"><Icone nome="escudo" tamanho={20} /> Escudo do Mestre</h2>
          {#if escudo.length}
            <div class="grade-escudo">
              {#each escudo as f (f.agente.id)}
                <CartaoEscudo
                  agente={f.agente}
                  jogador={nomeDoJogador(f.doc.ownerId, f.doc.ownerName)}
                  presenca={ultimaPresenca(log.campanha?.rolagens ?? [], f.agente.id)}
                  editavel={podeEditar(metaDoAgente(f.agente), usuarioAcesso())}
                />
              {/each}
            </div>
          {:else}
            <p class="painel vazio">
              Nenhuma ficha nesta campanha ainda. Toque em "Convidar" e mande o link aos jogadores. Quando os jogadores entrarem e escolherem a ficha, ela aparece aqui.
            </p>
          {/if}
          <p class="fraco pequeno">
            Para adicionar uma ficha sua (um NPC, por exemplo), abra a ficha, clique em Compartilhamento e escolha esta campanha.
          </p>
        </section>
      {:else}
        <section class="painel mesa">
          <div>
            <h2 class="titulo-secao"><Icone nome="mapa" tamanho={20} /> Mesa</h2>
            <p class="fraco">O mapa e os tokens da sessão, ao vivo. Abre em outra aba.</p>
          </div>
          <button class="botao-primario abrir-mesa" onclick={abrirMesa} disabled={ocupado}>Entrar na mesa</button>
        </section>
        <section class="painel">
          <h2 class="titulo-secao">Sua ficha nesta campanha</h2>
          {#if vinculadas.length}
            <p>
              Jogando com
              {#each vinculadas as f, i (f.id)}{i ? ', ' : ''}<a href={enderecoDa({ pagina: 'ficha', id: f.id })}>{f.info.name || 'Agente sem nome'}</a>{/each}.
              Abra a ficha para rolar: os resultados aparecem para todos da campanha.
            </p>
          {:else}
            <p class="fraco">Você ainda não escolheu uma ficha para esta campanha.</p>
          {/if}
          <details open={!vinculadas.length}>
            <summary>{vinculadas.length ? 'Trocar de ficha' : 'Escolher ficha'}</summary>
            {#if !minhas.length}
              <p class="fraco">Você não tem fichas na sua conta. Crie uma ou envie uma deste aparelho para a conta.</p>
            {/if}
            <EscolherFicha fichas={minhas} campanhaId={id} bind:escolhida textoNenhuma="Nenhuma ficha" />
            <div class="acoes">
              <button class="botao-primario" onclick={usarFicha} disabled={ocupado}>Salvar escolha</button>
            </div>
          </details>
        </section>
      {/if}

      <section class="painel">
        <h2 class="titulo-secao"><Icone nome="pessoas" tamanho={20} /> Jogadores</h2>
        <ul class="membros">
          <li>
            <span><strong>{campanha.gmName || 'Mestre'}</strong> <small class="fraco">mestre</small></span>
          </li>
          {#each membros as m (m.uid)}
            <li>
              <span>
                <strong>{m.name}</strong>
                {#if souMestre}
                  <small class="fraco">{fichasDo(m.uid).join(', ') || 'sem ficha escolhida'}</small>
                {/if}
              </span>
              {#if souMestre}
                <button class="botao-perigo" onclick={() => retirar(m)} disabled={ocupado}>Tirar da campanha</button>
              {:else if m.uid === uid}
                <small class="fraco">você</small>
              {/if}
            </li>
          {:else}
            <li class="fraco">Ninguém entrou ainda.</li>
          {/each}
        </ul>
      </section>

      <section class="painel zona-perigo">
        {#if souMestre}
          <button class="botao-perigo" onclick={apagar} disabled={ocupado}><Icone nome="lixeira" tamanho={14} /> Apagar campanha</button>
        {:else}
          <button class="botao-perigo" onclick={sair} disabled={ocupado}>Sair da campanha</button>
        {/if}
      </section>
    </div>

    <aside class="painel log">
      <div class="log-topo">
        <h2 class="titulo-secao">Rolagens · ao vivo</h2>
      </div>
      <LogLista
        rolagens={log.campanha?.rolagens ?? []}
        carregando={log.campanha?.carregando ?? true}
        vazio="Nenhuma rolagem ainda. As rolagens das fichas da campanha aparecem aqui para todos."
      />
      <form class="rolar" onsubmit={rolar}>
        <input bind:value={expressao} placeholder="Ex.: 2d20+5" aria-label="Rolagem livre" />
        <button class="botao-primario" disabled={!expressao.trim()}><Icone nome="d20" tamanho={14} /> Rolar</button>
      </form>
      <AtalhoDados />
      {#if souMestre}
        <label class="secreta">
          <input type="checkbox" bind:checked={campanhaAtiva.secreta} />
          <Icone nome="olho-fechado" tamanho={14} /> Rolagem secreta (só você vê)
        </label>
      {/if}
    </aside>
  </div>

  {#if souMestre}
    <Modal aberto={conviteAberto} titulo="Convidar jogadores" onfechar={() => (conviteAberto = false)}>
      <p class="fraco">Mande este link para cada jogador. Quem abrir escolhe a ficha e entra na campanha.</p>
      <div class="convite">
        <input readonly value={link || 'Carregando link…'} aria-label="Link de convite" onfocus={(e) => e.currentTarget.select()} />
        <button class="botao-primario" onclick={copiarLink} disabled={!link}><Icone nome="copiar" tamanho={14} /> Copiar link</button>
        <button onclick={trocarLink} disabled={ocupado || !link} title="O link antigo para de funcionar">Gerar link novo</button>
      </div>
    </Modal>
    {#if imagemAberta}
      <EditorFoto
        foto={{ photoUrl: campanha.photo, photoFocus: campanha.photoFocus }}
        titulo="Imagem da campanha"
        coisa="imagem"
        dica="Arraste a imagem para escolher a parte que aparece."
        semFoto="Esta campanha está sem imagem."
        naFicha={false}
        reduzir={(arquivo) => reduzirAteCaber(arquivo, LIMITE_IMAGEM_CAMPANHA)}
        onfechar={() => (imagemAberta = false)}
        salvar={(f) => mudar({ photo: f.photoUrl, photoFocus: f.photoFocus })}
      />
    {/if}
    <SeletorTema
      aberto={temaAberto}
      onfechar={() => (temaAberto = false)}
      titulo="Tema da campanha"
      explicacao="Todos da campanha veem estas cores na página dela e na mesa. Fichas com tema próprio continuam com o delas."
      escolhido={campanha.theme}
      podeSeguirSite
      escolher={(t: Tema | '') => mudar({ theme: t })}
    />
  {/if}
{/if}

<style>
  .estreita {
    max-width: 560px;
    margin: 0 auto;
  }
  .barra {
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
  .cabecalho {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }
  .capa {
    flex: 0 0 300px;
    overflow: hidden;
    border: 2px solid var(--destaque);
    border-radius: var(--raio);
  }
  .titulo {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .mudar {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
  }
  .mudar > button {
    min-height: 44px;
  }
  .mudar > :global(.abrir) {
    min-width: 44px;
    min-height: 44px;
  }
  .mudar > :global(button) {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  h1 {
    margin-bottom: var(--space-1);
  }
  .titulo-secao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .fraco {
    color: var(--texto-fraco);
  }
  .pequeno {
    font-size: var(--texto-p);
    margin-top: var(--space-2);
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: var(--space-4);
    align-items: start;
  }
  .principal {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }
  .mesa {
    border-color: var(--destaque);
    background-color: var(--bg-elevado);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-3);
  }
  .abrir-mesa {
    flex: none;
    min-height: 44px;
    padding-inline: var(--space-5);
  }
  .mesa .titulo-secao {
    margin-bottom: var(--space-1);
  }
  .convite {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .convite input {
    flex: 1 1 240px;
    font-family: var(--fonte-mono);
    font-size: var(--texto-p);
  }
  .convite button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .grade-escudo {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
    gap: var(--space-3);
  }
  details summary {
    cursor: pointer;
    color: var(--destaque-forte);
    margin-bottom: var(--space-2);
  }
  .acoes {
    display: flex;
    justify-content: flex-end;
    margin-top: var(--space-3);
  }
  .membros {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .membros li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--borda);
  }
  .membros li:last-child {
    border-bottom: none;
  }
  .membros span {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .zona-perigo {
    display: flex;
    justify-content: flex-end;
  }
  .zona-perigo button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .log {
    position: sticky;
    top: var(--space-4);
    height: calc(100vh - 140px);
    min-height: 360px;
    display: flex;
    flex-direction: column;
    padding: 0;
    overflow: hidden;
  }
  .log-topo {
    padding: var(--space-3) var(--space-4) 0;
  }
  .log-topo .titulo-secao {
    margin-bottom: 0;
  }
  .rolar {
    display: flex;
    gap: var(--space-2);
    padding: var(--space-3);
    border-top: 1px solid var(--borda);
  }
  .rolar input {
    flex: 1;
  }
  .rolar button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .secreta {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--space-3) var(--space-3);
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  @media (max-width: 760px) {
    .cabecalho {
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-3);
    }
    .capa {
      flex: none;
    }
    .mudar {
      display: grid;
      grid-template-columns: 2fr 1fr auto;
      justify-content: stretch;
    }
    .mudar > button {
      justify-content: center;
      padding-inline: var(--space-1);
      white-space: nowrap;
    }
  }
  @media (max-width: 480px) {
    .mesa {
      flex-direction: column;
      align-items: stretch;
    }
  }
  @media (max-width: 1000px) {
    .layout {
      grid-template-columns: 1fr;
    }
    .log {
      position: static;
      height: 480px;
    }
  }
</style>
