<script lang="ts">
  // A fala de um personagem do mestre, embaixo da tela, com o rosto. Cada um pode fechar a sua.
  import type { Fala } from '../../lib/mesa/protocolo'
  import Icone from '../../componentes/Icone.svelte'

  let { fala, figura, fechar, rotulo }: { fala: Fala; figura?: string; fechar: () => void; rotulo: string } = $props()
</script>

<section class="fala" aria-label="Fala" aria-live="polite">
  {#if figura}<img src={figura} alt="" />{/if}
  <div>
    {#if fala.nome}<strong class="letra-tema">{fala.nome}</strong>{/if}
    <p>{fala.texto}</p>
  </div>
  <button class="botao-icone" onclick={fechar} aria-label={rotulo} title={rotulo}><Icone nome="fechar" /></button>
</section>

<style>
  .fala {
    position: absolute;
    z-index: 2;
    bottom: max(var(--space-4), env(safe-area-inset-bottom));
    left: 50%;
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
    width: min(720px, calc(100% - 2 * var(--space-3)));
    max-height: 45%;
    padding: var(--space-3);
    overflow-y: auto;
    border: 1px solid var(--borda-forte);
    border-left: 4px solid var(--destaque);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    transform: translateX(-50%);
    animation: subir 0.35s ease-out;
  }
  /* Com um cartão aberto embaixo, a fala vai para o alto. */
  :global(body:has(.vez)) .fala {
    top: calc(72px + var(--altura-faixa, 0px));
    bottom: auto;
  }
  @media (max-width: 700px) {
    :global(body:has(.cartao-mesa)) .fala {
      top: calc(72px + var(--altura-faixa, 0px));
      bottom: auto;
    }
  }
  /* Ao lado do painel aberto à esquerda. */
  @media (min-width: 701px) {
    :global(body:has(.cartao-mesa:not(.a-direita))) .fala {
      left: calc(50% + 180px);
      width: min(720px, calc(100% - 400px));
    }
  }
  img {
    flex: none;
    width: clamp(72px, 18vw, 120px);
    height: clamp(72px, 18vw, 120px);
    object-fit: cover;
    object-position: top;
    border-radius: var(--raio);
  }
  div {
    flex: 1;
    min-width: 0;
  }
  strong {
    font-size: var(--texto-g);
    color: var(--destaque-forte);
  }
  p {
    margin: var(--space-1) 0 0;
    font-size: 17px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  button {
    position: sticky;
    top: 0;
    flex: none;
    min-width: 40px;
    min-height: 40px;
  }
  @keyframes subir {
    from {
      opacity: 0;
      transform: translate(-50%, 16px);
    }
  }
</style>
