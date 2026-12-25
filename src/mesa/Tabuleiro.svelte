<script lang="ts">
  // O mapa com a grade e os tokens. Arrastar o fundo move a vista; roda do mouse ou dois dedos dão
  // zoom; arrastar um token move o token. Com uma ferramenta ligada, arrastar usa a ferramenta (dois
  // dedos e o botão do meio continuam movendo a vista). As alças mudam o tamanho do token e do mapa.
  import { onMount, untrack } from 'svelte'
  import { dimensoes, iniciais, LIMITE_PONTOS, medir, tamanhoPuxado, type Retangulo, type Token } from '../lib/mesa/cena'
  import type { Sala } from '../lib/mesa/sala.svelte'

  interface Props {
    sala: Sala
    selecionado?: string | null
    /** `area` marca um retângulo; `desenho` faz um traço livre. */
    ferramenta?: 'mover' | 'regua' | 'area' | 'desenho'
    cor?: string
    aoMarcar?: (r: Retangulo) => void
    aoDesenhar?: (pontos: number[], largura: number) => void
    /** Só o mestre muda tamanhos. */
    aoMudarToken?: (id: string, tamanho: number) => void
    /** Quando existe, o canto do mapa pode ser puxado. */
    aoMudarMapa?: (largura: number, altura: number) => void
  }
  let { sala, selecionado = $bindable(null), ferramenta = 'mover', cor = '#ffffff', aoMarcar, aoDesenhar, aoMudarToken, aoMudarMapa }: Props = $props()

  const ZOOM_MIN = 0.05
  const ZOOM_MAX = 6
  /** Menos que isso é clique, não arrasto. */
  const FOLGA = 4

  let area: HTMLDivElement
  let vista = $state({ x: 0, y: 0, zoom: 1 })
  const tamanho = $derived(dimensoes(sala.cena))
  const lado = $derived(sala.cena.grade.tamanho)
  const fundo = $derived(sala.cena.mapa ? sala.imagens[sala.cena.mapa.imagem] : undefined)

  type Gesto = { tipo: 'vista' } | { tipo: 'ferramenta' } | { tipo: 'mapa' } | { tipo: 'tamanho'; id: string } | { tipo: 'token'; id: string; dx: number; dy: number; inicio: { x: number; y: number }; moveu: boolean }
  const dedos = new Map<number, { x: number; y: number }>()
  let gesto: Gesto | null = null
  type Ponto = { x: number; y: number }
  /** Régua ou retângulo em andamento; a régua fica na tela até a próxima medida. */
  let medida = $state<{ de: Ponto; ate: Ponto } | null>(null)
  let traco = $state<number[]>([])
  /** Tamanho do mapa enquanto o canto é puxado; só vale ao soltar. */
  let mapaNovo = $state<{ largura: number; altura: number } | null>(null)
  const larguraTraco = $derived(Math.min(200, Math.max(0.5, lado * 0.08)))
  const retangulo = $derived<Retangulo | null>(
    medida && {
      x: Math.min(medida.de.x, medida.ate.x),
      y: Math.min(medida.de.y, medida.ate.y),
      l: Math.abs(medida.de.x - medida.ate.x),
      a: Math.abs(medida.de.y - medida.ate.y),
    },
  )
  const puxavel = $derived(aoMudarToken ? sala.cena.tokens.find((t) => t.id === selecionado) : undefined)
  const linha = (pontos: number[]) => pontos.reduce((d, n, i) => d + (i % 2 ? ' ' : i ? ' L' : 'M') + n, '')

  $effect(() => {
    void ferramenta
    medida = null
    traco = []
  })

  function comecarFerramenta(p: Ponto) {
    const m = noMapa(p)
    if (ferramenta === 'desenho') traco = [Math.round(m.x), Math.round(m.y)]
    else medida = { de: m, ate: m }
    gesto = { tipo: 'ferramenta' }
  }

  function seguirFerramenta(p: Ponto) {
    const m = noMapa(p)
    if (ferramenta === 'desenho') {
      const n = traco.length
      const longe = Math.hypot(m.x - traco[n - 2], m.y - traco[n - 1]) * vista.zoom >= 3
      if (longe && n + 2 <= LIMITE_PONTOS) traco.push(Math.round(m.x), Math.round(m.y))
    } else if (medida) medida.ate = m
  }

  function terminarFerramenta() {
    if (ferramenta === 'desenho') {
      if (traco.length >= 4) aoDesenhar?.($state.snapshot(traco), larguraTraco)
      traco = []
    } else if (ferramenta === 'area') {
      if (retangulo && retangulo.l * vista.zoom > FOLGA && retangulo.a * vista.zoom > FOLGA) aoMarcar?.(retangulo)
      medida = null
    }
  }

  export function enquadrar() {
    const { width, height } = area.getBoundingClientRect()
    if (!width || !height) return
    const zoom = limitarZoom(Math.min(width / tamanho.largura, height / tamanho.altura) * 0.96)
    vista = { zoom, x: (width - tamanho.largura * zoom) / 2, y: (height - tamanho.altura * zoom) / 2 }
  }

  /** Ponto do mapa que está no meio da tela (onde nasce um token novo). */
  export function centro() {
    const { width, height } = area.getBoundingClientRect()
    return { x: (width / 2 - vista.x) / vista.zoom, y: (height / 2 - vista.y) / vista.zoom }
  }

  const limitarZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

  function aproximar(fator: number, x: number, y: number) {
    const zoom = limitarZoom(vista.zoom * fator)
    const f = zoom / vista.zoom
    vista = { zoom, x: x - (x - vista.x) * f, y: y - (y - vista.y) * f }
  }

  const naArea = (e: { clientX: number; clientY: number }) => {
    const r = area.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const noMapa = (p: { x: number; y: number }) => ({ x: (p.x - vista.x) / vista.zoom, y: (p.y - vista.y) / vista.zoom })

  // Mapa novo (ou o primeiro que chega): mostra inteiro.
  $effect(() => {
    void sala.cena.mapa?.imagem
    untrack(enquadrar)
  })

  onMount(() => {
    // `passive: false` para a página não dar zoom junto.
    const roda = (e: WheelEvent) => {
      e.preventDefault()
      const p = naArea(e)
      const passo = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY
      aproximar(Math.exp(-Math.max(-200, Math.min(200, passo)) * 0.0015), p.x, p.y)
    }
    area.addEventListener('wheel', roda, { passive: false })
    return () => area.removeEventListener('wheel', roda)
  })

  /** Shift troca o encaixe na grade só para este movimento. */
  const trocado = (e: PointerEvent) => sala.cena.grade.encaixar !== e.shiftKey

  function apertar(e: PointerEvent) {
    if (e.button > 1) return
    const p = naArea(e)
    dedos.set(e.pointerId, p)
    area.setPointerCapture(e.pointerId)
    if (dedos.size > 1) {
      // Segundo dedo: vira zoom, e o token que estava sendo arrastado é solto.
      if (gesto?.tipo === 'token' && gesto.moveu) sala.soltar(gesto.id)
      if (gesto?.tipo === 'ferramenta') {
        medida = null
        traco = []
      }
      mapaNovo = null
      gesto = { tipo: 'vista' }
      return
    }
    if (e.button === 1) {
      e.preventDefault()
      gesto = { tipo: 'vista' }
      return
    }
    const alca = (e.target as HTMLElement).closest<HTMLElement>('[data-alca]')?.dataset.alca
    if (alca) {
      gesto = alca === 'mapa' ? { tipo: 'mapa' } : { tipo: 'tamanho', id: alca }
      return
    }
    if (ferramenta !== 'mover') {
      comecarFerramenta(p)
      return
    }
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-token]')?.dataset.token
    const token = id ? sala.cena.tokens.find((t) => t.id === id) : undefined
    if (token) {
      if (sala.podeMover(token)) {
        const m = noMapa(p)
        gesto = { tipo: 'token', id: token.id, dx: token.x - m.x, dy: token.y - m.y, inicio: p, moveu: false }
        return
      }
      selecionado = token.id
    } else selecionado = null
    gesto = { tipo: 'vista' }
  }

  function mover(e: PointerEvent) {
    const antes = dedos.get(e.pointerId)
    if (!antes || !gesto) return
    const p = naArea(e)
    if (gesto.tipo === 'token') {
      if (!gesto.moveu && Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < FOLGA) return
      gesto.moveu = true
      const m = noMapa(p)
      sala.arrastar(gesto.id, m.x + gesto.dx, m.y + gesto.dy)
    } else if (gesto.tipo === 'ferramenta') {
      seguirFerramenta(p)
    } else if (gesto.tipo === 'tamanho') {
      const { id } = gesto
      const t = sala.cena.tokens.find((x) => x.id === id)
      const m = noMapa(p)
      if (t) aoMudarToken?.(id, tamanhoPuxado(sala.cena, Math.max(Math.abs(m.x - t.x), Math.abs(m.y - t.y)), trocado(e)))
    } else if (gesto.tipo === 'mapa') {
      // Pelo canto a proporção se mantém; os campos do painel mudam cada lado separado.
      const m = noMapa(p)
      const f = Math.max(0.02, m.x / tamanho.largura, m.y / tamanho.altura)
      mapaNovo = { largura: tamanho.largura * f, altura: tamanho.altura * f }
    } else if (dedos.size === 2) {
      const outro = [...dedos.entries()].find(([id]) => id !== e.pointerId)![1]
      const d0 = Math.hypot(antes.x - outro.x, antes.y - outro.y)
      const d1 = Math.hypot(p.x - outro.x, p.y - outro.y)
      vista.x += (p.x - antes.x) / 2
      vista.y += (p.y - antes.y) / 2
      if (d0 > 0) aproximar(d1 / d0, (p.x + outro.x) / 2, (p.y + outro.y) / 2)
    } else if (dedos.size === 1) {
      vista.x += p.x - antes.x
      vista.y += p.y - antes.y
    }
    dedos.set(e.pointerId, p)
  }

  function soltar(e: PointerEvent) {
    if (!dedos.delete(e.pointerId)) return
    if (gesto?.tipo === 'token') {
      // Só o clique seleciona: arrastar não abre o cartão do token por cima do mapa.
      if (gesto.moveu) sala.soltar(gesto.id, trocado(e))
      else selecionado = gesto.id
    }
    if (gesto?.tipo === 'ferramenta') terminarFerramenta()
    if (gesto?.tipo === 'mapa' && mapaNovo) aoMudarMapa?.(mapaNovo.largura, mapaNovo.altura)
    mapaNovo = null
    gesto = dedos.size ? { tipo: 'vista' } : null
  }

  const SETAS: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }

  function tecla(e: KeyboardEvent, token: Token) {
    if (SETAS[e.key]) {
      e.preventDefault()
      sala.passo(token.id, ...SETAS[e.key])
    }
  }
