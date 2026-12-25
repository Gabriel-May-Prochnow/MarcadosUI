<script lang="ts">
  // A foto do agente no enquadramento escolhido, ocupando a moldura de quem usa (que define o tamanho).
  // O tamanho sai das medidas da moldura (cqw/cqh): o mesmo enquadramento serve para qualquer formato.
  import { FOCO_PADRAO, type FocoFoto } from '../lib/foto'

  let { url, foco }: { url: string; foco: FocoFoto | null } = $props()

  const f = $derived(foco ?? FOCO_PADRAO)
  let largura = $state(0)
  let altura = $state(0)
</script>

<div class="quadro">
  <!-- Afastada, sobra espaço em volta: a própria foto, desfocada, preenche. -->
  {#if f.zoom < 1}<img class="fundo" src={url} alt="" draggable="false" />{/if}
  <img
    class="foto"
    class:medida={largura && altura}
    src={url}
    alt=""
    draggable="false"
    bind:naturalWidth={largura}
    bind:naturalHeight={altura}
    style:--formato={largura && altura ? largura / altura : 1}
    style:--x={f.x / 100}
    style:--y={f.y / 100}
    style:--afastar={Math.min(1, f.zoom)}
    style:--aproximar={Math.max(1, f.zoom)}
    style:object-position="{f.x}% {f.y}%"
  />
</div>

<style>
  .quadro {
    position: absolute;
    inset: 0;
    overflow: hidden;
    container-type: size;
  }
  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
  .fundo {
    filter: blur(14px) brightness(0.55);
    transform: scale(1.15);
  }
  /* Mesma conta de escalaDaFoto (foto.ts): de "cabe inteira" até "preenche", e daí para cima. */
  .foto.medida {
    --inteira: min(100cqw, 100cqh * var(--formato));
    --cheia: max(100cqw, 100cqh * var(--formato));
    --l: calc((var(--inteira) + (var(--cheia) - var(--inteira)) * var(--afastar)) * var(--aproximar));
    --a: calc(var(--l) / var(--formato));
    inset: auto;
    width: var(--l);
    height: var(--a);
    max-width: none;
    left: calc((100cqw - var(--l)) * var(--x));
    top: calc((100cqh - var(--a)) * var(--y));
  }
</style>
