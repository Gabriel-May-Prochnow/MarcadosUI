<script lang="ts">
  // Toca os sons do mestre neste aparelho, cada um a partir do ponto em que está para todos.
  import { onDestroy } from 'svelte'
  import type { Sala, SalaMestre, SomNoAr } from '../lib/mesa/sala.svelte'
  import { SEGUNDOS_SUAVE } from '../lib/mesa/musica'
  import Icone from '../componentes/Icone.svelte'
  import VideoDaMesa from './VideoDaMesa.svelte'

  let { sala, mestre, volume }: { sala: Sala; mestre: SalaMestre | null; /** Só deste aparelho, de 0 a 1. */ volume: number } = $props()

  /** Diferença para o mestre que ninguém nota. */
  const FOLGA = 1.5
  /** Com o tema de um personagem tocando, a música fica por baixo. */
  const POR_BAIXO = 0.15
  const SEGUNDOS_POR_BAIXO = 1
  /** No iPhone o site não muda o volume: lá uma música para e a outra começa. */
  const mudaVolume = (() => {
    const a = new Audio()
    a.volume = 0.5
    return a.volume === 0.5
  })()

  interface Toca {
    audio: HTMLAudioElement
    papel?: SomNoAr['papel']
    /** Volume cheio: o do mestre vezes o daqui. */
    cheio: number
    /** Parte do volume cheio agora, e até onde vai. */
    nivel: number
    alvo: number
    saindo: boolean
  }
  const tocando = new Map<string, Toca>()
  const chave = (s: SomNoAr) => `${s.hash}:${s.n}`
  /** O navegador só toca depois de um toque na página. */
  let bloqueado = $state(false)

  function parar(qual: string) {
    const t = tocando.get(qual)
    if (!t) return
    t.audio.onended = null
    t.audio.pause()
    t.audio.removeAttribute('src')
    tocando.delete(qual)
  }

  function comecar(s: SomNoAr, url: string): Toca {
    const audio = new Audio(url)
    audio.onended = () => {
      if (!mestre?.sons.some((x) => x.n === s.n)) return
      if (s.papel) mestre.musicas.acabou(s.n)
      else mestre.pararSom(s.hash)
    }
    audio.onloadedmetadata = () => {
      const passou = (Date.now() - s.comecou) / 1000
      if (passou < FOLGA || !Number.isFinite(audio.duration)) return
      // Efeito que já acabou para os outros não toca atrasado.
      if (passou > audio.duration && !audio.loop) return parar(chave(s))
      audio.currentTime = passou % audio.duration
    }
    const t = { audio, papel: s.papel, cheio: 0, nivel: s.papel === 'musica' && mudaVolume ? 0 : 1, alvo: 1, saindo: false }
    tocando.set(chave(s), t)
    return t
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

  let relogio: ReturnType<typeof setInterval> | undefined
  let ultimo = 0

  /** Uma música aparece enquanto a outra some. */
  function andar() {
    const agora = performance.now()
    const passou = (agora - ultimo) / 1000
    ultimo = agora
    let falta = false
    for (const [qual, t] of tocando) {
      const passo = passou / (t.saindo || t.nivel < POR_BAIXO ? SEGUNDOS_SUAVE : SEGUNDOS_POR_BAIXO)
      t.nivel = t.nivel < t.alvo ? Math.min(t.alvo, t.nivel + passo) : Math.max(t.alvo, t.nivel - passo)
      if (t.saindo && !t.nivel) parar(qual)
      else t.audio.volume = t.cheio * t.nivel
      if (t.nivel !== t.alvo) falta = true
    }
    if (falta) return
    clearInterval(relogio)
    relogio = undefined
  }

  $effect(() => {
    const agora = sala.sons
    const comTema = agora.some((s) => s.papel === 'tema' && sala.imagens[s.hash])
    for (const [qual, t] of tocando) {
      if (agora.some((s) => chave(s) === qual)) continue
      if (t.papel === 'musica' && mudaVolume && !t.audio.paused) Object.assign(t, { saindo: true, alvo: 0 })
      else parar(qual)
    }
    if (!agora.length) bloqueado = false
    for (const s of agora) {
      const url = sala.imagens[s.hash]
      if (!url) continue
      const novo = !tocando.has(chave(s))
      const t = tocando.get(chave(s)) ?? comecar(s, url)
      t.cheio = s.volume * volume
      t.alvo = s.papel === 'musica' && comTema ? POR_BAIXO : 1
      t.audio.loop = s.repetir
      t.audio.volume = t.cheio * t.nivel
      // O iPhone não deixa o site mudar o volume, mas aceita ficar mudo.
      t.audio.muted = volume === 0 || (!mudaVolume && t.alvo < 1)
      if (novo) tocar(t.audio)
    }
    if (relogio === undefined && [...tocando.values()].some((t) => t.nivel !== t.alvo)) {
      ultimo = performance.now()
      relogio = setInterval(andar, 60)
    }
  })

  onDestroy(() => {
    clearInterval(relogio)
    for (const qual of [...tocando.keys()]) parar(qual)
  })
</script>

{#if sala.video}{#key sala.video.n}<VideoDaMesa {sala} {mestre} video={sala.video} {volume} />{/key}{/if}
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
