<script lang="ts">
  // Recorte da foto que cobre o dado: a pessoa arrasta, aproxima e gira a foto dentro da forma da face e vê ao
  // lado o dado pronto. Trabalha num rascunho: o dado só muda em "Usar no dado".
  import { pintarRecorte } from '../lib/dados3d/arquivos'
  import type { Retratista } from '../lib/dados3d/palco3d'
  import { AJUSTE_PADRAO, contornos, mexer, ZOOM_MAXIMO, ZOOM_MINIMO, type Ajuste, type ModoDaImagem, type Ponto } from '../lib/dados3d/recorte'
  import type { Numeracao } from '../lib/dados3d/solidos'
  import { dados3d } from '../lib/dados3d.svelte'
  import Modal from './Modal.svelte'

  interface Props {
    foto: HTMLCanvasElement
    ajuste: Ajuste
    /** Null enquanto os dados 3D não abrem. */
    retratista: Retratista | null
    onfechar: () => void
    salvar: (foto: HTMLCanvasElement, ajuste: Ajuste, modo: ModoDaImagem) => Promise<void>
  }
  /** Montar só quando for abrir ({#if}): o rascunho nasce do ajuste daquele momento. */
  let { foto, ajuste, retratista, onfechar, salvar }: Props = $props()

  const DADOS: Numeracao[] = ['d20', 'd12', 'd10', 'd8', 'd6', 'd4']
  const MODOS = [
    { chave: 'faces', nome: 'Em cada face' },
    { chave: 'inteiro', nome: 'No dado inteiro' },
  ] as const

  // svelte-ignore state_referenced_locally
  let atual = $state.raw(ajuste)
  let modo = $state<ModoDaImagem>(dados3d.pele.imagem?.modo ?? 'faces')
  let dado = $state<Numeracao>('d20')
  let salvando = $state(false)

  const forma = $derived(contornos(dado, modo))
  /** Quadrado do recorte que aparece na tela: a forma, com uma folga em volta. */
  const vista = $derived.by(() => {
    const [xs, ys] = [forma.borda.map((p) => p[0]), forma.borda.map((p) => p[1])]
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const lado = Math.max(x1 - x0, y1 - y0) * 1.16
    return { x: (x0 + x1 - lado) / 2, y: (y0 + y1 - lado) / 2, lado }
  })

  function pintarMoldura(tela: HTMLCanvasElement) {
    $effect(() => {
      const g = tela.getContext('2d')
      if (!g) return
      const pontos = Math.round(tela.clientWidth * Math.min(devicePixelRatio || 1, 2)) || 280
      if (tela.width !== pontos) tela.width = tela.height = pontos
      const e = pontos / vista.lado
      const caminho = (lista: Ponto[]) => {
        const p = new Path2D()
        for (const [x, y] of lista) p.lineTo((x - vista.x) * e, (y - vista.y) * e)
        p.closePath()
        return p
      }
      const borda = caminho(forma.borda)
      const pintarFoto = () => {
        g.save()
        g.translate(-vista.x * e, -vista.y * e)
        pintarRecorte(g, e, foto, atual)
        g.restore()
      }
      g.fillStyle = '#101014'
      g.fillRect(0, 0, pontos, pontos)
      g.globalAlpha = 0.3
      pintarFoto()
      g.globalAlpha = 1
      g.save()
      g.clip(borda)
      // Onde a foto não chega, aparece a cor do dado.
      g.fillStyle = dados3d.pele.corpo
      g.fillRect(0, 0, pontos, pontos)
      pintarFoto()
      g.restore()
      g.lineJoin = 'round'
      const riscar = (p: Path2D, grosso: number) => {
        // Escuro por baixo e claro por cima: dá para ver em qualquer foto.
        for (const [cor, largura] of [['rgb(0 0 0 / 65%)', grosso * 2], ['#fff', grosso]] as const) {
          g.strokeStyle = cor
          g.lineWidth = (largura * pontos) / 300
          g.stroke(p)
        }
      }
      for (const f of forma.faces) riscar(caminho(f), 0.8)
      riscar(borda, 2)
    })
  }

  function pintarDado(tela: HTMLCanvasElement) {
    const pronta = document.createElement('canvas')
    pronta.width = pronta.height = 256
    const g = pronta.getContext('2d')!
    $effect(() => {
      const r = retratista
      if (!r) return
      g.clearRect(0, 0, 256, 256)
      pintarRecorte(g, 256, foto, atual)
      const pele = r.comPrevia($state.snapshot(dados3d.pele), pronta, modo)
      const [qual, parado] = [dado, matchMedia('(prefers-reduced-motion: reduce)').matches]
      const pintar = (agora: number) => {
        r.retratar(tela, pele, parado ? 0 : agora / 1000, 20, qual)
        quadro = parado ? 0 : requestAnimationFrame(pintar)
      }
      let quadro = requestAnimationFrame(pintar)
      return () => cancelAnimationFrame(quadro)
    })
  }

  // ---------- Dedos, mouse e teclado ----------

  /** Menos que isto de giro, com dois dedos, é só o jeito da mão ao aproximar. */
  const FOLGA_GIRO = 10
  const dedos = new Map<number, Ponto>()
  let arrastando = $state(false)
  let torcido = 0

  function pontoDe(e: PointerEvent | WheelEvent, tela: Element): Ponto {
    const c = tela.getBoundingClientRect()
    return [vista.x + ((e.clientX - c.left) / c.width) * vista.lado, vista.y + ((e.clientY - c.top) / c.height) * vista.lado]
  }
  const meio = ([a, b]: Ponto[]): Ponto => (b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : a)

  function aoMover(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (!dedos.has(e.pointerId)) return
    const antes = [...dedos.values()]
    dedos.set(e.pointerId, pontoDe(e, e.currentTarget))
    const agora = [...dedos.values()]
    let [escala, giro] = [1, 0]
    if (agora.length === 2) {
      const [[a, b], [c, d]] = [antes, agora]
      const longe = (p: Ponto, q: Ponto) => Math.hypot(q[0] - p[0], q[1] - p[1]) || 1e-3
      const angulo = (p: Ponto, q: Ponto) => (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI
      escala = longe(c, d) / longe(a, b)
      giro = ((((angulo(c, d) - angulo(a, b) + 180) % 360) + 360) % 360) - 180
      if (Math.abs(torcido) < FOLGA_GIRO) {
        torcido += giro
        giro = 0
      }
    }
    atual = mexer(atual, foto, meio(antes), meio(agora), escala, giro)
  }

  function soltar(e: PointerEvent) {
    dedos.delete(e.pointerId)
    torcido = 0
    arrastando = dedos.size > 0
  }

  /** O meio da forma: é em volta dele que os controles aproximam e giram. */
  const centro = $derived<Ponto>([vista.x + vista.lado / 2, vista.y + vista.lado / 2])

  function teclas(e: KeyboardEvent) {
    const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!passo) return
    e.preventDefault()
    atual = mexer(atual, foto, centro, [centro[0] + passo[0] * 0.02, centro[1] + passo[1] * 0.02])
  }

  function roda(tela: HTMLElement) {
    // Pelo atributo, o navegador não deixaria segurar a rolagem da janela.
    const girou = (e: WheelEvent) => {
      e.preventDefault()
      atual = mexer(atual, foto, pontoDe(e, tela), undefined, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.002))
    }
    tela.addEventListener('wheel', girou, { passive: false })
    return { destroy: () => tela.removeEventListener('wheel', girou) }
  }

  async function concluir() {
    salvando = true
    await salvar(foto, atual, modo)
    onfechar()
  }
