<script lang="ts">
  // Janela da foto do agente ou da imagem da campanha: arrastar e aproximar para escolher a parte que aparece, trocar e remover.
  // Trabalha num rascunho: nada muda até "Salvar".
  import type { Agente } from '../lib/esquema'
  import { avisar } from '../lib/estado.svelte'
  import { imagemDaFicha, arrastarFoto, FOCO_PADRAO, posicaoDaFoto, ZOOM_MAXIMO, ZOOM_MINIMO, type FocoFoto } from '../lib/foto'
  import { reduzirImagem } from '../lib/imagens'
  import FotoEnquadrada from './FotoEnquadrada.svelte'
  import Icone from './Icone.svelte'
  import Modal from './Modal.svelte'

  type Foto = Pick<Agente['info'], 'photoUrl' | 'photoFocus'>
  interface Props {
    foto: Foto
    onfechar: () => void
    salvar: (foto: Foto) => void
    titulo?: string
    coisa?: string
    dica?: string
    semFoto?: string
    /** Mostra também o corte quadrado que a ficha usa. */
    naFicha?: boolean
    /** Como guardar o arquivo escolhido: até 320 px, dentro da própria ficha. */
    reduzir?: (arquivo: File) => Promise<string>
  }
  /** Montar só quando for abrir ({#if}): o rascunho nasce da foto daquele momento. */
  let {
    foto,
    onfechar,
    salvar,
    titulo = 'Foto do agente',
    coisa = 'foto',
    dica = 'Arraste a foto para escolher a parte que aparece na tela Agentes.',
    semFoto = 'Este agente está sem foto.',
    naFicha = true,
    reduzir = (arquivo) => reduzirImagem(arquivo, 320),
  }: Props = $props()

  // svelte-ignore state_referenced_locally
  let url = $state(imagemDaFicha(foto.photoUrl))
  // svelte-ignore state_referenced_locally
  let foco = $state<FocoFoto>({ ...(foto.photoFocus ?? FOCO_PADRAO) })
  // svelte-ignore state_referenced_locally
  let mexeu = $state(!!foto.photoFocus)
  let entrada: HTMLInputElement | undefined = $state()
  let imagem: HTMLImageElement | undefined = $state()
  let moldura: HTMLDivElement | undefined = $state()
  /** Onde o dedo ou o mouse estava (movementX/Y muda de unidade entre navegadores). */
  let ponto = $state<{ x: number; y: number } | null>(null)

  function mover(dx: number, dy: number) {
    if (!imagem?.naturalWidth || !moldura) return
    foco = arrastarFoto(
      foco,
      dx,
      dy,
      { largura: imagem.naturalWidth, altura: imagem.naturalHeight },
      { largura: moldura.clientWidth, altura: moldura.clientHeight },
    )
    mexeu = true
  }

  function aoMover(e: PointerEvent) {
    if (!ponto || !e.isPrimary) return
    mover(e.clientX - ponto.x, e.clientY - ponto.y)
    ponto = { x: e.clientX, y: e.clientY }
  }

  function teclas(e: KeyboardEvent) {
    const passo = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]
    if (!passo) return
    e.preventDefault()
    mover(passo[0], passo[1])
  }

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      avisar({ tipo: 'erro', titulo: 'Foto', texto: 'Escolha um arquivo de imagem.' })
      return
    }
    try {
      url = await reduzir(arquivo)
      foco = { ...FOCO_PADRAO }
      mexeu = false
    } catch {
      avisar({ tipo: 'erro', titulo: 'Foto', texto: 'Não foi possível ler a imagem.' })
    } finally {
      if (entrada) entrada.value = ''
    }
  }

  function concluir() {
    salvar({ photoUrl: url, photoFocus: url && mexeu ? $state.snapshot(foco) : null })
    onfechar()
  }
</script>

<Modal aberto {titulo} {onfechar} largura="460px">
  {#if url}
    <p class="dica">{dica}</p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      bind:this={moldura}
      class="moldura"
      class:arrastando={!!ponto}
      role="group"
      tabindex="0"
      aria-label="Enquadramento da foto: arraste ou use as setas"
      onkeydown={teclas}
      onpointerdown={(e) => {
        if (!e.isPrimary) return
        e.currentTarget.setPointerCapture(e.pointerId)
        ponto = { x: e.clientX, y: e.clientY }
      }}
      onpointermove={aoMover}
      onpointerup={(e) => e.isPrimary && (ponto = null)}
      onpointercancel={() => (ponto = null)}
    >
      <FotoEnquadrada {url} {foco} />
    </div>
    <div class="ajustes">
      <label>
        <span>Afastar ou aproximar</span>
        <input type="range" min={ZOOM_MINIMO} max={ZOOM_MAXIMO} step="0.05" bind:value={foco.zoom} oninput={() => (mexeu = true)} />
      </label>
      <figure hidden={!naFicha}>
        <img bind:this={imagem} src={url} alt="" style:object-position={mexeu ? posicaoDaFoto(foco) : undefined} />
        <figcaption>Na ficha</figcaption>
      </figure>
    </div>
  {:else}
    <p class="dica">{semFoto}</p>
  {/if}
  <div class="acoes">
    <button type="button" onclick={() => entrada?.click()}>
      <Icone nome="imagem" tamanho={16} /> {url ? 'Trocar' : 'Escolher'} {coisa}
    </button>
    {#if url}
      <button type="button" class="botao-perigo" onclick={() => (url = '')}><Icone nome="lixeira" tamanho={16} /> Remover</button>
    {/if}
  </div>
  <input
    bind:this={entrada}
    class="sr-only"
    type="file"
    accept="image/*"
    aria-label="Arquivo da foto"
    onchange={(e) => escolher(e.currentTarget.files?.[0])}
  />
  {#snippet rodape()}
    <button type="button" onclick={onfechar}>Cancelar</button>
    <button type="button" class="botao-primario" onclick={concluir}>Salvar</button>
  {/snippet}
</Modal>

<style>
  .dica {
    margin: 0 0 var(--space-3);
    color: var(--texto-suave);
  }
  .moldura {
    position: relative;
    aspect-ratio: 2;
    overflow: hidden;
    border: 2px solid var(--destaque);
    border-radius: var(--raio-p);
    background: var(--bg);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .moldura.arrastando {
    cursor: grabbing;
  }
  .ajustes {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin: var(--space-3) 0;
  }
  label {
    flex: 1;
    display: grid;
    gap: var(--space-1);
  }
  input[type='range'] {
    width: 100%;
    min-height: 32px;
    accent-color: var(--destaque);
  }
  figure {
    margin: 0;
    text-align: center;
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  figure img {
    display: block;
    object-fit: cover;
    width: 72px;
    height: 72px;
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
  }
  .acoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .acoes button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
</style>