</script>

<div
  class="area"
  class:com-ferramenta={ferramenta !== 'mover'}
  role="application"
  aria-label="Mapa da mesa"
  bind:this={area}
  onpointerdown={apertar}
  onpointermove={mover}
  onpointerup={soltar}
  onpointercancel={soltar}
>
  <div
    class="mapa"
    class:sem-mapa={!sala.cena.mapa}
    style:width="{tamanho.largura}px"
    style:height="{tamanho.altura}px"
    style:transform="translate({vista.x}px, {vista.y}px) scale({vista.zoom})"
  >
    {#if fundo}
      <img class="fundo" src={fundo} alt="" draggable="false" />
    {:else if sala.cena.mapa}
      <p class="recebendo" style:font-size="{16 / vista.zoom}px">Recebendo o mapa…</p>
    {/if}
    {#if sala.cena.desenhos.length || traco.length}
      <svg class="grade" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
        {#each sala.cena.desenhos as d (d.id)}<path d={linha(d.pontos)} stroke={d.cor} stroke-width={d.largura} />{/each}
        {#if traco.length}<path d={linha(traco)} stroke={cor} stroke-width={larguraTraco} />{/if}
      </svg>
    {/if}
    {#if sala.cena.grade.visivel}
      <svg class="grade" width={tamanho.largura} height={tamanho.altura} style:opacity={sala.cena.grade.opacidade} aria-hidden="true">
        <defs>
          <pattern id="grade-mesa" x={sala.cena.grade.x} y={sala.cena.grade.y} width={lado} height={lado} patternUnits="userSpaceOnUse">
            <path d="M {lado} 0 L 0 0 0 {lado}" fill="none" stroke="rgb(0 0 0 / 55%)" stroke-width={3 / vista.zoom} />
            <path d="M {lado} 0 L 0 0 0 {lado}" fill="none" stroke="rgb(255 255 255 / 45%)" stroke-width={1 / vista.zoom} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grade-mesa)" />
      </svg>
    {/if}
    {#each sala.cena.tokens as t (t.id)}
      {@const px = t.tamanho * lado}
      <button
        class="token"
        class:selecionado={selecionado === t.id}
        class:preso={!sala.podeMover(t)}
        class:oculto={t.oculto}
        class:livre={t.formato === 'livre' && t.imagem}
        data-token={t.id}
        aria-label={t.nome || 'Token sem nome'}
        style:left="{t.x - px / 2}px"
        style:top="{t.y - px / 2}px"
        style:width="{px}px"
        style:height="{px}px"
        style:--cor={t.cor}
        style:--opacidade={t.opacidade}
        style:--traco="{Math.max(Math.min(px, lado * 1.5) * 0.05, 1.5 / vista.zoom)}px"
        onfocus={(e) => e.currentTarget.matches(':focus-visible') && (selecionado = t.id)}
        onkeydown={(e) => tecla(e, t)}
      >
        {#if t.imagem && sala.imagens[t.imagem]}
          <img src={sala.imagens[t.imagem]} alt="" draggable="false" />
        {:else}
          <span class="letras" style:font-size="{px * 0.4}px">{iniciais(t.nome)}</span>
        {/if}
        {#if t.pv && (t.pvVisivel || sala.mestre)}
          <span class="pv" title="{t.pv.atual} de {t.pv.max} PV">
            <span style:width="{Math.max(0, Math.min(100, (t.pv.atual / t.pv.max) * 100))}%"></span>
          </span>
        {/if}
        {#if t.nome}
          <span class="nome" style:font-size="{Math.max(Math.min(px, lado * 1.5) * 0.2, 11 / vista.zoom)}px">{t.nome}</span>
        {/if}
      </button>
    {/each}
    {#if puxavel}
      {@const meio = (puxavel.tamanho * lado) / 2}
      <span
        class="alca"
        data-alca={puxavel.id}
        title="Puxe para mudar o tamanho"
        style:left="{puxavel.x + meio}px"
        style:top="{puxavel.y + meio}px"
        style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
      ></span>
    {/if}
    {#if aoMudarMapa && sala.cena.mapa}
      {@const m = mapaNovo ?? tamanho}
      {#if mapaNovo}<div class="mapa-novo" style:width="{m.largura}px" style:height="{m.altura}px" style:border-width="{2 / vista.zoom}px"></div>{/if}
      <span
        class="alca"
        data-alca="mapa"
        title="Puxe para mudar o tamanho do mapa"
        style:left="{m.largura}px"
        style:top="{m.altura}px"
        style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
      ></span>
    {/if}
    {#if sala.cena.nevoa.ligada}
      <svg class="nevoa" class:do-mestre={sala.mestre} width={tamanho.largura} height={tamanho.altura} aria-hidden="true">
        <mask id="nevoa-mesa" maskUnits="userSpaceOnUse" x="0" y="0" width={tamanho.largura} height={tamanho.altura}>
          <rect width="100%" height="100%" fill="white" />
          {#each sala.cena.nevoa.areas as r, i (i)}
            <rect x={r.x} y={r.y} width={r.l} height={r.a} fill={r.modo === 'revelar' ? 'black' : 'white'} />
          {/each}
        </mask>
        <rect width="100%" height="100%" mask="url(#nevoa-mesa)" />
      </svg>
    {/if}
    {#if medida && retangulo}
      <svg class="marcacao" aria-hidden="true" stroke-width={2 / vista.zoom}>
        {#if ferramenta === 'regua'}
          <line x1={medida.de.x} y1={medida.de.y} x2={medida.ate.x} y2={medida.ate.y} />
        {:else}
          <rect x={retangulo.x} y={retangulo.y} width={retangulo.l} height={retangulo.a} />
        {/if}
      </svg>
      {#if ferramenta === 'regua'}
        <output class="distancia" style:left="{medida.ate.x}px" style:top="{medida.ate.y}px" style:font-size="{14 / vista.zoom}px"
          >{medir(sala.cena, medida.de, medida.ate)}</output
        >
      {/if}
    {/if}
    {#each sala.rolagens as r (r.id)}
      {#each sala.cena.tokens.filter((t) => r.tokens.includes(t.id)) as t (t.id)}
        <span
          class="balao"
          class:critico={r.critico}
          style:left="{t.x}px"
          style:top="{t.y - (t.tamanho * lado) / 2}px"
          style:font-size="{16 / vista.zoom}px">{r.resultado}</span
        >
      {/each}
    {/each}
  </div>
</div>

<style>
  .area {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    cursor: grab;
    background: var(--bg);
  }
  .area:active {
    cursor: grabbing;
  }
  .com-ferramenta,
  .com-ferramenta:active,
  .com-ferramenta .token {
    cursor: crosshair;
  }
  .mapa {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }
  .sem-mapa {
    background: var(--bg-campo);
  }
  .fundo,
  .grade {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .recebendo {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--texto-suave);
    background: var(--bg-campo);
  }
  .token {
    position: absolute;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    cursor: grab;
    touch-action: none;
  }
  /* O fundo e a borda ficam atrás da imagem, para a opacidade valer para tudo menos o nome e os PV. */
  .token::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: var(--cor);
    box-shadow: 0 0 0 var(--traco) var(--cor);
    opacity: var(--opacidade);
  }
  .token.livre,
  .token.livre img {
    border-radius: 0;
  }
  .token.livre::before {
    content: none;
  }
  .token.livre img {
    object-fit: contain;
  }
  .token:hover:not(:disabled) {
    background: transparent;
  }
  .token.preso {
    cursor: default;
  }
  .token.selecionado {
    z-index: 1;
    outline: var(--traco) solid var(--texto);
    outline-offset: var(--traco);
  }
  .token img {
    position: relative;
    opacity: var(--opacidade);
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
    display: block;
    pointer-events: none;
  }
  .token.oculto {
    opacity: 0.45;
  }
  .pv {
    position: absolute;
    left: 5%;
    bottom: 0;
    width: 90%;
    height: 12%;
    border-radius: 1em;
    overflow: hidden;
    background: rgb(14 16 19 / 85%);
    pointer-events: none;
  }
  .pv span {
    display: block;
    height: 100%;
    background: var(--pv);
  }
  .nevoa,
  .marcacao {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 2;
    pointer-events: none;
    fill: var(--bg);
  }
  .nevoa.do-mestre {
    opacity: 0.55;
  }
  .marcacao {
    z-index: 3;
    overflow: visible;
    fill: var(--destaque-fundo);
    stroke: var(--destaque-forte);
  }
  .distancia,
  .balao {
    position: absolute;
    z-index: 3;
    padding: 0.2em 0.6em;
    border-radius: 0.5em;
    background: var(--bg-elevado);
    color: var(--texto);
    white-space: nowrap;
    pointer-events: none;
  }
  .distancia {
    transform: translate(0.8em, -130%);
  }
  .balao {
    /* Abaixo da névoa: a rolagem não pode mostrar onde está um token coberto. */
    z-index: 1;
    transform: translate(-50%, -120%);
    font-weight: 700;
  }
  .balao.critico {
    background: var(--aviso);
    color: var(--bg);
  }
  .alca {
    position: absolute;
    z-index: 3;
    width: 18px;
    height: 18px;
    border: 3px solid var(--bg);
    border-radius: 50%;
    background: var(--destaque-forte);
    cursor: nwse-resize;
    touch-action: none;
  }
  /* Área de toque maior que o desenho, para o dedo. */
  .alca::after {
    content: '';
    position: absolute;
    inset: -14px;
  }
  .mapa-novo {
    position: absolute;
    top: 0;
    left: 0;
    border: 0 dashed var(--destaque-forte);
    pointer-events: none;
  }
  .letras {
    position: relative;
    opacity: var(--opacidade);
    font-weight: 700;
    color: var(--bg);
    line-height: 1;
  }
  .nome {
    position: absolute;
    top: calc(100% + var(--traco) * 1.5);
    left: 50%;
    transform: translateX(-50%);
    padding: 0.1em 0.45em;
    border-radius: 0.4em;
    background: rgb(14 16 19 / 78%);
    color: var(--texto);
    white-space: nowrap;
    line-height: 1.3;
    pointer-events: none;
  }
</style>
