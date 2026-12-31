<script lang="ts">
  // Escolher a música tema da ficha: um arquivo do aparelho, um link do YouTube ou só o atalho para o Spotify.
  import { onDestroy, onMount } from 'svelte'
  import type { Agente } from '../lib/esquema'
  import { avisar } from '../lib/estado.svelte'
  import { LETRAS_MUSICA, lerSpotify, minutos, paraDados, SEGUNDOS_TRECHO, somDaFicha } from '../lib/musicaDaFicha'
  import { esquecerInteira, guardarInteira, lerInteira, temaMusical } from '../lib/temaMusical.svelte'
  import { lerYouTube, linkDoYouTube } from '../lib/youtube'
  import Icone from './Icone.svelte'
  import Modal from './Modal.svelte'

  let { agente, onfechar }: { agente: Agente; onfechar: () => void } = $props()

  // svelte-ignore state_referenced_locally
  const antes = { ...agente.music }
  let nome = $state(antes.name)
  let spotify = $state(antes.spotify)
  let youtube = $state(antes.youtube)
  /** Música escolhida agora, ou a inteira que já estava neste aparelho. */
  let arquivo = $state.raw<Blob | null>(null)
  let tirou = $state(false)
  let mudou = $state(false)
  let inicio = $state(0)
  let duracao = $state(0)
  let ouvindo = $state(false)
  let salvando = $state(false)
  let erro = $state('')
  const audio = new Audio()
  let endereco = ''

  const tem = $derived(!!arquivo || (!!antes.clip && !tirou))
  const maisTarde = $derived(Math.max(0, Math.floor(duracao - SEGUNDOS_TRECHO)))

  audio.onended = () => (ouvindo = false)
  audio.ontimeupdate = () => arquivo && audio.currentTime > inicio + SEGUNDOS_TRECHO && calar()

  onMount(async () => {
    temaMusical.parar()
    const inteira = antes.clip && (await lerInteira(agente.id, antes.clip))
    if (!inteira || arquivo || tirou) return
    await abrir(inteira.arquivo).catch(() => {})
    inicio = Math.min(inteira.inicio, maisTarde)
  })
  onDestroy(() => {
    calar()
    URL.revokeObjectURL(endereco)
  })

  function calar() {
    ouvindo = false
    audio.pause()
  }

  function abrir(blob: Blob): Promise<void> {
    calar()
    URL.revokeObjectURL(endereco)
    endereco = URL.createObjectURL(blob)
    return new Promise((ok, falhou) => {
      audio.onloadedmetadata = () => {
        duracao = Number.isFinite(audio.duration) ? audio.duration : 0
        arquivo = blob
        ok()
      }
      audio.onerror = () => falhou(new Error('Este aparelho não consegue tocar este arquivo. Tente em MP3.'))
      audio.src = endereco
    })
  }

  async function escolher(e: Event & { currentTarget: HTMLInputElement }) {
    const campo = e.currentTarget
    const novo = campo.files?.[0]
    campo.value = ''
    if (!novo) return
    erro = ''
    try {
      await abrir(novo)
      inicio = 0
      mudou = true
      nome = novo.name.replace(/\.[^.]+$/, '').slice(0, LETRAS_MUSICA)
    } catch (e) {
      erro = (e as Error).message
    }
  }

  async function ouvir() {
    if (ouvindo) return calar()
    if (!arquivo) {
      const som = somDaFicha(antes.clip)
      if (!som) return void (erro = 'A música desta ficha não pôde ser lida.')
      if (!endereco) audio.src = endereco = URL.createObjectURL(som)
    }
    audio.volume = temaMusical.volume
    audio.currentTime = arquivo ? inicio : 0
    ouvindo = true
    audio.play().catch(() => ((ouvindo = false), (erro = 'Este aparelho não conseguiu tocar a música.')))
  }

  function tirar() {
    calar()
    arquivo = null
    tirou = true
    nome = ''
  }

  async function salvar() {
    erro = ''
    const doSpotify = spotify.trim() ? lerSpotify(spotify) : ''
    const doYouTube = youtube.trim() ? lerYouTube(youtube) : null
    if (doSpotify === null) return void (erro = 'O link do Spotify não serve. No Spotify, use Compartilhar e Copiar link.')
    if (youtube.trim() && !doYouTube) return void (erro = 'O link do YouTube não serve. Use o de um vídeo ou de uma lista pública.')
    salvando = true
    calar()
    try {
      let clip = tirou ? '' : antes.clip
      if (arquivo && mudou) {
        const { fazerTrecho } = await import('../lib/trecho')
        clip = await paraDados(await fazerTrecho(arquivo, inicio))
        // Sem espaço para a inteira, o trecho basta.
        await guardarInteira(agente.id, clip, arquivo, inicio).catch((e) => console.warn('A música inteira não coube neste aparelho', e))
      } else if (tirou) await esquecerInteira(agente.id)
      Object.assign(agente.music, { name: nome.trim().slice(0, LETRAS_MUSICA), clip, spotify: doSpotify, youtube: doYouTube ? linkDoYouTube(doYouTube) : '' })
      avisar({ tipo: 'info', titulo: 'Música tema salva' })
      onfechar()
    } catch (e) {
      console.warn('A música tema não ficou pronta', e)
      erro = e instanceof Error ? e.message : 'Não foi possível preparar a música.'
    } finally {
      salvando = false
    }
  }
