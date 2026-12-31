<script lang="ts">
  // O mestre pediu o teste de Presença Perturbadora: a DT e um botão para cada personagem do jogador; depois, o resultado.
  import type { PresencaPedida } from '../lib/mesa/protocolo'
  import type { SalaJogador } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'

  let { jogador, fechar }: { jogador: SalaJogador; fechar: () => void } = $props()

  const PAUSA = 3000
  let pedidos = $state<string[]>([])
  const chave = (p: { pedido: string; id: string }) => `${p.pedido} ${p.id}`

  function rolar(p: PresencaPedida) {
    const c = chave(p)
    pedidos = [...pedidos, c]
    // Se o pedido se perder no caminho, o botão volta.
    setTimeout(() => (pedidos = pedidos.filter((x) => x !== c)), PAUSA)
    jogador.testarPresenca(p)
  }
</script>

<CartaoDaVez nome="Teste de presença" titulo="Teste de Vontade" {fechar}>
  {#each jogador.presencas.filter((p) => !jogador.presencaRolando.includes(chave(p))) as p (chave(p))}
    <p>{p.criatura ? `${p.criatura}: teste` : 'Teste'} de Vontade, <strong>DT {p.dt}</strong></p>
    <button class="botao-primario" disabled={pedidos.includes(chave(p))} onclick={() => rolar(p)}>
      <Icone nome="d20" /> Rolar Vontade{jogador.presencas.length > 1 ? `: ${p.nome}` : ''}
    </button>
  {/each}
  {#if jogador.presencaRolando.length}<p class="sem">Rolando…</p>{/if}
  <div role="status">
    {#each jogador.resultadosPresenca as r (chave(r))}
      <p><strong class={r.passou ? 'passou' : 'falhou'}>{r.nome} {r.passou ? 'passou' : 'falhou'}</strong>: {r.total} contra DT {r.dt}. {r.perda ? `Perdeu ${r.perda} ${r.emVida ? 'de Vida' : r.sigla}.` : 'Não perdeu nada.'}{#if r.resistiu}{' '}A resistência mental segurou {r.resistiu}.{/if}{#if r.aMao && r.perda}{' '}Anote na sua ficha: ela não deixa o mestre mudar.{/if}</p>
      {#if r.vida}<button onclick={() => jogador.sofrerNoCorpo(r)} title="Estigmado">Perder {r.perda} de Vida no lugar</button>{/if}
    {/each}
  </div>
  {#if !jogador.presencas.length && jogador.resultadosPresenca.length}<button onclick={fechar}>Fechar</button>{/if}
</CartaoDaVez>

<style>
  button {
    display: flex;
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
