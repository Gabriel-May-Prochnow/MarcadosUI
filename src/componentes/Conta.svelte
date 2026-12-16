<script lang="ts">
  import { mensagemAmigavel } from '../lib/mensagens'
  import { conta, entrar, escolherModo, sair, type Modo } from '../lib/conta.svelte'
  import { avisar } from '../lib/estado.svelte'

  let ocupado = $state(false)

  async function fazerLogin() {
    ocupado = true
    try {
      await entrar()
    } catch (e) {
      const codigo = (e as { code?: string }).code ?? ''
      if (codigo !== 'auth/popup-closed-by-user' && codigo !== 'auth/cancelled-popup-request') {
        console.error(e)
        avisar({ tipo: 'erro', titulo: 'Não foi possível entrar', texto: mensagemAmigavel(e) })
      }
    } finally {
      ocupado = false
    }
  }

  async function trocarModo(modo: Modo) {
    ocupado = true
    try {
      await escolherModo(modo)
    } finally {
      ocupado = false
    }
  }
</script>

{#if conta.disponivel}
  <div class="conta">
    {#if conta.carregando}
      <span class="fraco">Conectando…</span>
    {:else if !conta.usuario}
      <button onclick={fazerLogin} disabled={ocupado}>Entrar com Google</button>
    {:else}
      {#if conta.permitido}
        <div class="modos" role="group" aria-label="Onde ficam as fichas">
          <button
            class:ativo={conta.modo === 'nuvem'}
            aria-pressed={conta.modo === 'nuvem'}
            disabled={ocupado}
            title="Fichas guardadas na sua conta: abrem em qualquer aparelho em que você entrar"
            onclick={() => trocarModo('nuvem')}>Na conta</button
          >
          <button
            class:ativo={conta.modo === 'local'}
            aria-pressed={conta.modo === 'local'}
            disabled={ocupado}
            title="Fichas guardadas só neste aparelho: não aparecem em outros"
            onclick={() => trocarModo('local')}>Neste aparelho</button
          >
        </div>
      {:else}
        <span class="alerta" title="Peça ao dono do site para incluir seu e-mail na lista do grupo">E-mail ainda não liberado</span>
      {/if}
      <span class="usuario" title={conta.usuario.email}>
        {#if conta.usuario.foto}<img src={conta.usuario.foto} alt="" referrerpolicy="no-referrer" />{/if}
        <span class="nome">{conta.usuario.nome}</span>
      </span>
      <button onclick={sair} disabled={ocupado}>Sair</button>
    {/if}
  </div>
{/if}

<style>
  .conta {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .conta button {
    padding: var(--space-1) var(--space-3);
  }
  .modos {
    display: inline-flex;
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    overflow: hidden;
  }
  .modos button {
    border: 0;
    border-radius: 0;
    background: transparent;
    color: var(--texto-suave);
  }
  .modos button.ativo {
    background: var(--destaque-fundo);
    color: var(--destaque-forte);
  }
  .usuario {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--texto-suave);
    font-size: var(--texto-m);
  }
  .usuario img {
    width: 26px;
    height: 26px;
    border-radius: 50%;
  }
  .fraco {
    color: var(--texto-fraco);
  }
  .alerta {
    color: var(--aviso);
    font-size: var(--texto-p);
  }
  @media (max-width: 600px) {
    .nome {
      display: none;
    }
  }
</style>
