<script lang="ts">
  // O título de uma cena ou capítulo, no meio da tela de todos por alguns segundos. Não segura nenhum toque
  // nem pisca.
  let { titulo, sub, fim }: { titulo: string; sub: string; fim: () => void } = $props()
</script>

<div class="titulo" role="status" onanimationend={(e) => e.target === e.currentTarget && fim()}>
  <p class="letra-tema"><strong>{titulo}</strong>{#if sub}<span>{sub}</span>{/if}</p>
</div>

<style>
  .titulo {
    position: fixed;
    inset: 0;
    z-index: 45;
    display: grid;
    place-items: center;
    padding: var(--space-4);
    /* Sempre escuro, também no tema claro. */
    background: linear-gradient(transparent, rgb(6 4 8 / 88%) 32%, rgb(6 4 8 / 88%) 68%, transparent);
    pointer-events: none;
    animation: passar 6s ease-in-out both;
  }
  p {
    display: grid;
    gap: var(--space-2);
    justify-items: center;
    max-width: 900px;
    margin: 0;
    color: #fff;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
    animation: abrir 6s ease-out both;
  }
  strong {
    font-size: clamp(30px, 8vw, 68px);
    line-height: 1.1;
  }
  span {
    font-size: clamp(16px, 3.4vw, 26px);
    opacity: 0.85;
  }
  @keyframes passar {
    0%,
    100% {
      opacity: 0;
    }
    14%,
    80% {
      opacity: 1;
    }
  }
  @keyframes abrir {
    from {
      letter-spacing: -0.02em;
      transform: scale(0.97);
    }
    to {
      letter-spacing: 0.05em;
      transform: scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    /* Só aparece e some, sem movimento; o resto do site encurta toda animação. */
    .titulo {
      animation-duration: 6s !important;
    }
    p {
      animation: none;
    }
  }
</style>
