<script lang="ts">
  // Quem atrasou ou preparou a ação, com o botão da hora de agir: o jogador vê os seus, o mestre vê todos.
  import type { Sala, SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, mestre, jogador }: { sala: Sala; mestre: SalaMestre | null; jogador: SalaJogador | null } = $props()

  const esperando = $derived(
    (sala.cena.iniciativa?.esperando ?? []).flatMap((e) => {
      const token = (jogador ? jogador.personagens : sala.cena.tokens).find((t) => t.id === e.id)
      return token ? [{ ...e, nome: token.nome || 'Token sem nome' }] : []
    }),
  )
  const parado = $derived(sala.pausada || !!jogador?.semSinal)
</script>

{#each esperando as e (e.id)}
  <div class="preparo" role="status">
    <span><strong>{e.nome}</strong> {e.como === 'preparar' ? 'preparou uma ação' : 'atrasou a vez'}</span>
    <button disabled={parado} onclick={() => (mestre ?? jogador)?.agir(e.id)} title={e.como === 'preparar' ? 'Age agora, como reação' : 'Joga logo depois de quem é a vez'}>{e.como === 'preparar' ? 'Agir agora' : 'Jogar em seguida'}</button>
  </div>
{/each}
