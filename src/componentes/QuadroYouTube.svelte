<script lang="ts">
  // O vídeo do YouTube na página, sempre à vista e no tamanho mínimo das regras deles. A conversa é por
  // recados com o quadro (`lib/youtube.ts`): nenhum programa do YouTube roda na nossa página.
  import { onMount } from 'svelte'
  import { enderecoDoQuadro, LADO_VIDEO, lerNoticia, ORIGEM_YOUTUBE, type NoticiaYouTube, type VideoYouTube } from '../lib/youtube'

  let {
    qual,
    segundos = 0,
    indice = 0,
    volume,
    aoContar,
  }: { qual: VideoYouTube; segundos?: number; indice?: number; /** De 0 a 1. */ volume: number; aoContar?: (n: NoticiaYouTube) => void } = $props()

  let quadro = $state<HTMLIFrameElement>()
  let ligado = $state(false)
  // O endereço é o de quando abriu: mudá-lo recomeçaria o vídeo.
  // svelte-ignore state_referenced_locally
  const endereco = enderecoDoQuadro(qual, { origem: location.origin, segundos, indice })

  const mandar = (m: object) => quadro?.contentWindow?.postMessage(JSON.stringify({ ...m, id: 1, channel: 'widget' }), ORIGEM_YOUTUBE)
  export const comandar = (func: string, ...args: unknown[]) => mandar({ event: 'command', func, args })

  onMount(() => {
    const ouvir = (e: MessageEvent) => {
      if (e.source !== quadro?.contentWindow || e.origin !== ORIGEM_YOUTUBE) return
      if (!ligado) {
        ligado = true
        comandar('addEventListener', 'onError')
      }
      const n = lerNoticia(e.data)
      if (n) aoContar?.(n)
    }
    addEventListener('message', ouvir)
    // O quadro só conta alguma coisa depois de saber que alguém ouve.
    const chamar = setInterval(() => (ligado ? clearInterval(chamar) : mandar({ event: 'listening' })), 500)
    return () => (removeEventListener('message', ouvir), clearInterval(chamar))
  })

  $effect(() => {
    if (ligado) comandar('setVolume', Math.round(volume * 100))
  })
</script>

<iframe
  bind:this={quadro}
  src={endereco}
  title="Vídeo do YouTube"
  width={LADO_VIDEO * 1.2}
  height={LADO_VIDEO}
  allow="autoplay; encrypted-media; fullscreen"
  referrerpolicy="strict-origin-when-cross-origin"
></iframe>

<style>
  iframe {
    display: block;
    border: 0;
    border-radius: var(--raio-p);
    background: #000;
  }
</style>
