<script lang="ts">
  // O quadro do caso, na tela toda: cartões presos por fios. Um dedo anda pelo quadro, dois aproximam, e
  // arrastar um cartão o muda de lugar. Todos veem o mesmo quadro; a vista é de cada um.
  import { onMount, tick } from 'svelte'
  import { gerarCodigo } from '../../lib/campanhaMapeamento'
  import { confirmar, perguntar } from '../../lib/dialogos.svelte'
  import { ALTURA_QUADRO, LARGURA_CARTAO, LARGURA_QUADRO, LETRAS_CASO, LIMITE_CASOS, lugarLivre, TIPOS_CARTAO, type Cartao, type Caso, type MudancaQuadro, type TipoCartao } from '../../lib/mesa/casos'
  import type { SalaJogador, SalaMestre } from '../../lib/mesa/sala.svelte'
  import Icone from '../../componentes/Icone.svelte'
  import EditarCartao from './EditarCartao.svelte'

  let {
    mestre,
    jogador,
    ver,
    ocupado,
    tentar,
    fechar,
  }: { mestre: SalaMestre | null; jogador: SalaJogador | null; /** Abre a imagem inteira. */ ver: (hash: string) => void; ocupado: boolean; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>; fechar: () => void } = $props()

  const caso = $derived<Caso | null>(mestre ? mestre.jogo.caso : (jogador?.caso ?? null))
  const podeMexer = $derived(!!mestre || (!!jogador?.jogo.quadroLivre && !jogador.semSinal && !jogador.reconectando))
  const mudar = (m: MudancaQuadro) => (mestre ? mestre.jogo.mudarQuadro(m) : podeMexer && jogador!.mudarQuadro(m))
  const figura = (hash: string) => (mestre ? mestre.miniaturas[hash] || mestre.imagens[hash] : jogador!.imagens[hash])

  $effect(() => {
    const hashes = caso?.cartoes.flatMap((k) => k.imagem ?? []) ?? []
    if (mestre) mestre.pedirMiniaturas(hashes)
    else jogador?.abrirQuadro()
  })

  let area = $state<HTMLElement>()
  let vista = $state({ x: 0, y: 0, z: 1 })
  let aberto = $state<string | null>(null)
  /** Ligando: false = não; '' = falta o primeiro cartão; id = falta o segundo. */
  let ligando = $state<string | false>(false)
  /** Cartão na mão, fora do lugar até soltar. */
  let solto = $state.raw<{ id: string; x: number; y: number } | null>(null)
  const cartaoAberto = $derived(caso?.cartoes.find((k) => k.id === aberto))

  const [Z_MIN, Z_MAX] = [0.2, 2]
  const lugar = (k: Cartao) => (solto?.id === k.id ? solto : k)
  const pontaDe = (id: string) => {
    const k = caso?.cartoes.find((k) => k.id === id)
    return k && { x: lugar(k).x + LARGURA_CARTAO / 2, y: lugar(k).y + 6 }
  }
  const fios = $derived(
    (caso?.fios ?? []).flatMap((f) => {
      const [a, b] = [pontaDe(f.de), pontaDe(f.ate)]
      // O fio pende um pouco, conforme o comprimento.
      return a && b ? [{ ...f, a, b, meio: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.min(50, Math.hypot(a.x - b.x, a.y - b.y) / 14) } }] : []
    }),
  )

  /** Mostra todos os cartões, ou o começo do quadro vazio. */
  export function enquadrar() {
    if (!area) return
    const { width: l, height: a } = area.getBoundingClientRect()
    const ks = caso?.cartoes ?? []
    const [x1, y1] = ks.length ? [Math.min(...ks.map((k) => k.x)) - 40, Math.min(...ks.map((k) => k.y)) - 40] : [0, 0]
    const [x2, y2] = ks.length ? [Math.max(...ks.map((k) => k.x)) + LARGURA_CARTAO + 40, Math.max(...ks.map((k) => k.y)) + 260] : [900, 600]
    const z = Math.max(Z_MIN, Math.min(1, l / (x2 - x1), a / (y2 - y1)))
    vista = { z, x: l / 2 - ((x1 + x2) / 2) * z, y: a / 2 - ((y1 + y2) / 2) * z }
  }
  onMount(enquadrar)
  let antes = $state('')
  $effect(() => {
    const id = caso?.id ?? ''
    if (id === antes) return
    antes = id
    aberto = null
    ligando = false
    tick().then(enquadrar)
  })

  /** Fecha o que está à frente; falso = não havia nada além do quadro. */
  export function voltar(): boolean {
    if (aberto) return ((aberto = null), true)
    if (ligando !== false) return ((ligando = false), true)
    return false
  }

  function aproximar(fator: number, cx: number, cy: number) {
    const z = Math.max(Z_MIN, Math.min(Z_MAX, vista.z * fator))
    vista = { z, x: cx - ((cx - vista.x) / vista.z) * z, y: cy - ((cy - vista.y) / vista.z) * z }
  }
  const noCentro = (fator: number) => aproximar(fator, area!.clientWidth / 2, area!.clientHeight / 2)

  function roda(e: WheelEvent) {
    e.preventDefault()
    const r = area!.getBoundingClientRect()
    aproximar(Math.exp(-e.deltaY / 500), e.clientX - r.left, e.clientY - r.top)
  }
  // Com passive: false, para a página não rolar junto.
  $effect(() => {
    const el = area
    el?.addEventListener('wheel', roda, { passive: false })
    return () => el?.removeEventListener('wheel', roda)
  })

  const dedos = new Map<number, { x: number; y: number }>()
  let mao: { id: string | null; x0: number; y0: number; k?: { x: number; y: number }; andou: boolean } | null = null
  const FOLGA = 6

  function descer(e: PointerEvent) {
    // O botão de começar fica dentro da área.
    if (e.button > 1 || !caso) return
    const alvo = (e.target as Element).closest<HTMLElement>('[data-cartao]')
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
    area!.setPointerCapture(e.pointerId)
    if (dedos.size > 1) return void ((mao = null), (solto = null))
    const k = alvo && caso?.cartoes.find((k) => k.id === alvo.dataset.cartao)
    mao = { id: k?.id ?? null, x0: e.clientX, y0: e.clientY, k: k ? { x: k.x, y: k.y } : undefined, andou: false }
  }

  function andar(e: PointerEvent) {
    const de = dedos.get(e.pointerId)
    if (!de) return
    const outro = [...dedos].find(([id]) => id !== e.pointerId)?.[1]
    const r = area!.getBoundingClientRect()
    if (outro) {
      const antes = Math.hypot(de.x - outro.x, de.y - outro.y)
      const depois = Math.hypot(e.clientX - outro.x, e.clientY - outro.y)
      vista = { ...vista, x: vista.x + (e.clientX - de.x) / 2, y: vista.y + (e.clientY - de.y) / 2 }
      if (antes > 0) aproximar(depois / antes, (e.clientX + outro.x) / 2 - r.left, (e.clientY + outro.y) / 2 - r.top)
    } else if (mao) {
      if (!mao.andou && Math.hypot(e.clientX - mao.x0, e.clientY - mao.y0) < FOLGA) return
      mao.andou = true
      if (mao.id && mao.k && podeMexer && ligando === false) {
        solto = { id: mao.id, x: Math.max(0, Math.min(LARGURA_QUADRO - LARGURA_CARTAO, mao.k.x + (e.clientX - mao.x0) / vista.z)), y: Math.max(0, Math.min(ALTURA_QUADRO - 100, mao.k.y + (e.clientY - mao.y0) / vista.z)) }
      } else vista = { ...vista, x: vista.x + e.clientX - de.x, y: vista.y + e.clientY - de.y }
    }
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }

  function subir(e: PointerEvent) {
    dedos.delete(e.pointerId)
    const m = mao
    mao = null
    if (solto) {
      if (e.type === 'pointerup') mudar({ como: 'mover', ...solto, x: Math.round(solto.x), y: Math.round(solto.y) })
      solto = null
    } else if (m && !m.andou && e.type === 'pointerup') tocar(m.id)
  }

  function tocar(id: string | null) {
    if (ligando === false) aberto = id
    else if (!id) ligando = false
    else if (!ligando) ligando = id
    else if (id === ligando) ligando = ''
    else {
      mudar({ como: 'ligar', id: gerarCodigo(12), de: ligando, ate: id })
      ligando = false
    }
  }

  function criar(tipo: TipoCartao) {
    if (!area) return
    const perto = { x: (area.clientWidth / 2 - vista.x) / vista.z - LARGURA_CARTAO / 2, y: (area.clientHeight / 3 - vista.y) / vista.z }
    const id = gerarCodigo(12)
    const p = lugarLivre(caso!, { x: Math.max(0, Math.min(LARGURA_QUADRO - LARGURA_CARTAO, Math.round(perto.x))), y: Math.max(0, Math.min(ALTURA_QUADRO - 160, Math.round(perto.y))) })
    mudar({ como: 'criar', id, tipo, titulo: '', texto: '', ...p })
    ligando = false
    aberto = id
  }

  async function novoCaso() {
    const nome = await perguntar('Nome do caso', '', { botao: 'Criar' })
    if (nome !== null) mestre!.jogo.criarCaso(nome)
  }
  async function renomear() {
    const nome = await perguntar('Nome do caso', caso!.nome, { botao: 'Mudar' })
    if (nome) mestre!.jogo.renomearCaso(nome)
  }
  async function apagar() {
    if (await confirmar(`Apagar o quadro "${caso!.nome}", com tudo o que está nele?`, { botao: 'Apagar', perigo: true })) mestre!.jogo.apagarCaso()
  }

  function teclar(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      tocar(id)
    }
  }
