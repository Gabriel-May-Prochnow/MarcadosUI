<script lang="ts">
  // Na vez do jogador: em quem ele mira, os ataques da ficha num toque e "Terminar a minha vez". Sem a conta
  // aberta ou sem ficha na campanha, só o alvo e o botão de terminar.
  import { armazenamentoNuvemDaConta, quemSou } from '../lib/conta.svelte'
  import { avisar, ficha as aberto } from '../lib/estado.svelte'
  import type { Agente, Ataque } from '../lib/esquema'
  import { comInternet } from '../lib/internet.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { alcanceDoAtaque, noAlcance } from '../lib/mesa/alcance'
  import type { Token } from '../lib/mesa/cena'
  import { TURNOS_PARA_MORRER, type ModoEspera } from '../lib/mesa/iniciativa'
  import type { SalaJogador } from '../lib/mesa/sala.svelte'
  import { rolarAtaqueDaFicha, rolarAtaqueDe } from '../lib/rolagens'
  import type { ChaveAba } from '../ficha/secoes'
  import Icone from '../componentes/Icone.svelte'
  import BotaoAtaque from './BotaoAtaque.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'
  import EscolherDefesa from './EscolherDefesa.svelte'
  import Esperar from './Esperar.svelte'

  let {
    jogador,
    token,
    ficha,
    aberta,
    campanha,
    alvo,
    abrirFicha,
    fechar,
  }: {
    jogador: SalaJogador
    /** O personagem da vez. */
    token: Token
    /** A ficha dele, se é desta conta. */
    ficha: string | null
    /** Há uma ficha aberta ao lado do mapa. */
    aberta: boolean
    campanha: string
    alvo: Token | undefined
    abrirFicha: (id: string, aba: ChaveAba) => void
    fechar: () => void
  } = $props()

  /** Segura o segundo toque, que rolaria de novo ou pularia a vez do seguinte. */
  const PAUSA = 1200

  let agente = $state.raw<Agente | null>(null)
  let falhou = $state(false)
  let esperando = $state(false)
  /** Morrendo ou inconsciente, não ataca; algum efeito pode deixar, então os ataques ficam a um toque. */
  const morrendo = $derived(token.condicoes.includes('morrendo'))
  let mostrarAtaques = $state(false)
  const semAgir = $derived((morrendo || token.condicoes.includes('inconsciente')) && !mostrarAtaques)

  $effect(() => {
    const id = ficha
    if (!id) return
    let parar: (() => void) | undefined
    let saiu = false
    falhou = false
    armazenamentoNuvemDaConta()
      .then(async (conta) => {
        const lida = await comInternet(() => conta.obter(id))
        if (saiu) return
        agente = lida ?? null
        falhou = !lida
        parar = conta.observar?.(id, (nova) => (agente = nova))
      })
      .catch((e) => {
        console.error('Falha ao ler a ficha da vez', e)
        falhou = !saiu
      })
    return () => {
      saiu = true
      parar?.()
    }
  })

  const ataques = $derived([...(agente?.attacks ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')))
  /** Com o alvo escolhido e o alcance conhecido, diz se chega nele. */
  const chega = (a: Ataque) => {
    const chave = alcanceDoAtaque(a)
    return !alvo || !chave || noAlcance(jogador.cena, token, chave).some((t) => t.id === alvo.id)
  }

  function pausa() {
    esperando = true
    setTimeout(() => (esperando = false), PAUSA)
  }

  async function atacar(ataque: Ataque) {
    if (esperando || !agente) return
    pausa()
    // Com a ficha aberta ao lado, vale o que está nela, até o que ainda não foi gravado.
    const daAberta = aberta && aberto.agente?.id === agente.id ? aberto.agente.attacks.find((a) => a.id === ataque.id) : undefined
    if (daAberta) return rolarAtaqueDaFicha(daAberta)
    const r = rolarAtaqueDe(agente, ataque)
    if (!r) return
    try {
      const { servicos } = await import('../lib/firebase')
      const { registrarNoLog } = await import('../lib/campanhas')
      await comInternet(() => registrarNoLog(servicos().db, campanha, r, quemSou(), false))
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo: 'O ataque não chegou à mesa', texto: mensagemAmigavel(e) })
    }
  }

  function esperar(como: ModoEspera) {
    if (esperando) return
    pausa()
    jogador.esperar(token.id, como)
  }

  function terminar() {
    if (esperando) return
    pausa()
    jogador.terminarVez(token.id)
  }
</script>

<CartaoDaVez nome="Sua vez" titulo={jogador.personagens.length > 1 && token.nome ? `Sua vez: ${token.nome}` : 'Sua vez'} {fechar}>
  {#if semAgir}
    <p role="status"><strong>{morrendo ? 'Você está morrendo' : 'Você está inconsciente'}</strong>{#if morrendo && token.turnosMorrendo}<br />Turno {token.turnosMorrendo} de {TURNOS_PARA_MORRER}{/if}</p>
    {#if morrendo}<p class="sem">Alguém precisa passar num teste de Medicina, DT 20.</p>{/if}
    <div class="atalhos"><button onclick={() => (mostrarAtaques = true)}>Mostrar os ataques</button></div>
  {:else}
  <p class:sem={!alvo} role="status">{#if alvo}Alvo: <strong>{alvo.nome || 'Token sem nome'}</strong>{:else}Toque no mapa em quem você vai atacar.{/if}</p>
  {#if ficha && agente}
    {#if ataques.length}
      <ul>
        {#each ataques as a (a.id)}
          <li>
            <BotaoAtaque nome={a.name || 'Ataque'} dano={a.damage} alcance={alcanceDoAtaque(a)} chega={chega(a)} desligado={esperando} usar={() => atacar(a)} />
          </li>
        {/each}
      </ul>
    {:else}
      <p class="sem">A ficha ainda não tem ataques.</p>
    {/if}
  {:else if ficha}
    <p class="sem">{falhou ? 'Não foi possível ler os ataques da ficha.' : 'Lendo os ataques…'}</p>
  {/if}
  {#if ficha}
    {@const id = ficha}
    <div class="atalhos">
      <button onclick={() => abrirFicha(id, 'rituais')}><Icone nome="ritual" tamanho={16} /> Rituais</button>
      <button onclick={() => abrirFicha(id, 'habilidades')}><Icone nome="habilidade" tamanho={16} /> Poderes</button>
      <button onclick={() => abrirFicha(id, 'combate')}><Icone nome="dossie" tamanho={16} /> Ficha</button>
    </div>
  {/if}
  {/if}
  <EscolherDefesa {jogador} token={token.id} />
  <div class="atalhos terminar">
    {#if !semAgir}<Esperar desligado={esperando} {esperar} />{/if}
    <button class="botao-primario" disabled={esperando} onclick={terminar}>Terminar a minha vez</button>
  </div>
</CartaoDaVez>
