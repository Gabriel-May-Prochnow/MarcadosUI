<script lang="ts">
  // O mestre pediu iniciativa: um botão para cada personagem do jogador que ainda não rolou.
  import type { SalaJogador } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'

  let { jogador, fechar }: { jogador: SalaJogador; fechar: () => void } = $props()

  const PAUSA = 3000
  const faltam = $derived(jogador.cena.tokens.filter((t) => jogador.rolarIniciativa.includes(t.id)))
  let pedidos = $state<string[]>([])

  function rolar(id: string) {
    pedidos = [...pedidos, id]
    // Se o pedido se perder no caminho, o botão volta.
    setTimeout(() => (pedidos = pedidos.filter((p) => p !== id)), PAUSA)
    jogador.pedirMinhaIniciativa(id)
  }
</script>

<CartaoDaVez nome="O combate vai começar" {fechar}>
  {#each faltam as t (t.id)}
    <button class="botao-primario" disabled={pedidos.includes(t.id)} onclick={() => rolar(t.id)}>
      <Icone nome="d20" /> Rolar iniciativa{faltam.length > 1 ? `: ${t.nome || 'Token sem nome'}` : ''}
    </button>
  {/each}
</CartaoDaVez>

<style>
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 48px;
  }
</style>
