<script lang="ts">
  // O teste que o mestre pediu, para o jogador: um toque rola pela ficha.
  import { nomePericia } from '../../lib/regras'
  import type { SalaJogador } from '../../lib/mesa/sala.svelte'
  import { FALHAS_DO_ESTENDIDO } from '../../lib/mesa/testes'
  import Icone from '../../componentes/Icone.svelte'
  import CartaoDaVez from '../CartaoDaVez.svelte'
  import EscolherPericia from './EscolherPericia.svelte'

  let { jogador, fechar }: { jogador: SalaJogador; fechar: () => void } = $props()

  const PAUSA = 3000
  const testes = $derived(jogador.jogo.testes.filter((t) => t.minhas.length))
  const ficha = (id: string) => jogador.jogo.fichas.find((f) => f.id === id)
  let escolhida = $state<Record<string, string>>({})
  let pedidos = $state<string[]>([])
  const chave = (t: { id: string; jogadas: unknown[] }, f: string) => `${t.id} ${f} ${t.jogadas.length}`

  function rolar(t: (typeof testes)[number], f: string, pericia: string) {
    const c = chave(t, f)
    pedidos = [...pedidos, c]
    // Se o pedido se perder no caminho, o botão volta.
    setTimeout(() => (pedidos = pedidos.filter((x) => x !== c)), PAUSA)
    jogador.rolarTeste(t.id, f, pericia)
  }
  const conta = (id: string, pericia: string, ajuste: number) => {
    const p = ficha(id)?.pericias.find((x) => x.chave === pericia)
    if (!p) return ''
    const dados = p.dados + ajuste
    return ` (${dados > 0 ? `${dados}d20` : `pior de ${2 - dados}d20`}${p.bonus ? (p.bonus > 0 ? '+' : '−') + Math.abs(p.bonus) : ''})`
  }
</script>

<CartaoDaVez nome="Teste pedido" titulo={testes.length === 1 ? testes[0].titulo : 'Testes'} {fechar}>
  {#each testes as t (t.id)}
    <div class="teste">
      {#if testes.length > 1}<strong>{t.titulo}</strong>{/if}
      {#if t.dt !== null}<p>DT <strong>{t.dt}</strong></p>{/if}
      {#if t.ajuste}<p class="sem">{t.ajuste > 0 ? `A situação ajuda: +${t.ajuste}d20.` : `A situação atrapalha: −${-t.ajuste}d20.`}</p>{/if}
      {#if t.sucessos !== null}<p>O grupo tem <strong>{t.feitos} de {t.sucessos}</strong> sucessos e {t.falhas} de {FALHAS_DO_ESTENDIDO} falhas.</p>{/if}
      {#each t.rolar as f (f)}
        {@const nome = t.rolar.length > 1 || t.minhas.length > 1 ? `: ${ficha(f)?.nome ?? ''}` : ''}
        {@const pericia = t.pericias.length === 1 ? t.pericias[0] : t.pericias.includes(escolhida[f]) ? escolhida[f] : ''}
        {#if t.pericias.length > 1}<EscolherPericia rotulo="Com qual perícia{nome}" bind:valor={() => pericia, (v) => (escolhida[f] = v)} so={t.pericias} da={ficha(f)?.pericias} />{/if}
        <button class="botao-primario" disabled={!pericia || pedidos.includes(chave(t, f))} onclick={() => rolar(t, f, pericia)}><Icone nome="d20" /> Rolar {pericia ? nomePericia(pericia) : ''}{t.pericias.length === 1 ? conta(f, pericia, t.ajuste) : ''}{nome}</button>
      {/each}
      <div role="status">
        {#each t.jogadas as j}
          <p>{j.nome}{t.pericias.length === 1 ? '' : `, ${nomePericia(j.pericia)}`}: <strong class={j.passou === null ? '' : j.passou ? 'passou' : 'falhou'}>{j.total}{j.passou === null ? '' : j.passou ? ', passou' : ', falhou'}</strong></p>
        {/each}
        {#if t.fim === 'sucesso'}<p class="passou">O grupo conseguiu!</p>{:else if t.fim === 'falha'}<p class="falhou">O grupo falhou.</p>{:else if t.sucessos !== null && !t.rolar.length}<p class="sem">Esperando os outros…</p>{/if}
      </div>
      {#if t.rolar.length}<p class="sem">Vai usar uma habilidade? Role {t.pericias.length === 1 ? nomePericia(t.pericias[0]) : 'a perícia'} na sua ficha: também vale.</p>{/if}
    </div>
  {/each}
  {#if testes.every((t) => !t.rolar.length)}<button onclick={fechar}>Fechar</button>{/if}
</CartaoDaVez>

<style>
  .teste {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  button {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 48px;
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou {
    color: var(--perigo);
  }
</style>
