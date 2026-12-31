<script lang="ts">
  // Mesa virtual (`#/mesa/:codigo`). O mestre abre o mapa que está neste aparelho; quem tem o link
  // digita um nome e entra, sem precisar de conta.
  import { onDestroy, onMount } from 'svelte'
  import { paginaDeOrigem } from '../lib/aba'
  import { conta } from '../lib/conta.svelte'
  import { avisar, enderecoDa, irPara } from '../lib/estado.svelte'
  import { NOME_SITE } from '../lib/marca'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { nomeCondicao } from '../lib/condicoes'
  import { TURNOS_PARA_MORRER } from '../lib/mesa/iniciativa'
  import { SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'
  import type { Mesa } from '../lib/mesa/sinal'
  import { guardarMesa, mesaGuardada } from '../lib/mesa/semInternet'
  import { aoMudarInternet, comInternet, ehFaltaDeInternet, internet, vigiarInternet } from '../lib/internet.svelte'
  import FraseSemInternet from '../mesa/FraseSemInternet.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
  import { calarTemas } from '../lib/temaMusical.svelte'
  import MesaAberta from '../mesa/MesaAberta.svelte'

  let { id }: { id: string } = $props()

  const CHAVE_NOME = 'ficha-op:mesa-nome'

  let mesa = $state.raw<Mesa | null>(null)
  let estado = $state<'carregando' | 'nome' | 'mestre' | 'jogador' | 'erro' | 'semInternet'>('carregando')
  let erro = $state('')
  let nome = $state(localStorage.getItem(CHAVE_NOME) ?? conta.usuario?.nome.split(' ')[0] ?? '')
  let mestre = $state.raw<SalaMestre | null>(null)
  let jogador = $state.raw<SalaJogador | null>(null)
  let saiu = false

  // O tema da campanha vale na mesa para quem é dela e entrou com a conta.
  $effect.pre(() => tema.usarDaCampanha(conta.campanhas.find((c) => c.id === mesa?.campaignId)?.theme ?? ''))

  async function api() {
    const { servicos } = await import('../lib/firebase')
    return { db: servicos().db, ...(await import('../lib/mesa/sinal')) }
  }

  onMount(() => {
    const paradas = [calarTemas(), vigiarInternet(), aoMudarInternet((fora) => !fora && estado === 'semInternet' && void abrir())]
    void abrir()
    return () => paradas.forEach((p) => p())
  })

  async function abrir() {
    estado = 'carregando'
    try {
      if (!conta.disponivel) throw new Error('A mesa só funciona no site publicado, com a conta ligada.')
      const { db, obterMesa } = await api()
      const m = await comInternet(() => obterMesa(db, id)).catch(async (e) => {
        // O mestre abre com o que está neste aparelho; os outros dependem dele.
        const daqui = ehFaltaDeInternet(e) && (await mesaGuardada(id).catch(() => null))
        if (daqui && daqui.gmUid === conta.usuario?.uid) return daqui
        throw e
      })
      if (saiu) return
      if (!m) throw new Error('Este link não vale mais. Peça um link novo ao mestre.')
      mesa = m
      if (conta.permitido && m.gmUid === conta.usuario?.uid) await mestrar(m)
      else estado = 'nome'
    } catch (e) {
      if (saiu) return
      if (internet.fora) return void (estado = 'semInternet')
      console.error(e)
      erro = mensagemAmigavel(e)
      estado = 'erro'
    }
  }

  async function mestrar(m: Mesa) {
    const { db } = await api()
    const sala = new SalaMestre(db, m)
    sala.aoErro = (titulo, e) => {
      console.error(e)
      avisar({ tipo: 'erro', titulo, texto: mensagemAmigavel(e) })
    }
    sala.aoEntrarFicha = (nome) =>
      avisar({ tipo: 'info', titulo: `${nome} entrou na campanha`, texto: 'Para adicionar à mesa, use o botão Token.' })
    sala.aoEnviar = ({ fichas, recusadas }, nomes) => {
      if (fichas.length) avisar({ tipo: 'info', titulo: 'A internet voltou', texto: `As mudanças foram para a conta: ${nomes(fichas).join(', ')}.` })
      if (recusadas.length) avisar({ tipo: 'erro', titulo: 'Algumas mudanças não foram para a conta', texto: `${nomes(recusadas).join(', ') || 'Uma ficha'}: o dono pode ter apagado a ficha ou deixado de permitir que o mestre a edite.` }, 15_000)
    }
    // Quem espera já aparece em `Esperando.svelte`: outro aviso só cobriria o mapa.
    sala.aoTerminarVez = (nome, acabaram, espera) => (!espera || acabaram.length) && avisar({ tipo: 'info', titulo: espera ? 'Condição acabou' : `${nome} terminou a vez`, ...(acabaram.length ? { texto: `Acabou: ${acabaram.map((a) => `${nomeCondicao(a.chave)} (${a.nome})`).join('; ')}` } : {}) })
    // O primeiro e o segundo turno aparecem na ordem de iniciativa, sem aviso por cima do cartão.
    sala.aoSofrerAcordado = (nome, sigla, saiu) => avisar({ tipo: 'info', titulo: `${nome}: −2 de ${sigla}`, texto: `Apego Angustiado: acabou a rodada morrendo e acordado.${saiu ? '' : ' A ficha não deixa você mudar: anote à mão.'}` })
    sala.aoComecarMorrendo = (nome, turnos) => turnos >= TURNOS_PARA_MORRER && avisar({ tipo: 'erro', titulo: `${nome} começou o terceiro turno morrendo`, texto: 'Pela regra, morre agora. A decisão é sua.' }, 12_000)
    sala.aoAgir = (nome, como) => como === 'preparar' && avisar({ tipo: 'info', titulo: `${nome} usa a ação preparada` }, 10_000)
    sala.aoAjudar = (titulo, texto, desfazer) => avisar({ tipo: 'info', titulo, texto, ...(desfazer && { acao: { nome: 'Desfazer', fazer: desfazer } }) }, 10_000)
    sala.aoChegarNoPino = (titulo) => avisar({ tipo: 'info', titulo }, 10_000)
    if (saiu) return
    mestre = sala
    await sala.iniciar()
    if (!saiu) estado = 'mestre'
    guardarMesa(m).catch((e) => console.error('Falha ao guardar a mesa para usar sem internet', e))
  }

  async function entrar(e: SubmitEvent) {
    e.preventDefault()
    const limpo = nome.trim().slice(0, 40)
    if (!limpo) return
    localStorage.setItem(CHAVE_NOME, limpo)
    const { db } = await api()
    const { servicos } = await import('../lib/firebase')
    if (saiu || jogador) return
    jogador = new SalaJogador(db, id, limpo, () => servicos().auth.currentUser?.uid)
    jogador.aoAjuda = (titulo, texto) => avisar({ tipo: 'info', titulo, texto }, 12_000)
    jogador.iniciar()
    estado = 'jogador'
  }

  async function trocarLink() {
    const { db, trocarLinkDaMesa } = await api()
    const nova = await comInternet(() => trocarLinkDaMesa(db, mesa!))
    irPara({ pagina: 'mesa', id: nova.id })
    avisar({ tipo: 'info', titulo: 'Link novo pronto', texto: 'Copie e mande de novo para os jogadores.' })
  }

  /** Se a mesa abriu numa aba só dela, sair fecha a aba e volta para a página da campanha. */
  async function sair(e: MouseEvent) {
    const origem = paginaDeOrigem()
    if (!origem || e.ctrlKey || e.metaKey || e.shiftKey) return // o link leva para a campanha aqui mesmo
    e.preventDefault()
    saindo()
    saiu = true
    // Espera a gravação terminar, mas não prende a pessoa se a internet estiver fora.
    await Promise.race([mestre?.encerrar(), new Promise((ok) => setTimeout(ok, 1500))])
    origem.focus()
    window.close()
    // O navegador não deixou fechar.
    setTimeout(() => (location.hash = voltar), 300)
  }

  function saindo() {
    mestre?.sair()
    jogador?.sair()
  }

  /** O navegador guardou a página inteira e a trouxe de volta, com as ligações já fechadas. */
  function voltou(e: PageTransitionEvent) {
    if (!e.persisted) return
    if (mestre) location.reload()
    else jogador?.tentarDeNovo()
  }

  // Só com os emuladores: os testes do navegador (`ferramentas/teste-mesa`) olham a sala por aqui.
  if (import.meta.env.MODE === 'emulador') $effect(() => void Object.assign(window, { mesaTeste: mestre ?? jogador }))

  onDestroy(() => {
    saiu = true
    mestre?.encerrar()
    jogador?.encerrar()
  })

  const voltar = $derived(
    mesa && conta.campanhas.some((c) => c.id === mesa!.campaignId) ? enderecoDa({ pagina: 'campanha', id: mesa.campaignId }) : '#/',
  )
</script>

<svelte:head><title>{mesa ? `${mesa.name} · Mesa` : 'Mesa'} · {NOME_SITE}</title></svelte:head>
<!-- No celular a página pode ser encerrada escondida, sem outro aviso. -->
<svelte:document onvisibilitychange={() => document.visibilityState === 'hidden' && mestre?.gravar()} />
<svelte:window onpagehide={saindo} onpageshow={voltou} />

<div class="tela">
  {#if estado === 'mestre' && mestre && !mestre.substituida}
    <MesaAberta sala={mestre} {mestre} {voltar} {sair} {trocarLink} campanha={mesa!.campaignId} />
  {:else if estado === 'jogador' && jogador && (jogador.situacao === 'conectado' || jogador.reconectando)}
    <MesaAberta sala={jogador} {jogador} {voltar} {sair} campanha={mesa!.campaignId} />
  {:else}
    <div class="painel centro">
      <span class="simbolo"><Simbolo elemento={tema.atual} tamanho={110} selo /></span>
      {#if mesa}<h1>{mesa.name}</h1>{/if}
      {#if estado === 'semInternet' || (internet.fora && jogador)}
        <FraseSemInternet />
        <p>A mesa abre sozinha quando a internet voltar.</p>
      {:else if estado === 'erro'}
        <p>{erro}</p>
        <a href="#/">Ir para o início</a>
      {:else if estado === 'mestre'}
        <p>Esta mesa foi aberta em outra janela ou aparelho.</p>
        <button class="botao-primario" onclick={() => location.reload()}>Usar aqui</button>
      {:else if estado === 'nome'}
        <form onsubmit={entrar}>
          <label>
            Seu nome na mesa
            <!-- svelte-ignore a11y_autofocus -->
            <input bind:value={nome} maxlength="40" required autofocus />
          </label>
          <button class="botao-primario" disabled={!nome.trim()}>Entrar na mesa</button>
        </form>
      {:else if jogador?.situacao === 'aguardando'}
        <p>O mestre ainda não abriu a mesa. Você entra sozinho quando ele abrir.</p>
      {:else if jogador?.situacao === 'tirado'}
        <p>O mestre tirou você da mesa. Se foi engano, fale com ele.</p>
        <a href="#/">Ir para o início</a>
      {:else if jogador?.situacao === 'inexistente'}
        <p>Este link não vale mais. Peça um link novo ao mestre.</p>
      {:else if jogador?.situacao === 'falhou'}
        <p>Não foi possível conectar com o mestre. Confira se ele está com a mesa aberta. Algumas redes também bloqueiam a conexão direta: se for o caso, tente outra internet, como a do celular.</p>
        <button class="botao-primario" onclick={() => jogador?.tentarDeNovo()}>Tentar de novo</button>
      {:else}
        <p>{jogador ? 'Conectando com o mestre…' : 'Abrindo a mesa…'}</p>
      {/if}
      {#if estado !== 'erro'}<a href={voltar} onclick={sair}>Sair</a>{/if}
    </div>
  {/if}
</div>

<style>
  .tela {
    position: fixed;
    inset: 0;
    z-index: 35;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    background: var(--fundo-pagina), var(--bg);
  }
  .simbolo {
    color: var(--destaque-forte);
  }
  .centro {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: min(400px, 100%);
    text-align: center;
  }
  h1 {
    overflow-wrap: anywhere;
  }
  form,
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  form {
    gap: var(--space-3);
    text-align: left;
  }
</style>
