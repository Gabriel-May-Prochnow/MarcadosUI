<script lang="ts">
  // Na vez do jogador: em quem ele mira, os ataques da ficha num toque e "Terminar a minha vez". Sem a conta
  // aberta ou sem ficha na campanha, só o alvo e o botão de terminar.
  import { armazenamentoNuvemDaConta, quemSou } from '../lib/conta.svelte'
  import { avisar, ficha as aberto } from '../lib/estado.svelte'
  import type { Agente, Ataque } from '../lib/esquema'
  import { comInternet } from '../lib/internet.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { alcanceDoAtaque, noAlcance, nomeDoAlcance } from '../lib/mesa/alcance'
  import type { Token } from '../lib/mesa/cena'
  import type { SalaJogador } from '../lib/mesa/sala.svelte'
  import { rolarAtaqueDaFicha, rolarAtaqueDe } from '../lib/rolagens'
  import type { ChaveAba } from '../ficha/secoes'
  import Icone from '../componentes/Icone.svelte'
  import TopoCartao from './TopoCartao.svelte'
  import { MediaQuery } from 'svelte/reactivity'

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
  const celular = new MediaQuery('max-width: 700px')

  let agente = $state.raw<Agente | null>(null)
  let falhou = $state(false)
  let esperando = $state(false)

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

  function terminar() {
    if (esperando) return
    pausa()
    jogador.terminarVez(token.id)
  }
</script>

<section class="painel vez" class:cartao-mesa={celular.current} aria-label="Sua vez">
  <TopoCartao titulo={jogador.personagens.length > 1 && token.nome ? `Sua vez: ${token.nome}` : 'Sua vez'} {fechar} />
  <p class="alvo" class:sem={!alvo} role="status">{#if alvo}Alvo: <strong>{alvo.nome || 'Token sem nome'}</strong>{:else}Toque no mapa em quem você vai atacar.{/if}</p>
  {#if ficha && agente}
    {#if ataques.length}
      <ul>
        {#each ataques as a (a.id)}
          {@const chave = alcanceDoAtaque(a)}
          {@const alcanca = chega(a)}
          <li>
            <button class="ataque" disabled={!alcanca || esperando} onclick={() => atacar(a)}>
              <strong>{a.name || 'Ataque'}</strong>
              <small>{#if !alcanca}Fora do alcance{:else}{a.damage || 'Sem dano'}{#if chave}{' · '}{nomeDoAlcance(chave).split(',')[0]}{/if}{/if}</small>
            </button>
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
  <button class="botao-primario terminar" disabled={esperando} onclick={terminar}>Terminar a minha vez</button>
</section>

<style>
  .vez {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
  }
  @media (min-width: 701px) {
    .vez {
      position: absolute;
      z-index: 1;
      bottom: max(var(--space-3), env(safe-area-inset-bottom));
      left: 50%;
      width: 400px;
      max-height: 45%;
      overflow-y: auto;
      transform: translateX(-50%);
      box-shadow: var(--sombra);
    }
    /* A ficha aberta ocupa a direita. */
    :global(body:has(.ao-lado)) .vez {
      left: calc((100% - 430px - var(--space-3)) / 2);
      max-width: calc(100% - 430px - 3 * var(--space-3));
    }
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .sem {
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
  }
  /* Número ímpar: o último ocupa a linha toda. */
  li:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  .ataque {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    height: 100%;
    min-height: 48px;
    text-align: left;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--texto-suave);
  }
  .atalhos {
    display: flex;
    gap: var(--space-2);
  }
  .atalhos button {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-width: 0;
    min-height: 40px;
    padding-inline: var(--space-1);
  }
  /* Com muitos ataques, continua à vista. */
  .terminar {
    position: sticky;
    bottom: 0;
    flex: none;
    min-height: 44px;
  }
</style>
