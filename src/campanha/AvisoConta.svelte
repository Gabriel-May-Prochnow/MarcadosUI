<script lang="ts">
  // Mensagem para quem ainda não pode usar campanhas (sem versão online, sem login ou fora do grupo).
  import { conta, entrar } from '../lib/conta.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'

  let { acao }: { acao: string } = $props()

  async function fazerLogin() {
    try {
      await entrar()
    } catch (e) {
      const codigo = (e as { code?: string }).code ?? ''
      if (codigo !== 'auth/popup-closed-by-user' && codigo !== 'auth/cancelled-popup-request') {
        avisar({ tipo: 'erro', titulo: 'Não foi possível entrar', texto: mensagemAmigavel(e) })
      }
    }
  }
</script>

<div class="painel vazio">
  {#if !conta.disponivel}
    <p>As campanhas só funcionam na versão online do site.</p>
  {:else if !conta.usuario}
    <p>Entre com a sua conta Google para {acao}.</p>
    <button class="botao-primario" onclick={fazerLogin}>Entrar com Google</button>
  {:else}
    <p>Seu e-mail ainda não foi liberado. Peça ao dono do site para incluir {conta.usuario.email} na lista do grupo.</p>
  {/if}
</div>
