<script lang="ts">
  // A música do YouTube na mesa: cada um tem o próprio quadro, e o do mestre diz a todos onde está.
  import { untrack } from 'svelte'
  import type { VideoDaMesa } from '../lib/mesa/musicas.svelte'
  import { FOLGA_VIDEO, pontoDoVideo } from '../lib/mesa/musica'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'
  import { motivoDoErro, PAUSADO, TOCANDO, type NoticiaYouTube } from '../lib/youtube'
  import Icone from '../componentes/Icone.svelte'
  import QuadroYouTube from '../componentes/QuadroYouTube.svelte'

  let { sala, mestre, video, volume }: { sala: Sala; mestre: SalaMestre | null; video: VideoDaMesa; volume: number } = $props()

  let quadro = $state<QuadroYouTube>()
  /** Quem fecha o vídeo só para si deixa de ouvir: as regras do YouTube não deixam tocar escondido. */
  let fechado = $state(false)
  let erro = $state('')
  /** Passou do anúncio e do carregamento: daí em diante acompanha o do mestre. */
  let comecou = $state(false)
  /** O que o quadro daqui disse por último. */
  let daqui = { estado: -1, segundos: 0, indice: 0, quando: 0 }

  const comecoEm = $derived(untrack(() => pontoDoVideo(video, Date.now())))
  const temTema = $derived(sala.sons.some((s) => s.papel === 'tema'))

  function aoContar(n: NoticiaYouTube) {
    if (n.erro !== undefined) return void (erro = motivoDoErro(n.erro))
    daqui = { estado: n.estado ?? daqui.estado, segundos: n.segundos ?? daqui.segundos, indice: n.indice ?? daqui.indice, quando: Date.now() }
    if (daqui.estado === TOCANDO) ((erro = ''), (comecou = true))
    // Só o do mestre conta; carregando ou em anúncio, não diz nada.
    if (mestre && n.segundos !== undefined && (daqui.estado === TOCANDO || daqui.estado === PAUSADO)) mestre.musicas.noticiaDoVideo(video.n, { indice: Math.max(0, daqui.indice), segundos: daqui.segundos, tocando: daqui.estado === TOCANDO })
  }

  // O mestre pulou, pausou ou voltou a tocar: o quadro do jogador acompanha.
  $effect(() => {
    const v = video
    if (mestre || !quadro || !comecou) return
    if (v.lista && v.indice !== daqui.indice) quadro.comandar('playVideoAt', v.indice)
    const aqui = pontoDoVideo({ segundos: daqui.segundos, comecou: daqui.quando, tocando: daqui.estado === TOCANDO }, Date.now())
    const la = pontoDoVideo(v, Date.now())
    if (v.indice === daqui.indice && Math.abs(aqui - la) > FOLGA_VIDEO) quadro.comandar('seekTo', la, true)
    if (v.tocando !== (daqui.estado === TOCANDO)) quadro.comandar(v.tocando ? 'playVideo' : 'pauseVideo')
  })
</script>

{#if fechado}
  <button class="abrir" onclick={() => (fechado = false)}><Icone nome="som" /> Ouvir a música da mesa</button>
{:else}
  <section class="video" aria-label="Música da mesa">
    <div class="topo">
      <span>{mestre ? 'Este vídeo manda em todos' : 'Música da mesa'}</span>
      <button class="botao-icone" onclick={() => ((fechado = true), (comecou = false))} aria-label="Fechar o vídeo só para mim" title="Fechar só para mim"><Icone nome="fechar" tamanho={14} /></button>
    </div>
    <QuadroYouTube bind:this={quadro} qual={video} segundos={comecoEm} indice={video.indice} volume={video.volume * volume * (temTema ? 0.15 : 1)} {aoContar} />
    {#if erro}<p role="status">{erro}</p>{/if}
  </section>
{/if}

<style>
  .video {
    display: flex;
    flex-direction: column;
    width: 240px;
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .topo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding-left: var(--space-2);
    color: var(--texto-suave);
    font-size: 0.85em;
  }
  p {
    margin: 0;
    padding: var(--space-2);
  }
  .abrir {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    box-shadow: var(--sombra);
  }
</style>