</script>

<Modal aberto titulo="Música tema" {onfechar} largura="480px">
  <div class="partes">
    <section>
      <h3>Música do aparelho</h3>
      {#if tem}
        <label>
          Nome
          <input bind:value={nome} maxlength={LETRAS_MUSICA} />
        </label>
        {#if arquivo && maisTarde > 0}
          <label>
            O trecho começa em {minutos(inicio)}
            <input type="range" min="0" max={maisTarde} step="1" bind:value={inicio} oninput={() => ((mudou = true), calar())} />
          </label>
        {/if}
      {/if}
      <div class="linha">
        {#if tem}<button type="button" onclick={ouvir}><Icone nome={ouvindo ? 'parar' : 'tocar'} tamanho={16} /> {ouvindo ? 'Parar' : 'Ouvir o trecho'}</button>{/if}
        <label class="botao-arquivo">
          <Icone nome="subir" tamanho={16} />
          {tem ? 'Trocar' : 'Escolher música'}
          <input class="sr-only" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" onchange={escolher} disabled={salvando} />
        </label>
        {#if tem}<button type="button" onclick={tirar}><Icone nome="lixeira" tamanho={16} /> Tirar</button>{/if}
      </div>
      <p>Neste aparelho toca a música inteira. Nos outros e na mesa, o trecho de até 1 minuto que vai com a ficha.</p>
    </section>
    <section>
      <h3>YouTube</h3>
      <label>
        Link do vídeo ou da lista
        <input type="url" bind:value={youtube} placeholder="https://www.youtube.com/..." />
      </label>
      <p>{tem ? 'Só toca se não houver música do aparelho.' : 'Um vídeo pequeno fica na tela enquanto toca. Na mesa, o mestre só toca a música do aparelho.'}</p>
    </section>
    <section>
      <h3>Spotify</h3>
      <label>
        Link da música ou da lista
        <input type="url" bind:value={spotify} placeholder="https://open.spotify.com/..." />
      </label>
      <p>Vira um botão na ficha que abre o aplicativo do Spotify.</p>
    </section>
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
  </div>
  {#snippet rodape()}
    <button type="button" onclick={onfechar}>Cancelar</button>
    <button type="button" class="botao-primario" onclick={salvar} disabled={salvando}>{salvando ? 'Preparando...' : 'Salvar'}</button>
  {/snippet}
</Modal>

<style>
  .partes,
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .partes {
    gap: var(--space-5);
  }
  h3,
  p {
    margin: 0;
  }
  p {
    color: var(--texto-suave);
  }
  .erro {
    color: var(--perigo, var(--destaque-forte));
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  input[type='range'] {
    accent-color: var(--destaque);
  }
  .linha {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .linha button,
  .botao-arquivo {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .botao-arquivo {
    position: relative;
    padding: 0 var(--space-3);
    border: 1px solid var(--borda-forte, var(--borda));
    border-radius: var(--raio);
    cursor: pointer;
  }
  .botao-arquivo:focus-within {
    outline: 2px solid var(--destaque);
  }
</style>
