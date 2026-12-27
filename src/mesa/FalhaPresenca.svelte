<script lang="ts">
  // Falhou no teste de Presença Perturbadora: a escuridão fecha em volta da tela e se abre de novo. Não depende
  // dos dados 3D, não pisca e não segura nenhum toque. O texto para leitor de tela está no cartão do teste.
  let { perda, sigla, fim }: { perda: number; sigla: string; fim: () => void } = $props()
</script>

<div class="falha" aria-hidden="true" onanimationend={(e) => e.target === e.currentTarget && fim()}>
  <div class="trevas"></div>
  <p class="letra-tema"><strong>FALHOU</strong>{#if perda}<span>−{perda} {sigla}</span>{/if}</p>
</div>

<style>
  .falha {
    position: fixed;
    inset: 0;
    z-index: 46;
    display: grid;
    place-items: center;
    overflow: hidden;
    pointer-events: none;
    animation: aparecer 2.4s ease-in-out both;
  }
  .trevas {
    position: absolute;
    inset: -50%;
    /* Sempre escuro, também no tema claro. */
    background: radial-gradient(closest-side, rgb(8 4 14 / 35%) 12%, rgb(8 4 14 / 92%) 55%);
    animation: fechar 2.4s ease-in-out both;
  }
  p {
    position: relative;
    display: grid;
    justify-items: center;
    margin: 0;
    color: #fff;
    text-shadow: 0 2px 12px rgb(0 0 0 / 80%);
    animation: tremer 2.4s ease-out both;
  }
  strong {
    font-size: clamp(40px, 12vw, 84px);
    line-height: 1.1;
  }
  span {
    font-size: clamp(24px, 6vw, 40px);
    font-weight: 700;
  }
  @keyframes aparecer {
    0%,
    100% {
      opacity: 0;
    }
    18%,
    72% {
      opacity: 1;
    }
  }
  @keyframes fechar {
    from {
      transform: scale(1.8);
    }
    40%,
    to {
      transform: scale(1);
    }
  }
  @keyframes tremer {
    0%,
    12% {
      transform: scale(1.15);
    }
    18% {
      transform: translateX(-6px);
    }
    24% {
      transform: translateX(5px);
    }
    30% {
      transform: translateX(-3px);
    }
    36%,
    100% {
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    /* Só aparece e some, sem movimento; o resto do site encurta toda animação. */
    .falha {
      animation-duration: 2.4s !important;
    }
    .trevas,
    p {
      animation: none;
    }
  }
</style>