</script>

<section class="quadro" aria-label="Quadro do caso">
  <header>
    <button class="botao-icone" onclick={fechar} aria-label="Voltar ao mapa" title="Voltar ao mapa (Esc)"><Icone nome="voltar" /></button>
    {#if mestre && mestre.jogo.casos.length}
      <select value={mestre.jogo.casoAtual} onchange={(e) => mestre.jogo.abrirCaso(e.currentTarget.value)} aria-label="Caso que os jogadores veem">
        {#each mestre.jogo.casos as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
      </select>
      <button class="botao-icone" onclick={renomear} aria-label="Mudar o nome do caso" title="Mudar o nome"><Icone nome="lapis" tamanho={16} /></button>
      <button class="botao-icone" onclick={apagar} aria-label="Apagar este caso" title="Apagar este caso"><Icone nome="lixeira" tamanho={16} /></button>
      <button onclick={novoCaso} disabled={mestre.jogo.casos.length >= LIMITE_CASOS}>Novo caso</button>
      <label><input type="checkbox" checked={mestre.jogo.quadroLivre} onchange={(e) => mestre.jogo.mudarQuadroLivre(e.currentTarget.checked)} /> Jogadores mexem</label>
    {:else}
      <strong class="letra-tema">{caso?.nome ?? 'Quadro do caso'}</strong>
    {/if}
    <span class="zoom" class:sumido={!caso}>
      <button class="botao-icone" onclick={() => noCentro(0.8)} aria-label="Afastar" title="Afastar">−</button>
      <button class="botao-icone" onclick={() => noCentro(1.25)} aria-label="Aproximar" title="Aproximar"><Icone nome="mais" tamanho={14} /></button>
      <button class="botao-icone" onclick={enquadrar} aria-label="Ver o quadro inteiro" title="Ver tudo"><Icone nome="enquadrar" tamanho={16} /></button>
    </span>
  </header>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="area" class:ligando={ligando !== false} bind:this={area} onpointerdown={descer} onpointermove={andar} onpointerup={subir} onpointercancel={subir}>
    {#if caso}
      <div class="plano" style:width="{LARGURA_QUADRO}px" style:height="{ALTURA_QUADRO}px" style:transform="translate({vista.x}px, {vista.y}px) scale({vista.z})">
        <!-- Os fios passam por trás, para não cobrir o que está escrito. -->
        <svg width={LARGURA_QUADRO} height={ALTURA_QUADRO} aria-hidden="true">
          {#each fios as f (f.id)}<path d="M{f.a.x} {f.a.y}Q{f.meio.x} {f.meio.y * 2 - (f.a.y + f.b.y) / 2} {f.b.x} {f.b.y}" />{/each}
        </svg>
        {#each caso.cartoes as k (k.id)}
          {@const p = lugar(k)}
          <div
            class="cartao {k.tipo}"
            class:oculto={k.oculto}
            class:feito={k.feito}
            class:escolhido={k.id === aberto || k.id === ligando}
            class:solto={solto?.id === k.id}
            style:width="{LARGURA_CARTAO}px"
            style:left="{p.x}px"
            style:top="{p.y}px"
            style:--giro="{((k.id.charCodeAt(0) + k.id.charCodeAt(1)) % 5) - 2}deg"
            data-cartao={k.id}
            role="button"
            tabindex="0"
            aria-label="{TIPOS_CARTAO.find((t) => t.chave === k.tipo)!.nome}: {k.titulo || k.texto || 'vazio'}"
            onkeydown={(e) => teclar(e, k.id)}
          >
            {#if k.imagem}{#if figura(k.imagem)}<img src={figura(k.imagem)} alt="" draggable="false" />{:else}<span class="sem-imagem">…</span>{/if}{/if}
            {#if k.titulo}<strong>{k.titulo}</strong>{/if}
            {#if k.texto}<p>{k.texto}</p>{/if}
            {#if !k.titulo && !k.texto && !k.imagem}<p class="vazio">{TIPOS_CARTAO.find((t) => t.chave === k.tipo)!.nome}</p>{/if}
            {#if k.oculto}<small><Icone nome="olho-fechado" tamanho={13} /> Só você vê</small>{/if}
            {#if k.feito}<small><Icone nome="check" tamanho={13} /> Resolvido</small>{/if}
          </div>
        {/each}
        <!-- Os nomes dos fios e os alfinetes ficam por cima dos cartões. -->
        <svg width={LARGURA_QUADRO} height={ALTURA_QUADRO} aria-hidden="true">
          {#each fios as f (f.id)}{#if f.texto}<text x={f.meio.x} y={f.meio.y - 6}>{f.texto}</text>{/if}{/each}
          {#each caso.cartoes as k (k.id)}{@const p = pontaDe(k.id)!}<circle cx={p.x} cy={p.y} r="7" />{/each}
        </svg>
      </div>
      {#if !caso.cartoes.length}<p class="comeco">{podeMexer ? 'O quadro está vazio. Adicione a primeira pista aqui embaixo.' : 'O quadro ainda está vazio.'}</p>{/if}
    {:else}
      <div class="comeco">
        {#if mestre}
          <p>Um quadro para o grupo juntar pistas, pessoas e lugares e ligar tudo com fios.</p>
          <button class="botao-primario" onclick={novoCaso}>Começar um caso</button>
        {:else}
          <p>O mestre ainda não abriu um caso.</p>
        {/if}
      </div>
    {/if}
  </div>

  {#if caso && podeMexer}
    <footer>
      {#if ligando === false}
        {#each TIPOS_CARTAO as t (t.chave)}<button onclick={() => criar(t.chave)} aria-label="Adicionar {t.nome.toLowerCase()}"><Icone nome="mais" tamanho={14} /> {t.nome}</button>{/each}
        <button onclick={() => ((aberto = null), (ligando = ''))} disabled={caso.cartoes.length < 2}><Icone nome="link" tamanho={14} /> Ligar</button>
      {:else}
        <span role="status">{ligando ? 'Agora toque no segundo cartão.' : 'Toque no primeiro cartão.'}</span>
        <button onclick={() => (ligando = false)}>Cancelar</button>
      {/if}
    </footer>
  {/if}

  {#if caso && cartaoAberto}
    {#key cartaoAberto.id}
      <EditarCartao {mestre} {caso} cartao={cartaoAberto} nome={jogador?.nome ?? null} {podeMexer} {mudar} {ver} {ocupado} {tentar} ligar={() => ((ligando = cartaoAberto.id), (aberto = null))} fechar={() => (aberto = null)} />
    {/key}
  {/if}
</section>

<style>
  .quadro {
    /* Papel e fio têm sempre a mesma cor, em qualquer tema, como o mapa. */
    --papel: #ece3cf;
    --tinta: #2a211a;
    --fio: #d3303a;
    position: absolute;
    z-index: 3;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg);
  }
  header,
  footer {
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) max(var(--space-3), env(safe-area-inset-right)) var(--space-2) max(var(--space-3), env(safe-area-inset-left));
    background: var(--bg-elevado);
  }
  header {
    padding-top: max(var(--space-2), env(safe-area-inset-top));
    border-bottom: 1px solid var(--borda);
  }
  footer {
    justify-content: center;
    padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
    border-top: 1px solid var(--borda);
  }
  header select {
    flex: 0 1 220px;
    min-width: 90px;
  }
  header strong {
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: var(--texto-g);
  }
  header label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .zoom {
    display: flex;
    margin-left: auto;
  }
  .sumido {
    visibility: hidden;
  }
  :is(header, footer) :is(button, select) {
    min-height: 40px;
  }
  header .botao-icone {
    min-width: 40px;
  }
  footer button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .area {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    touch-action: none;
    cursor: grab;
    background:
      radial-gradient(circle at 50% 40%, rgb(255 255 255 / 5%), transparent 65%),
      #17120f;
  }
  .ligando {
    cursor: crosshair;
  }
  .plano {
    position: absolute;
    transform-origin: 0 0;
    border: 1px dashed rgb(255 255 255 / 10%);
  }
  svg {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }
  path {
    fill: none;
    stroke: var(--fio);
    stroke-width: 2.5;
    filter: drop-shadow(0 3px 2px rgb(0 0 0 / 50%));
  }
  circle {
    fill: var(--fio);
    stroke: rgb(0 0 0 / 35%);
    stroke-width: 1.5;
  }
  text {
    fill: #fff;
    stroke: #17120f;
    stroke-width: 5px;
    paint-order: stroke;
    font-size: 16px;
    font-weight: 600;
    text-anchor: middle;
  }
  .cartao {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: 18px var(--space-3) var(--space-3);
    background: var(--papel);
    color: var(--tinta);
    box-shadow: 0 4px 12px rgb(0 0 0 / 45%);
    rotate: var(--giro);
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    overflow-wrap: anywhere;
  }
  .pessoa {
    --papel: #f4f1ea;
  }
  .lugar {
    --papel: #d9e0cf;
  }
  .pergunta {
    --papel: #f0d27a;
  }
  .escolhido {
    outline: 3px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  .solto {
    z-index: 1;
    box-shadow: 0 12px 24px rgb(0 0 0 / 55%);
    cursor: grabbing;
  }
  .oculto {
    opacity: 0.6;
  }
  .feito :is(strong, p) {
    text-decoration: line-through;
    opacity: 0.7;
  }
  img {
    width: 100%;
    max-height: 180px;
    object-fit: cover;
    object-position: top;
    pointer-events: none;
  }
  .sem-imagem {
    display: grid;
    place-items: center;
    height: 90px;
    background: rgb(0 0 0 / 12%);
  }
  .cartao strong {
    font-size: 17px;
    line-height: 1.2;
  }
  .cartao p {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    white-space: pre-wrap;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 7;
    line-clamp: 7;
  }
  .vazio {
    opacity: 0.6;
  }
  small {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .comeco {
    position: absolute;
    top: 45%;
    left: 50%;
    display: grid;
    gap: var(--space-3);
    justify-items: center;
    width: min(320px, calc(100% - 2 * var(--space-4)));
    margin: 0;
    transform: translate(-50%, -50%);
    color: #e9e0d2;
    text-align: center;
    pointer-events: none;
  }
  .comeco button {
    min-height: 44px;
    pointer-events: auto;
  }
  @media (max-width: 700px) {
    footer {
      gap: var(--space-1);
    }
    footer button {
      flex: 1 1 28%;
      justify-content: center;
      padding-inline: var(--space-1);
    }
  }
</style>
