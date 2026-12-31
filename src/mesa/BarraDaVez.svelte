<script lang="ts">
  // Na vez do jogador: em quem ele mira, os ataques da ficha num toque e "Terminar a minha vez". Sem a conta
  // aberta ou sem ficha na campanha, só o alvo e o botão de terminar.
  import { setContext } from 'svelte'
  import { totalDePontos } from '../lib/pontosTemporarios'
  import { ficha as aberto } from '../lib/estado.svelte'
  import type { Ataque, Ritual } from '../lib/esquema'
  import { recursoDoGasto, type FormaRitual } from '../lib/gasto'
  import { comEfeitos } from '../lib/efeitoRolagem'
  import { efeitosNoAtaque } from '../lib/habilidadesAutomaticas'
  import { nomesDoUso } from '../lib/habilidadesClasse'
  import { alcanceDoAtaque, MESA_DA_FICHA, noAlcance, type ChaveAlcance, type MesaDaFicha } from '../lib/mesa/alcance'
  import type { paraConjurar } from '../lib/destinoDoRitual.svelte'
  import type { Token } from '../lib/mesa/cena'
  import { TURNOS_PARA_MORRER, type ModoEspera } from '../lib/mesa/iniciativa'
  import { nomeDosDados, somaDosAjustes } from '../lib/mesa/posicao'
  import type { SalaJogador } from '../lib/mesa/sala.svelte'
  import { rolarAtaqueDaFicha, usarRitual } from '../lib/rolagens'
  import type { ChaveAba } from '../ficha/secoes'
  import Manobras from '../ficha/Manobras.svelte'
  import UsarNaRolagem from '../ficha/UsarNaRolagem.svelte'
  import Icone from '../componentes/Icone.svelte'
  import { acaoDoRitual } from '../lib/acoesDaVez'
  import { gastarAcao } from '../lib/acoesDaVez.svelte'
  import AcoesDaVez from './AcoesDaVez.svelte'
  import Ajustes from './Ajustes.svelte'
  import BotaoAtaque from './BotaoAtaque.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'
  import EscolherDefesa from './EscolherDefesa.svelte'
  import Esperar from './Esperar.svelte'
  import RituaisDaVez from './RituaisDaVez.svelte'
  import Sustentados from '../ficha/Sustentados.svelte'
  import ConjuracaoComplexa from '../ficha/ConjuracaoComplexa.svelte'

  let {
    jogador,
    token,
    ficha,
    falhou,
    alvo,
    abrirFicha,
    fechar,
  }: {
    jogador: SalaJogador
    /** O personagem da vez. */
    token: Token
    /** A ficha dele, se é desta conta. */
    ficha: string | null
    /** Não deu para ler a ficha. */
    falhou: boolean
    alvo: Token | undefined
    abrirFicha: (id: string, aba: ChaveAba) => void
    fechar: () => void
  } = $props()

  /** Segura o segundo toque, que rolaria de novo ou pularia a vez do seguinte. */
  const PAUSA = 1200

  /** A ficha dele, já aberta: sem aparecer ou ao lado do mapa. */
  const agente = $derived(ficha && aberto.agente?.id === ficha ? aberto.agente : null)
  /** Ao lado do mapa está a ficha de outro personagem dele. */
  const outra = $derived(!!aberto.agente && !agente)
  let tela = $state<'ataques' | 'rituais' | 'manobras'>('ataques')
  /** Ataque com as opções de Ataque Especial à vista. */
  let especial = $state<Ataque | null>(null)
  let esperando = $state(false)
  /** Morrendo ou inconsciente, não ataca; algum efeito pode deixar, então os ataques ficam a um toque. */
  const morrendo = $derived(token.condicoes.includes('morrendo'))
  let mostrarAtaques = $state(false)
  const semAgir = $derived((morrendo || token.condicoes.includes('inconsciente')) && !mostrarAtaques)

  const ataques = $derived([...(agente?.attacks ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')))
  /** Com o alvo escolhido e o alcance conhecido, diz se chega nele. */
  const alcanca = (chave: ChaveAlcance | null) => !alvo || !chave || noAlcance(jogador.cena, token, chave).some((t) => t.id === alvo.id)
  const chega = (a: Ataque) => alcanca(alcanceDoAtaque(a))

  function pausa() {
    esperando = true
    setTimeout(() => (esperando = false), PAUSA)
  }

  /** Flanco, tiro em quem está no corpo a corpo e condições, menos o que a pessoa desligou. */
  let desligados = $state<string[]>([])
  const dadosDe = (a: Ataque) => {
    const alcance = alcanceDoAtaque(a)
    return somaDosAjustes((alcance ? alcance === 'toque' : a.skill === 'luta') ? jogador.ajustes.perto : jogador.ajustes.longe, desligados)
  }
  const comAjustes = (a: Ataque): Ataque => ({ ...a, attackDice: a.attackDice + dadosDe(a) })

  function atacar(ataque: Ataque) {
    if (esperando) return
    pausa()
    gastarAcao('padrao')
    rolarAtaqueDaFicha(comAjustes(ataque), { daMesa: true })
  }

  // Os rituais em aliados usam o mesmo caminho da ficha ao lado do mapa.
  setContext<MesaDaFicha>(MESA_DA_FICHA, {
    noMapa: true,
    vendo: undefined,
    verAlcance: () => {},
    aliados: (chave) => {
      const vistas = new Set<string>()
      return noAlcance(jogador.cena, token, chave).filter((t) => t.fichaId && t.fichaId !== ficha && !t.oculto && !vistas.has(t.fichaId) && vistas.add(t.fichaId)).map((t) => ({ id: t.id, nome: t.nome || 'Personagem sem nome' }))
    },
    ajudar: (ajuda, forca, alvos, efeito) => ficha && jogador.ajudar(ficha, ajuda, forca, alvos, efeito),
  })

  function conjurar(ritual: Ritual, forma: FormaRitual, para: ReturnType<typeof paraConjurar>) {
    if (esperando) return
    pausa()
    tela = 'ataques'
    void usarRitual(ritual, forma, [], para)
    const acao = acaoDoRitual(ritual.execution)
    if (acao) gastarAcao(acao)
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
  {#if agente}<AcoesDaVez {token} {agente} rodada={jogador.cena.iniciativa?.rodada ?? 0} />{/if}
  {#if agente}<Sustentados rodada={jogador.cena.iniciativa?.rodada ?? 0} /><ConjuracaoComplexa />{/if}
  {#if agente && tela !== 'rituais'}<Ajustes ajustes={[...jogador.ajustes.perto, ...(tela === 'manobras' ? [] : jogador.ajustes.longe)]} bind:desligados />{/if}
  {#if agente && especial}
    <div class="titulo"><strong>{especial.name || 'Ataque'}</strong><button onclick={() => (especial = null)}><Icone nome="voltar" tamanho={16} /> Voltar</button></div>
    <UsarNaRolagem pericia={especial.skill} ataque={comAjustes(especial)} daMesa aoRolar={() => ((especial = null), gastarAcao('padrao'), pausa())} />
  {:else if agente && tela === 'rituais'}
    <div class="titulo"><span><strong>Rituais</strong> <small class="sem">Você tem {Math.max(0, agente.resources[recursoDoGasto(agente).chave].current) + totalDePontos(agente.scene)} {recursoDoGasto(agente).sigla}</small></span><button onclick={() => (tela = 'ataques')}><Icone nome="voltar" tamanho={16} /> Voltar</button></div>
    <RituaisDaVez {agente} chega={alcanca} desligado={esperando} usar={conjurar} />
  {:else if agente && tela === 'manobras'}
    <div class="titulo"><strong>Manobras</strong><button onclick={() => (tela = 'ataques')}><Icone nome="voltar" tamanho={16} /> Voltar</button></div>
    <Manobras daMesa dados={somaDosAjustes(jogador.ajustes.perto, desligados)} desligado={esperando} aoRolar={() => ((tela = 'ataques'), gastarAcao('padrao'), pausa())} />
  {:else if agente}
    {#if ataques.length}
      <ul>
        {#each ataques as a (a.id)}
          {@const usos = nomesDoUso(agente, a.skill, a)}
          <li class="com-raio">
            <BotaoAtaque nome={a.name || 'Ataque'} dano={comEfeitos(a, efeitosNoAtaque(agente, a).map((x) => x.efeito)).damage} alcance={alcanceDoAtaque(a)} chega={chega(a)} aviso={nomeDosDados(dadosDe(a))} desligado={esperando} usar={() => atacar(a)} />
            {#if usos.length}
              <button class="raio" disabled={!chega(a) || esperando} onclick={() => (especial = a)} aria-label="{usos.join(' ou ')} em {a.name || 'Ataque'}" title={usos.join(' ou ')}><Icone nome="raio" tamanho={18} /></button>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="sem">A ficha ainda não tem ataques.</p>
    {/if}
  {:else if ficha}
    <p class="sem">{falhou ? 'Não foi possível ler os ataques da ficha.' : outra ? 'A ficha aberta é de outro personagem.' : 'Lendo os ataques…'}</p>
  {/if}
  {#if ficha && !especial && tela === 'ataques'}
    {@const id = ficha}
    <div class="atalhos">
      <button onclick={() => (agente ? (tela = 'rituais') : abrirFicha(id, 'rituais'))}><Icone nome="ritual" tamanho={16} /> Rituais</button>
      {#if agente}<button onclick={() => (tela = 'manobras')}><Icone nome="combate" tamanho={16} /> Manobras</button>{/if}
      <button onclick={() => abrirFicha(id, 'habilidades')}><Icone nome="habilidade" tamanho={16} /> Poderes</button>
      <button onclick={() => abrirFicha(id, 'combate')}><Icone nome="dossie" tamanho={16} /> Ficha</button>
    </div>
  {/if}
  {/if}
  <!-- Presos embaixo do cartão, cobririam o botão de rolar das opções. -->
  {#if !agente || !especial || semAgir}
  <EscolherDefesa {jogador} token={token.id} />
  <div class="atalhos terminar">
    {#if !semAgir}<Esperar desligado={esperando} {esperar} />{/if}
    <button class="botao-primario" disabled={esperando} onclick={terminar}>Terminar a minha vez</button>
  </div>
  {/if}
</CartaoDaVez>

<style>
  .com-raio {
    display: flex;
    gap: 2px;
  }
  .raio {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    padding: 0;
    color: var(--destaque-forte);
  }
  .titulo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .titulo button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 40px;
  }
</style>
