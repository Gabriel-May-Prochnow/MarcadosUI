<script lang="ts">
  // Um ataque no cartão da vez: nome, dano e alcance; desligado quando não chega no alvo.
  import { nomeDoAlcance, type ChaveAlcance } from '../lib/mesa/alcance'

  let { nome, dano, alcance, chega, desligado, aviso = '', usar }: { nome: string; dano: string; alcance: ChaveAlcance | null; chega: boolean; desligado: boolean; /** Quantos dos iguais chegam no alvo, ou o que muda no teste. */ aviso?: string; usar: () => void } = $props()
</script>

<button class="ataque" disabled={!chega || desligado} onclick={usar}>
  <strong>{nome}</strong>
  <small>{#if chega}{dano || 'Sem dano'}{#if alcance}{' · '}{nomeDoAlcance(alcance).split(',')[0]}{/if}{#if aviso}{' · '}{aviso}{/if}{:else}Fora do alcance{/if}</small>
</button>

<style>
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
</style>
