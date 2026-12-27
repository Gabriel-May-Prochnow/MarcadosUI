<script lang="ts">
  // A vez de um token do mestre: em quem ele ataca (o personagem mais perto já vem escolhido), os ataques
  // num toque e o fim da vez.
  import { noAlcance } from '../lib/mesa/alcance'
  import { noChao } from '../lib/mesa/chao'
  import type { Acao, Token } from '../lib/mesa/cena'
  import { defesaEscolhida, deJogador, type ModoEspera } from '../lib/mesa/iniciativa'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import BotaoAtaque from './BotaoAtaque.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'
  import Esperar from './Esperar.svelte'

  let { mestre, token, ver, abrir, terminar, esperar, fechar }: { mestre: SalaMestre; token: Token; ver: (t: Token) => void; /** O cartão completo do token. */ abrir: () => void; terminar: () => void; esperar: (como: ModoEspera) => void; fechar: () => void } = $props()

  /** Segura o segundo toque, que rolaria de novo. */
  const PAUSA = 800
  let escolhido = $state<string | null>(null)
  let esperando = $state(false)

  const metros = (t: Token) => {
    const { tamanho, metros } = mestre.cena.grade
    return Math.max(0, noChao(mestre.cena.grade, t.x - token.x, t.y - token.y) / tamanho - (t.tamanho + Math.max(1, token.tamanho)) / 2) * metros
  }
  const emPe = (t: Token) => !t.pv || t.pv.atual > 0
  /** Do mais perto ao mais longe, com os personagens de pé primeiro. */
  const alvos = $derived(
    mestre.cena.tokens
      .filter((t) => t.id !== token.id && !t.objeto)
      .map((t) => ({ t, metros: metros(t), ordem: (deJogador(t) ? 0 : 2) + (emPe(t) ? 0 : 1) }))
      .sort((a, b) => a.ordem - b.ordem || a.metros - b.metros),
  )
  const alvo = $derived((alvos.find((a) => a.t.id === escolhido) ?? alvos[0])?.t)
  const distancia = (m: number) => (m < 0.5 ? 'ao lado' : `${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`)
  const chega = (a: Acao) => !alvo || !a.alcance || noAlcance(mestre.cena, token, a.alcance).some((t) => t.id === alvo.id)

  /** Bloqueio ou esquiva de quem é atacado: a que o jogador deixou escolhida, ou a que o mestre marcar. */
  const defesas = $derived(alvo ? mestre.defesasContra(alvo, true) : [])
  const doJogador = $derived(alvo ? defesaEscolhida(mestre.cena.iniciativa, alvo.id).como : null)
  let trocada = $state<{ alvo: string; como: string } | null>(null)
  const defesa = $derived((trocada && trocada.alvo === alvo?.id ? defesas.find((d) => d.como === trocada!.como)?.como : defesas.find((d) => d.como === doJogador)?.como) ?? '')

  function atacar(acao: Acao) {
    if (esperando || !alvo) return
    esperando = true
    setTimeout(() => (esperando = false), PAUSA)
    // De longe não dá para bloquear.
    const vale = mestre.defesasContra(alvo, !acao.alcance || acao.alcance === 'toque').find((d) => d.como === defesa)
    trocada = null
    mestre.atacarCom(token, acao, alvo, vale)
  }
</script>

<CartaoDaVez nome="Vez do inimigo" titulo="Vez de {token.nome || 'token sem nome'}" {fechar}>
  {#if token.pv}<p class="sem">PV {token.pv.atual} de {token.pv.max}{#if token.oculto}{' · '}Escondido: só você vê o que ele faz{/if}</p>{/if}
  {#if token.acoes.length && alvo}
    <div class="alvo">
      <label>
        Alvo
        <select value={alvo.id} onchange={(e) => (escolhido = e.currentTarget.value)}>
          {#each alvos as a (a.t.id)}<option value={a.t.id}>{a.t.nome || 'Token sem nome'}, {distancia(a.metros)}</option>{/each}
        </select>
      </label>
      <button onclick={() => ver(alvo)}>Ver</button>
    </div>
    {#if defesas.length}
      <label>
        Defesa
        <select value={defesa} onchange={(e) => (trocada = { alvo: alvo.id, como: e.currentTarget.value })}>
          <option value="">Normal</option>
          {#each defesas as d (d.como)}<option value={d.como}>{d.como === 'bloqueio' ? `Bloqueio: −${d.valor} no dano, só de perto` : `Esquiva: +${d.valor} na Defesa`}</option>{/each}
        </select>
      </label>
    {/if}
    <ul>
      {#each token.acoes as a (a.id)}
        <li><BotaoAtaque nome={a.nome || 'Ação'} dano={a.dano} alcance={a.alcance} chega={chega(a)} desligado={esperando} usar={() => atacar(a)} /></li>
      {/each}
    </ul>
  {:else if !token.acoes.length}
    <p class="sem">Sem ataques prontos. Dá para adicionar no cartão do token.</p>
  {/if}
  <!-- Lado a lado: o cartão fica baixo e não cobre quem está lutando. -->
  <div class="atalhos">
    <button onclick={abrir}>Cartão completo</button>
    <Esperar {esperar} />
    <button class="botao-primario" onclick={terminar}>Terminar esta vez</button>
  </div>
</CartaoDaVez>

<style>
  .alvo {
    display: flex;
    align-items: flex-end;
    gap: var(--space-2);
  }
  label {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  select {
    flex: 1;
    min-width: 0;
    min-height: 40px;
  }
  .alvo button {
    min-height: 40px;
  }
</style>