</script>

<Modal aberto titulo="Ajustar a foto no dado" {onfechar} largura="620px">
  <p class="dica">Arraste a foto e use dois dedos para aproximar e girar. A parte clara é a que aparece no dado.</p>
  <div class="tudo">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class="moldura"
      class:arrastando
      role="group"
      tabindex="0"
      aria-label="Recorte da foto: arraste ou use as setas"
      use:roda
      onkeydown={teclas}
      onpointerdown={(e) => {
        if (dedos.size > 1 || e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        dedos.set(e.pointerId, pontoDe(e, e.currentTarget))
        arrastando = true
      }}
      onpointermove={aoMover}
      onpointerup={soltar}
      onpointercancel={soltar}
    >
      <canvas use:pintarMoldura aria-hidden="true"></canvas>
    </div>
    <div class="lado">
      <canvas use:pintarDado aria-hidden="true"></canvas>
      <div class="grupo dados" role="radiogroup" aria-label="Ver em qual dado">
        {#each DADOS as d (d)}<button role="radio" aria-checked={dado === d} onclick={() => (dado = d)}>{d}</button>{/each}
      </div>
    </div>
  </div>
  <div class="grupo modos" role="radiogroup" aria-label="Como a foto cobre o dado">
    {#each MODOS as m (m.chave)}<button role="radio" aria-checked={modo === m.chave} onclick={() => (modo = m.chave)}>{m.nome}</button>{/each}
  </div>
  <div class="ajustes">
    <label>
      Tamanho
      <input type="range" min={Math.log2(ZOOM_MINIMO)} max={Math.log2(ZOOM_MAXIMO)} step="0.01" value={Math.log2(atual.zoom)} oninput={(e) => (atual = mexer(atual, foto, centro, centro, 2 ** e.currentTarget.valueAsNumber / atual.zoom))} />
    </label>
    <label>
      Giro
      <input type="range" min="-180" max="179" step="1" value={atual.giro} oninput={(e) => (atual = mexer(atual, foto, centro, centro, 1, e.currentTarget.valueAsNumber - atual.giro))} />
    </label>
  </div>
  {#snippet rodape()}
    <button class="comeco" onclick={() => (atual = AJUSTE_PADRAO)}>Recomeçar</button>
    <button onclick={onfechar}>Cancelar</button>
    <button class="botao-primario" onclick={concluir} disabled={salvando}>Usar no dado</button>
  {/snippet}
</Modal>

<style>
  .dica {
    margin: 0 0 var(--space-3);
    color: var(--texto-suave);
  }
  .tudo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
  }
  .moldura {
    flex: 0 1 320px;
    min-width: 0;
    aspect-ratio: 1;
    overflow: hidden;
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .moldura.arrastando {
    cursor: grabbing;
  }
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  .lado {
    display: grid;
    flex: none;
    gap: var(--space-2);
    justify-items: center;
    width: 160px;
  }
  .grupo {
    display: flex;
    gap: var(--space-2);
  }
  .grupo button {
    min-height: 40px;
  }
  .grupo button[aria-checked='true'] {
    border-color: var(--destaque-forte);
  }
  .dados {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    width: 100%;
  }
  .dados button {
    padding: 0;
  }
  .modos {
    margin: var(--space-3) 0;
  }
  .modos button {
    flex: 1;
  }
  .ajustes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2) var(--space-4);
  }
  .comeco {
    margin-right: auto;
  }
  input {
    width: 100%;
    min-height: 32px;
    accent-color: var(--destaque);
  }
  @media (max-width: 600px) {
    .tudo {
      flex-direction: column;
    }
    .moldura {
      flex: none;
      width: min(100%, 38dvh);
    }
    .lado {
      grid-template-columns: 136px 1fr;
      align-items: center;
      width: 100%;
    }
  }
</style>
