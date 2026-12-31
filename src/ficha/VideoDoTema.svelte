<script lang="ts">
  // O vídeo do YouTube da música tema, no canto da ficha enquanto toca.
  import { onDestroy } from 'svelte'
  import { temaMusical } from '../lib/temaMusical.svelte'
  import { motivoDoErro } from '../lib/youtube'
  import Icone from '../componentes/Icone.svelte'
  import QuadroYouTube from '../componentes/QuadroYouTube.svelte'

  let erro = $state('')
  $effect(() => {
    if (temaMusical.video) erro = ''
  })
  // Saiu da ficha, a música para.
  onDestroy(() => temaMusical.parar())
</script>

{#if temaMusical.video}
  <section aria-label="Música tema">
    <button class="botao-icone" onclick={() => temaMusical.parar()} aria-label="Parar a música" title="Parar a música"><Icone nome="fechar" tamanho={14} /></button>
    {#key temaMusical.video}<QuadroYouTube qual={temaMusical.video} volume={temaMusical.volume} aoContar={(n) => n.erro !== undefined && (erro = motivoDoErro(n.erro))} />{/key}
    {#if erro}<p role="status">{erro}</p>{/if}
  </section>
{/if}

<style>
  section {
    position: fixed;
    z-index: 5;
    /* Os avisos ficam à direita e embaixo: nada pode cobrir o vídeo. */
    left: var(--space-3);
    bottom: calc(max(var(--space-3), env(safe-area-inset-bottom)) + var(--space-3));
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    width: 240px;
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  @media (max-width: 760px) {
    section {
      bottom: calc(env(safe-area-inset-bottom) + 200px);
    }
  }
  p {
    margin: 0;
    padding: var(--space-2);
  }
</style>
