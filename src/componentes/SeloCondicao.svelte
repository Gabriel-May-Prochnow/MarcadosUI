<script lang="ts">
  // O selo redondo de uma condição: o mesmo no token, na ficha e na colinha, para aprender a reconhecer. A cor diz o
  // tipo dela, e vermelho é o que pode matar. O tamanho vem de `font-size`: 1em = o selo inteiro.
  import { explicacaoDe } from '../lib/colinha'
  import { nomeCondicao } from '../lib/condicoes'
  import { DESENHOS } from '../lib/condicoesDesenhos'

  let { chave, rodadas = null }: { chave: string; rodadas?: number | null } = $props()

  const e = $derived(explicacaoDe(chave))
</script>

<span class="selo {e?.urgente ? 'urgente' : (e?.tipo ?? '')}" data-condicao={chave} aria-hidden="true">
  {#if e}<svg viewBox="0 0 24 24"><path d={DESENHOS[chave as keyof typeof DESENHOS]} /></svg>{:else}<b>{[...nomeCondicao(chave)][0]?.toUpperCase()}</b>{/if}
  {#if rodadas}<small>{rodadas}</small>{/if}
</span>

<style>
  /* Cores iguais nos cinco temas, como as do mapa: o selo tem fundo escuro próprio. */
  .selo {
    --cor-selo: #eeb04a;
    position: relative;
    display: inline-grid;
    flex: none;
    place-items: center;
    width: 1em;
    height: 1em;
    border-radius: 50%;
    background: #14181c;
    box-shadow: inset 0 0 0 0.07em var(--cor-selo);
    color: var(--cor-selo);
  }
  .medo {
    --cor-selo: #f2f4f7;
  }
  .mental {
    --cor-selo: #74b9ff;
  }
  .paralisia {
    --cor-selo: #cf9bff;
  }
  .sentidos {
    --cor-selo: #6fd8bd;
  }
  .fadiga {
    --cor-selo: #c9b08c;
  }
  .urgente {
    --cor-selo: #ff6b6b;
  }
  svg {
    width: 0.7em;
    height: 0.7em;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  b {
    font-size: 0.6em;
    line-height: 1;
  }
  small {
    position: absolute;
    right: -0.35em;
    bottom: -0.3em;
    min-width: 1.35em;
    padding: 0 0.2em;
    border-radius: 1em;
    background: var(--cor-selo);
    color: #14181c;
    font-size: 0.48em;
    font-weight: 700;
    line-height: 1.3;
    text-align: center;
  }
</style>
