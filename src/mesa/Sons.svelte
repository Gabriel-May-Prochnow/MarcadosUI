<script lang="ts">
  // Toca os sons do mestre neste aparelho, cada um a partir do ponto em que está para todos.
  import { onDestroy } from 'svelte'
  import type { Sala, SalaMestre, SomNoAr } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { sala, mestre, volume }: { sala: Sala; mestre: SalaMestre | null; /** Só deste aparelho, de 0 a 1. */ volume: number } = $props()

  /** Diferença para o mestre que ninguém nota. */
  const FOLGA = 1.5
  const tocando = new Map<string, { n: number; audio: HTMLAudioElement }>()
  /** O navegador só toca depois de um toque na página. */
  let bloqueado = $state(false)

  function parar(hash: string) {
    const t = tocando.get(hash)
    if (!t) return
    t.audio.onended = null
    t.audio.pause()
    t.audio.removeAttribute('src')
    tocando.delete(hash)
  }

  function comecar(s: SomNoAr, url: string) {
    const audio = new Audio(url)
    audio.onended = () => mestre?.sons.some((x) => x.hash === s.hash && x.n === s.n) && mestre.pararSom(s.hash)
    audio.onloadedmetadata = () => {
      const passou = (Date.now() - s.comecou) / 1000
      if (passou < FOLGA || !Number.isFinite(audio.duration)) return
      // Efeito que já acabou para os outros não toca atrasado.
      if (passou > audio.duration && !audio.loop) return parar(s.hash)
      audio.currentTime = passou % audio.duration
    }
    tocando.set(s.hash, { n: s.n, audio })
    return audio
  }

  function tocar(audio: HTMLAudioElement) {
    audio.play().then(
      () => (bloqueado = false),
      (e: DOMException) => {
        if (e.name === 'NotAllowedError') bloqueado = true
        else if (e.name !== 'AbortError') console.warn('Este aparelho não tocou o som da mesa', e)
      },
    )
  }

  $effect(() => {
    const agora = sala.sons
    for (const [hash, { n }] of tocando) if (!agora.some((s) => s.hash === hash && s.n === n)) parar(hash)
    if (!agora.length) bloqueado = false
    for (const s of agora) {
      const url = sala.imagens[s.hash]
      if (!url) continue
      const novo = !tocando.has(s.hash)
      const audio = tocando.get(s.hash)?.audio ?? comecar(s, url)
      audio.loop = s.repetir
      audio.volume = s.volume * volume
      // O iPhone não deixa o site mudar o volume, mas aceita ficar mudo.
      audio.muted = volume === 0
      if (novo) tocar(audio)
    }
  })

  onDestroy(() => [...tocando.keys()].forEach(parar))
</script>

{#if bloqueado}
  <button class="ligar" onclick={() => tocando.forEach((t) => tocar(t.audio))}><Icone nome="som" /> Ligar o som da mesa</button>
{/if}

<style>
  .ligar {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    box-shadow: var(--sombra);
  }
</style>
