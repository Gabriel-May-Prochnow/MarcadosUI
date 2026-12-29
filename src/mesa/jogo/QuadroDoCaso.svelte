<script lang="ts" module>
  import type { MudancaQuadro as Mudanca } from '../../lib/mesa/casos'
  /** O que dá para desfazer, só o que saiu daqui; continua se o quadro fechar. */
  let feitas = $state.raw<{ faz: Mudanca[]; desfaz: Mudanca[] }[]>([])
  let refazer = $state.raw<{ faz: Mudanca[]; desfaz: Mudanca[] }[]>([])
  let doCaso = ''
  const LIMITE_DESFAZER = 60
</script>

<script lang="ts">
  // O quadro do caso, na tela toda, no jeito de um editor de imagens: adicionar pela barra, tocar para escolher,
  // arrastar, puxar pelos cantos, girar. Um dedo anda pelo quadro, dois aproximam. Todos veem o mesmo quadro; a
  // vista, a escolha e o Desfazer são de cada um. As contas ficam em `casos.ts` e `quadro.ts`.
  import { onMount, tick } from 'svelte'
  import { avisar } from '../../lib/estado.svelte'
  import { gerarCodigo } from '../../lib/campanhaMapeamento'
  import { confirmar, perguntar } from '../../lib/dialogos.svelte'
  import { ALTURA_QUADRO, criarCartao, ehForma, ehPapel, inversa, LARGURA_CARTAO, LARGURA_QUADRO, LETRAS_CARTAO, LETRAS_CASO, LIMITE_CASOS, lugarLivre, mudarCaso, nomeDoTipo, TIPOS_CARTAO, type Cartao, type Caso, type EstiloCartao, type MudancaQuadro, type TipoCartao } from '../../lib/mesa/casos'
  import { alinhar, caixaDe, esticar, girar, giroDe, noQuadro, pontoDe, type Alca, type Guia } from '../../lib/mesa/quadro'
  import type { SalaJogador, SalaMestre } from '../../lib/mesa/sala.svelte'
  import Icone from '../../componentes/Icone.svelte'
  import ListaBiblioteca from '../ListaBiblioteca.svelte'
  import TopoCartao from '../TopoCartao.svelte'
  import BarraElemento from './BarraElemento.svelte'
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
  const quem = $derived(jogador?.nome ?? null)
  const figura = (k: Cartao) => (mestre ? mestre.imagens[k.imagem!] || mestre.miniaturas[k.imagem!] : jogador!.imagens[k.imagem!])
  const indo = $derived(new Set(jogador?.noCaminho.map((x) => x.mudanca.id)))

  $effect(() => {
    const ks = caso?.cartoes.filter((k) => k.imagem) ?? []
    if (!mestre) return void jogador?.abrirQuadro()
    mestre.pedirMiniaturas(ks.map((k) => k.imagem!))
    // Documento é para ler: a miniatura não basta.
    mestre.carregarImagens(ks.filter((k) => k.tipo === 'documento').map((k) => k.imagem!)).catch((e) => console.error('Falha ao ler os documentos', e))
  })

  // ---------- Mudar e desfazer ----------

  const enviar = (m: MudancaQuadro) => (mestre ? mestre.jogo.mudarQuadro(m) : podeMexer && jogador!.mudarQuadro(m))
  /** Tudo o que vem junto se desfaz junto. */
  function mudar(...ms: MudancaQuadro[]) {
    if (!podeMexer || !caso) return
    let c = caso
    const passo = { faz: [] as MudancaQuadro[], desfaz: [] as MudancaQuadro[] }
    for (const m of ms) {
      const novo = mudarCaso(c, m, quem)
      if (!novo) continue
      passo.faz.push(m)
      passo.desfaz.unshift(...inversa(c, m))
      c = novo
      enviar(m)
    }
    if (!passo.faz.length) return
    feitas = [...feitas, passo].slice(-LIMITE_DESFAZER)
    refazer = []
  }
  function voltarPasso() {
    const p = feitas.at(-1)
    if (!p || !podeMexer) return
    feitas = feitas.slice(0, -1)
    refazer = [...refazer, p]
    editando = null
    p.desfaz.forEach(enviar)
  }
  function repetirPasso() {
    const p = refazer.at(-1)
    if (!p || !podeMexer) return
    refazer = refazer.slice(0, -1)
    feitas = [...feitas, p]
    p.faz.forEach(enviar)
  }

  // ---------- Vista ----------

  let area = $state<HTMLElement>()
  let vista = $state({ x: 0, y: 0, z: 1 })
  /** Elemento com as alças e a barra. */
  let escolhido = $state<string | null>(null)
  /** Elemento com os detalhes abertos. */
  let aberto = $state<string | null>(null)
  /** Escrevendo direto no quadro. */
  let editando = $state<string | null>(null)
  let biblioteca = $state(false)
  /** Ligando: false = não; '' = falta o primeiro cartão; id = falta o segundo. */
  let ligando = $state<string | false>(false)
  /** O que está na mão, fora do lugar até soltar. */
  let naMao = $state.raw<{ id: string; estilo: EstiloCartao } | null>(null)
  let guias = $state.raw<Guia[]>([])
  /** Altura de cada elemento na página, sem o zoom nem o giro. */
  let altos = $state<Record<string, number>>({})
  const cartoes = $derived((caso?.cartoes ?? []).map((k) => (naMao?.id === k.id ? { ...k, ...naMao.estilo } : k)))
  const daVez = $derived(podeMexer ? cartoes.find((k) => k.id === escolhido) : undefined)
  const cartaoAberto = $derived(caso?.cartoes.find((k) => k.id === aberto))
  const altoDe = (k: Cartao) => k.altura ?? altos[k.id] ?? 160
  const caixa = (k: Cartao) => caixaDe(k, k.largura, altoDe(k), giroDe(k))

  const [Z_MIN, Z_MAX] = [0.15, 3]
  const pontaDe = (k: Cartao) => pontoDe(k, giroDe(k), { x: k.largura / 2, y: 6 })
  const fios = $derived(
    (caso?.fios ?? []).flatMap((f) => {
      const [de, ate] = [cartoes.find((k) => k.id === f.de), cartoes.find((k) => k.id === f.ate)]
      if (!de || !ate) return []
      const [a, b] = [pontaDe(de), pontaDe(ate)]
      // O fio pende um pouco, conforme o comprimento.
      return [{ ...f, a, b, meio: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.min(50, Math.hypot(a.x - b.x, a.y - b.y) / 14) } }]
    }),
  )
  const ligados = $derived(new Set(caso?.fios.flatMap((f) => [f.de, f.ate])))

  /** Mostra tudo, ou o começo do quadro vazio. */
  export function enquadrar() {
    if (!area) return
    const { width: l, height: a } = area.getBoundingClientRect()
    const cs = cartoes.map(caixa)
    const [x1, y1] = cs.length ? [Math.min(...cs.map((c) => c.x1)) - 40, Math.min(...cs.map((c) => c.y1)) - 40] : [0, 0]
    const [x2, y2] = cs.length ? [Math.max(...cs.map((c) => c.x2)) + 40, Math.max(...cs.map((c) => c.y2)) + 40] : [900, 600]
    const z = Math.max(Z_MIN, Math.min(1, l / (x2 - x1), a / (y2 - y1)))
    vista = { z, x: l / 2 - ((x1 + x2) / 2) * z, y: a / 2 - ((y1 + y2) / 2) * z }
  }
  onMount(enquadrar)
  let antes = $state('')
  $effect(() => {
    const id = caso?.id ?? ''
    if (id === antes) return
    antes = id
    escolhido = aberto = editando = null
    ligando = false
    if (doCaso !== id) feitas = refazer = []
    doCaso = id
    tick().then(enquadrar)
  })

  /** Fecha o que está à frente; falso = não havia nada além do quadro. */
  export function voltar(): boolean {
    if (editando) return ((document.activeElement as HTMLElement | null)?.blur(), (editando = null), true)
    if (aberto) return ((aberto = null), true)
    if (biblioteca) return ((biblioteca = false), true)
    if (ligando !== false) return ((ligando = false), true)
    if (escolhido) return ((escolhido = null), true)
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
  const noPlano = (e: { clientX: number; clientY: number }) => {
    const r = area!.getBoundingClientRect()
    return { x: (e.clientX - r.left - vista.x) / vista.z, y: (e.clientY - r.top - vista.y) / vista.z }
  }

  // ---------- Dedos ----------

  type Mao = { x0: number; y0: number; andou: boolean; k?: Cartao; alca?: Alca | 'giro'; /** Do dedo até o ponto que ele puxa. */ desvio: { x: number; y: number } }
  const dedos = new Map<number, { x: number; y: number }>()
  let mao: Mao | null = null
  const FOLGA = 6

  function descer(e: PointerEvent) {
    const alvo = e.target as Element
    // O botão de começar e o texto em edição ficam dentro da área.
    if (e.button > 1 || !caso || alvo.closest('textarea')) return
    ;(document.activeElement as HTMLElement | null)?.blur()
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
    area!.setPointerCapture(e.pointerId)
    if (dedos.size > 1) return void ((mao = null), (naMao = null), (guias = []))
    const p = noPlano(e)
    const alca = alvo.closest<HTMLElement>('[data-alca]')?.dataset.alca
    const k = alca ? daVez : cartoes.find((k) => k.id === alvo.closest<HTMLElement>('[data-cartao]')?.dataset.cartao)
    mao = { x0: e.clientX, y0: e.clientY, k, andou: false, desvio: { x: k ? k.x - p.x : 0, y: k ? k.y - p.y : 0 } }
    if (!alca || !k) return
    if (alca === 'giro') return void (mao.alca = 'giro')
    const [x, y] = alca.split(' ').map(Number) as [Alca['x'], Alca['y']]
    mao.alca = { x, y }
    const ponta = pontoDe(k, giroDe(k), { x: ((x + 1) / 2) * k.largura, y: ((y + 1) / 2) * altoDe(k) })
    mao.desvio = { x: ponta.x - p.x, y: ponta.y - p.y }
  }

  function arrastar(m: Mao, k: Cartao, e: PointerEvent): EstiloCartao {
    const p = noPlano(e)
    const ate = { x: p.x + m.desvio.x, y: p.y + m.desvio.y }
    if (m.alca === 'giro') {
      const meio = pontoDe(k, giroDe(k), { x: k.largura / 2, y: altoDe(k) / 2 })
      return girar(k, altoDe(k), giroDe(k), (Math.atan2(p.y - meio.y, p.x - meio.x) * 180) / Math.PI - 90)
    }
    if (m.alca) return esticar(k, altoDe(k), giroDe(k), m.alca, ate)
    const outras = caso!.cartoes.filter((o) => o.id !== k.id).map(caixa)
    const a = alinhar(caixaDe(ate, k.largura, altoDe(k), giroDe(k)), outras, FOLGA / vista.z)
    guias = a.guias
    const { x, y } = noQuadro({ x: ate.x + a.dx, y: ate.y + a.dy })
    // Sempre sobra um pedaço dentro do quadro para pegar de volta.
    return { x: Math.min(x, LARGURA_QUADRO - 40), y: Math.min(y, ALTURA_QUADRO - 40) }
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
      if (mao.k && podeMexer && !mao.k.preso && ligando === false) {
        if (escolhido !== mao.k.id) aberto = null
        escolhido = mao.k.id
        naMao = { id: mao.k.id, estilo: arrastar(mao, mao.k, e) }
      } else vista = { ...vista, x: vista.x + e.clientX - de.x, y: vista.y + e.clientY - de.y }
    }
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }

  function subir(e: PointerEvent) {
    dedos.delete(e.pointerId)
    const m = mao
    mao = null
    guias = []
    if (naMao) {
      const { id, estilo } = naMao
      naMao = null
      if (e.type === 'pointerup') mudar({ como: 'estilo', id, estilo })
    } else if (m && !m.andou && !m.alca && e.type === 'pointerup') tocar(m.k?.id ?? null)
  }

  function tocar(id: string | null) {
    if (ligando === false) {
      biblioteca = false
      if (!podeMexer || !id) return void ((aberto = id), (escolhido = null))
      // O segundo toque no mesmo elemento escreve nele.
      if (escolhido === id) return escreverEm(id)
      escolhido = id
      if (aberto) aberto = id
    } else if (!id) ligando = false
    else if (!ligando) ligando = id
    else if (id === ligando) ligando = ''
    else {
      mudar({ como: 'ligar', id: gerarCodigo(12), de: ligando, ate: id })
      ligando = false
    }
  }

  // ---------- Escrever no quadro ----------

  function escreverEm(id: string) {
    const k = caso?.cartoes.find((k) => k.id === id)
    if (!k || aberto) return
    if (k.tipo === 'texto' || k.tipo === 'nota' || ehForma(k.tipo)) editando = id
    else aberto = id
  }
  function guardarTexto(k: Cartao, escrito: string) {
    if (editando === k.id) editando = null
    const texto = escrito.trim()
    // Um texto solto vazio não teria como ser achado.
    if (!texto && k.tipo === 'texto') mudar({ como: 'apagar', id: k.id })
    else if (texto !== k.texto) mudar({ como: 'escrever', id: k.id, tipo: k.tipo, titulo: k.titulo, texto })
  }
  /** Já com o cursor no fim, e do tamanho do que está escrito. */
  function campoVivo(el: HTMLTextAreaElement) {
    const caber = () => ((el.style.height = '0'), (el.style.height = `${el.scrollHeight}px`))
    caber()
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
    el.addEventListener('input', caber)
  }

  // ---------- Adicionar ----------

  /** O lugar livre mais perto do meio da tela. */
  function lugarNovo(largura = LARGURA_CARTAO, altura = 180, c = caso!) {
    const p = noQuadro({ x: (area!.clientWidth / 2 - vista.x) / vista.z - largura / 2, y: (area!.clientHeight / 2 - vista.y) / vista.z - altura / 2 })
    return lugarLivre(c, { x: Math.round(p.x), y: Math.round(p.y) }, { largura, altura }, altoDe)
  }
  /** Anda o quanto falta para o elemento novo aparecer. */
  async function mostrar(id: string) {
    await tick()
    const k = cartoes.find((k) => k.id === id)
    if (!k || !area) return
    const c = caixa(k)
    const falta = (a: number, b: number, tela: number) => (b - a > tela - 32 ? 16 - a : Math.max(16 - a, 0) || Math.min(tela - 16 - b, 0))
    vista = { ...vista, x: vista.x + falta(c.x1 * vista.z + vista.x, c.x2 * vista.z + vista.x, area.clientWidth), y: vista.y + falta(c.y1 * vista.z + vista.y, c.y2 * vista.z + vista.y, area.clientHeight - 60) }
  }

  function criar(tipo: TipoCartao) {
    if (!area || !caso) return
    const id = gerarCodigo(12)
    const novo = criarCartao(id, tipo, { x: 0, y: 0 })
    mudar({ ...novo, ...lugarNovo(novo.largura, novo.altura ?? (tipo === 'texto' ? 60 : undefined)) })
    ligando = biblioteca = false
    aberto = editando = null
    escolhido = id
    if (tipo === 'texto' || tipo === 'nota') editando = id
    else if (ehPapel(tipo)) aberto = id
    void mostrar(id)
  }

  /** `proporcao` = altura para cada ponto de largura; `em` = onde soltaram. */
  function porImagens(imagens: { hash: string; proporcao: number }[], em?: { x: number; y: number }) {
    let c = caso!
    const novos: MudancaQuadro[] = []
    for (const { hash, proporcao } of imagens) {
      const k = criarCartao(gerarCodigo(12), 'documento', { imagem: hash, x: 0, y: 0 })
      const altura = k.largura * proporcao
      Object.assign(k, em ? lugarLivre(c, em, { largura: k.largura, altura }, altoDe) : lugarNovo(k.largura, altura, c))
      novos.push(k)
      // Reserva o lugar com a altura certa, antes de a imagem aparecer.
      altos[k.id] = altura
      c = mudarCaso(c, k, quem) ?? c
      escolhido = k.id
    }
    mudar(...novos)
    aberto = editando = null
    if (imagens.length > 1) tick().then(enquadrar)
    else if (escolhido) void mostrar(escolhido)
  }
  const daBiblioteca = (hash: string) => {
    const b = mestre!.biblioteca.find((b) => b.hash === hash)
    porImagens([{ hash, proporcao: b?.largura && b.altura ? b.altura / b.largura : 1 }])
  }

  /** Imagens e PDFs, do aparelho de quem está mexendo. */
  async function adicionarArquivos(arquivos: Iterable<File>, em?: { x: number; y: number }) {
    const lista = [...arquivos]
    if (!lista.length || !caso || !podeMexer || ocupado) return
    const id = caso.id
    await tentar('Não foi possível adicionar o documento', async () => {
      const imagens: { blob: Blob; nome: string }[] = []
      for (const a of lista) {
        const nome = a.name.replace(/\.[^.]+$/, '')
        if (a.type === 'application/pdf' || /\.pdf$/i.test(a.name)) {
          const { paginasDoPdf } = await import('../../lib/mesa/pdf')
          const { paginas, total } = await paginasDoPdf(a)
          imagens.push(...paginas.map((blob, i) => ({ blob, nome: total > 1 ? `${nome}, página ${i + 1}` : nome })))
          if (paginas.length < total) avisar({ tipo: 'info', titulo: `O PDF tem ${total} páginas`, texto: `Entraram só as ${paginas.length} primeiras.` })
        } else if (a.type.startsWith('image/')) imagens.push({ blob: a, nome })
        else throw new Error('Use imagens (PNG, JPG ou WebP) ou PDF.')
      }
      const prontas: { hash: string; proporcao: number }[] = []
      for (const { blob, nome } of imagens) {
        const { hash, largura, altura } = mestre ? await mestre.guardarNaBiblioteca(blob, nome, 'imagem', { sugerida: 'Quadro do caso' }) : await jogador!.mandarDocumento(blob)
        prontas.push({ hash, proporcao: altura && largura ? altura / largura : 1 })
      }
      if (caso?.id === id) porImagens(prontas, em && noQuadro(em))
    })
  }
  function escolherArquivos(e: Event & { currentTarget: HTMLInputElement }) {
    const arquivos = [...(e.currentTarget.files ?? [])]
    e.currentTarget.value = ''
    void adicionarArquivos(arquivos)
  }

  function duplicar(k: Cartao) {
    const { autor: _, ...igual } = k
    const id = gerarCodigo(12)
    // Mesmo torto do original, para a cópia ser igual.
    mudar({ como: 'criar', ...igual, id, giro: k.giro ?? Math.round(giroDe(k) * 10) / 10, preso: false, ...noQuadro({ x: Math.min(k.x + 24, LARGURA_QUADRO - 40), y: Math.min(k.y + 24, ALTURA_QUADRO - 40) }) })
    aberto = editando = null
    escolhido = id
  }
  function apagarElemento(k: Cartao) {
    mudar({ como: 'apagar', id: k.id })
    escolhido = aberto = null
  }

  // ---------- Teclado, colar e soltar ----------

  /** O último elemento copiado e o texto que foi junto, para saber se colar é ele. */
  let copiado: { k: Cartao; texto: string } | null = null
  const digitando = (e: Event) => !!(e.target as Element).closest?.('input, textarea, select') || !!document.querySelector('dialog[open]')

  function tecla(e: KeyboardEvent) {
    if (!podeMexer || digitando(e)) return
    const letra = e.key.toLowerCase()
    const usar = (acao: () => void) => (e.preventDefault(), acao())
    if (e.ctrlKey || e.metaKey) {
      if (letra === 'z') usar(e.shiftKey ? repetirPasso : voltarPasso)
      else if (letra === 'y') usar(repetirPasso)
      else if (letra === 'd' && daVez) usar(() => duplicar(daVez))
      return
    }
    if (!daVez) return
    const passo = e.shiftKey ? 10 : 1
    const [dx, dy] = { arrowleft: [-passo, 0], arrowright: [passo, 0], arrowup: [0, -passo], arrowdown: [0, passo] }[letra] ?? [0, 0]
    if (letra === 'delete' || letra === 'backspace') usar(() => apagarElemento(daVez))
    else if (dx || dy) usar(() => mudar({ como: 'mover', id: daVez.id, ...noQuadro({ x: daVez.x + dx, y: daVez.y + dy }) }))
  }
  function copiar(e: ClipboardEvent) {
    if (!daVez || digitando(e)) return
    e.preventDefault()
    const texto = [daVez.titulo, daVez.texto].filter(Boolean).join('\n') || nomeDoTipo(daVez.tipo)
    copiado = { k: daVez, texto }
    e.clipboardData?.setData('text/plain', texto)
  }
  function colar(e: ClipboardEvent) {
    if (!podeMexer || !caso || digitando(e)) return
    const arquivos = [...(e.clipboardData?.files ?? [])]
    const texto = e.clipboardData?.getData('text/plain').trim() ?? ''
    e.preventDefault()
    if (arquivos.length) return void adicionarArquivos(arquivos)
    if (copiado && texto === copiado.texto.trim()) {
      duplicar(copiado.k)
      const novo = caso.cartoes.find((k) => k.id === escolhido)
      if (novo) copiado = { ...copiado, k: novo }
    } else if (texto) {
      const id = gerarCodigo(12)
      mudar(criarCartao(id, 'texto', { ...lugarNovo(), texto: texto.slice(0, LETRAS_CARTAO), letra: texto.length > 80 ? 18 : 32 }))
      escolhido = id
    }
  }
  function largar(e: DragEvent) {
    e.preventDefault()
    void adicionarArquivos(e.dataTransfer?.files ?? [], noPlano(e))
  }

  function teclar(e: KeyboardEvent, id: string) {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      tocar(id)
    }
  }

  // ---------- Casos ----------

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

  const ICONES = { nota: 'bilhete', pessoa: 'agente', lugar: 'pino', pergunta: 'lupa' } as const
  const alcas = $derived.by((): Alca[] => {
    if (!daVez || daVez.preso) return []
    const cantos: Alca[] = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: -1, y: 1 }, { x: 1, y: 1 }]
    // Pequeno na tela, sobra só um canto: senão não daria para pegar o elemento.
    if (Math.min(daVez.largura, altoDe(daVez)) * vista.z < 56) return [cantos[3]]
    const lados: Alca[] = daVez.tipo === 'documento' ? [] : [{ x: -1, y: 0 }, { x: 1, y: 0 }, ...(ehForma(daVez.tipo) ? ([{ x: 0, y: -1 }, { x: 0, y: 1 }] as Alca[]) : [])]
    return [...lados, ...cantos]
  })
</script>

<svelte:window onkeydown={tecla} oncopy={copiar} onpaste={colar} />

<section class="quadro" class:com-escolhido={!!daVez} aria-label="Quadro do caso">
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
      {#if podeMexer}
        <button class="botao-icone" onclick={voltarPasso} disabled={!feitas.length} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icone nome="desfazer" tamanho={16} /></button>
        <button class="botao-icone" onclick={repetirPasso} disabled={!refazer.length} aria-label="Refazer" title="Refazer (Ctrl+Y)"><Icone nome="refazer" tamanho={16} /></button>
      {/if}
      <button class="botao-icone so-largo" onclick={() => noCentro(0.8)} aria-label="Afastar" title="Afastar">−</button>
      <button class="botao-icone so-largo" onclick={() => noCentro(1.25)} aria-label="Aproximar" title="Aproximar"><Icone nome="mais" tamanho={14} /></button>
      <button class="botao-icone" onclick={enquadrar} aria-label="Ver o quadro inteiro" title="Ver tudo"><Icone nome="enquadrar" tamanho={16} /></button>
    </span>
  </header>

  <div class="corpo">
    {#if caso && podeMexer}
      <div class="adicionar" role="group" aria-label="Adicionar ao quadro">
        <label class="item" class:parado={ocupado} title="Imagens ou PDF do seu aparelho">
          <Icone nome="subir" tamanho={20} />Documento
          <input class="sr-only" type="file" accept="image/*,application/pdf" multiple onchange={escolherArquivos} disabled={ocupado} aria-label="Adicionar documento" />
        </label>
        {#if mestre}<button class="item" onclick={() => ((biblioteca = !biblioteca), (aberto = null))} aria-expanded={biblioteca} aria-label="Adicionar da biblioteca"><Icone nome="imagem" tamanho={20} />Biblioteca</button>{/if}
        <button class="item" onclick={() => criar('texto')} aria-label="Adicionar texto"><Icone nome="texto" tamanho={20} />Texto</button>
        {#each TIPOS_CARTAO as t (t.chave)}<button class="item" onclick={() => criar(t.chave)} aria-label="Adicionar {t.nome.toLowerCase()}"><Icone nome={ICONES[t.chave as keyof typeof ICONES]} tamanho={20} />{t.nome}</button>{/each}
        <button class="item" onclick={() => criar('retangulo')} aria-label="Adicionar retângulo"><Icone nome="parar" tamanho={20} />Retângulo</button>
        <button class="item" onclick={() => criar('circulo')} aria-label="Adicionar círculo"><Icone nome="circulo" tamanho={20} />Círculo</button>
        <button class="item" onclick={() => ((aberto = escolhido = null), (ligando = ''))} disabled={caso.cartoes.length < 2} aria-label="Ligar com um fio"><Icone nome="link" tamanho={20} />Fio</button>
      </div>
    {/if}

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="area" class:ligando={ligando !== false} bind:this={area} onpointerdown={descer} onpointermove={andar} onpointerup={subir} onpointercancel={subir} ondragover={(e) => e.preventDefault()} ondrop={largar}>
      {#if caso}
        <div class="plano" style:width="{LARGURA_QUADRO}px" style:height="{ALTURA_QUADRO}px" style:transform="translate({vista.x}px, {vista.y}px) scale({vista.z})">
          <!-- Os fios passam por trás, para não cobrir o que está escrito. -->
          <svg width={LARGURA_QUADRO} height={ALTURA_QUADRO} aria-hidden="true">
            {#each fios as f (f.id)}<path d="M{f.a.x} {f.a.y}Q{f.meio.x} {f.meio.y * 2 - (f.a.y + f.b.y) / 2} {f.b.x} {f.b.y}" />{/each}
          </svg>
          {#each cartoes as k (k.id)}
            <div
              class="cartao {k.tipo} {k.cor && `cor-${k.cor}`}"
              class:papel={ehPapel(k.tipo)}
              class:forma={ehForma(k.tipo)}
              class:oculto={k.oculto}
              class:feito={k.feito}
              class:escolhido={k.id === aberto || k.id === ligando}
              class:com-moldura={k.id === daVez?.id && editando !== k.id}
              class:solto={naMao?.id === k.id}
              style:width="{k.largura}px"
              style:height={k.altura ? `${k.altura}px` : null}
              style:left="{k.x}px"
              style:top="{k.y}px"
              style:font-size="{k.letra}px"
              style:rotate="{giroDe(k)}deg"
              bind:offsetHeight={altos[k.id]}
              data-cartao={k.id}
              role="button"
              tabindex="0"
              aria-label="{nomeDoTipo(k.tipo)}: {k.titulo || k.texto || 'vazio'}"
              onkeydown={(e) => teclar(e, k.id)}
            >
              {#if k.imagem}{#if figura(k)}<img src={figura(k)} alt="" draggable="false" />{:else}<span class="sem-imagem">…</span>{/if}{/if}
              {#if k.titulo}<strong>{k.titulo}</strong>{/if}
              {#if editando === k.id && podeMexer}
                <textarea value={k.texto} maxlength={LETRAS_CARTAO} rows="1" placeholder="Escreva aqui" aria-label="Escrever no quadro" {@attach campoVivo} onblur={(e) => guardarTexto(k, e.currentTarget.value)}></textarea>
              {:else if k.texto}<p>{k.texto}</p>
              {:else if !k.titulo && !k.imagem && !ehForma(k.tipo)}<p class="vazio">{nomeDoTipo(k.tipo)}</p>{/if}
              {#if indo.has(k.id)}<small role="status">Enviando…</small>{/if}
              {#if k.oculto}<small><Icone nome="olho-fechado" tamanho={13} /> Só você vê</small>{/if}
              {#if k.feito}<small><Icone nome="check" tamanho={13} /> Resolvido</small>{/if}
            </div>
          {/each}
          <!-- Os nomes dos fios e os alfinetes ficam por cima dos cartões. -->
          <svg width={LARGURA_QUADRO} height={ALTURA_QUADRO} aria-hidden="true">
            {#each fios as f (f.id)}{#if f.texto}<text x={f.meio.x} y={f.meio.y - 6}>{f.texto}</text>{/if}{/each}
            {#each cartoes as k (k.id)}{#if ehPapel(k.tipo) || ligados.has(k.id)}{@const p = pontaDe(k)}<circle cx={p.x} cy={p.y} r="7" />{/if}{/each}
            {#each guias as g (g.eixo)}<line class="guia" stroke-width={1.5 / vista.z} x1={g.eixo === 'x' ? g.em : 0} x2={g.eixo === 'x' ? g.em : LARGURA_QUADRO} y1={g.eixo === 'y' ? g.em : 0} y2={g.eixo === 'y' ? g.em : ALTURA_QUADRO} />{/each}
          </svg>
        </div>
        {#if daVez && editando !== daVez.id}
          <!-- Fora do plano, para as alças terem sempre o mesmo tamanho. -->
          <div class="moldura" style:left="{vista.x + daVez.x * vista.z}px" style:top="{vista.y + daVez.y * vista.z}px" style:width="{daVez.largura * vista.z}px" style:height="{altoDe(daVez) * vista.z}px" style:rotate="{giroDe(daVez)}deg">
            {#each alcas as a (`${a.x} ${a.y}`)}<span class="alca" class:lado={!a.x || !a.y} class:deitada={!a.x} data-alca="{a.x} {a.y}" style:left="{(a.x + 1) * 50}%" style:top="{(a.y + 1) * 50}%"></span>{/each}
            {#if !daVez.preso}<span class="alca giro" data-alca="giro" title="Girar"><Icone nome="refazer" tamanho={13} /></span>{/if}
          </div>
        {/if}
        {#if !caso.cartoes.length}<p class="comeco">{podeMexer ? 'O quadro está vazio. Adicione a primeira pista, um documento ou um texto.' : 'O quadro ainda está vazio.'}</p>{/if}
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

    {#if ligando !== false}
      <div class="dica">
        <span role="status">{ligando ? 'Agora toque no segundo.' : 'Toque no primeiro.'}</span>
        <button onclick={() => (ligando = false)}>Cancelar</button>
      </div>
    {:else if ocupado}
      <div class="dica"><span role="status">Preparando…</span></div>
    {:else if daVez}
      {#key daVez.id}
        <BarraElemento
          k={daVez}
          ultimo={cartoes.length - 1}
          {mudar}
          duplicar={() => duplicar(daVez)}
          apagar={() => apagarElemento(daVez)}
          ligar={() => ((ligando = daVez.id), (aberto = null))}
          detalhes={() => (aberto = aberto ? null : daVez.id)}
        />
      {/key}
    {/if}
  </div>

  {#if mestre && caso && biblioteca}
    <section class="painel biblioteca" aria-label="Documentos da biblioteca">
      <TopoCartao titulo="Da biblioteca" fechar={() => (biblioteca = false)} />
      <ListaBiblioteca sala={mestre} tipo="imagem" {ocupado} {tentar} usar={(g) => !g.video && daBiblioteca(g.id)} />
      <details>
        <summary>Dos tokens</summary>
        <ListaBiblioteca sala={mestre} tipo="token" {ocupado} {tentar} usar={(g) => g.imagem && daBiblioteca(g.imagem)} />
      </details>
    </section>
  {/if}
  {#if caso && cartaoAberto}
    {#key cartaoAberto.id}
      <EditarCartao {mestre} {jogador} {caso} cartao={cartaoAberto} {podeMexer} {mudar} {ver} {ocupado} {tentar} fechar={() => (aberto = null)} />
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
  header {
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
  header :is(button, select) {
    min-height: 40px;
  }
  header .botao-icone {
    min-width: 40px;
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
    gap: 0.25em;
    box-sizing: border-box;
    color: var(--tinta);
    line-height: 1.35;
    transform-origin: 0 0;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    overflow-wrap: anywhere;
  }
  /* As medidas de dentro seguem a letra, para o canto aumentar tudo junto. */
  .papel {
    padding: 1.1em 0.75em 0.75em;
    background: var(--papel);
    box-shadow: 0 4px 12px rgb(0 0 0 / 45%);
  }
  .texto {
    --tinta: #f4efe6;
  }
  .forma {
    align-items: center;
    justify-content: center;
    padding: 0.5em;
    overflow: hidden;
    background: var(--papel);
    text-align: center;
  }
  .circulo {
    border-radius: 50%;
  }
  .documento {
    --tinta: #f4efe6;
    text-align: center;
  }
  /* No texto solto, a cor é da letra; no resto, do fundo. */
  .cor-branco {
    --papel: #f7f5f0;
    --cor: #ffffff;
  }
  .cor-amarelo {
    --papel: #f5d565;
    --cor: #f5d565;
  }
  .cor-verde {
    --papel: #a9cf9a;
    --cor: #8fd07a;
  }
  .cor-azul {
    --papel: #9cc3e6;
    --cor: #7fb8ee;
  }
  .cor-rosa {
    --papel: #f0b3c4;
    --cor: #f597b1;
  }
  .cor-vermelho {
    --papel: #a8242e;
    --cor: #ff6b6b;
  }
  .cor-preto {
    --papel: #26221f;
    --cor: #8b847b;
  }
  :is(.cor-vermelho, .cor-preto):not(.texto) {
    --tinta: #ffffff;
  }
  .texto[class*='cor-'] {
    --tinta: var(--cor);
  }
  .pessoa:not([class*='cor-']) {
    --papel: #f4f1ea;
  }
  .lugar:not([class*='cor-']) {
    --papel: #d9e0cf;
  }
  .pergunta:not([class*='cor-']) {
    --papel: #f0d27a;
  }
  .escolhido {
    outline: 3px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  .com-moldura {
    outline: none;
  }
  .solto {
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
    display: block;
    width: 100%;
    pointer-events: none;
  }
  .papel img {
    max-height: 11em;
    object-fit: cover;
    object-position: top;
  }
  .documento img {
    box-shadow: 0 4px 12px rgb(0 0 0 / 45%);
  }
  .sem-imagem {
    display: grid;
    place-items: center;
    height: 90px;
    background: rgb(0 0 0 / 12%);
  }
  .cartao strong {
    font-size: 1.06em;
    line-height: 1.2;
  }
  .cartao p {
    margin: 0;
    white-space: pre-wrap;
  }
  .papel p {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 12;
    line-clamp: 12;
  }
  textarea {
    display: block;
    box-sizing: border-box;
    width: 100%;
    min-height: 1.35em;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: 0;
    outline: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: inherit;
    resize: none;
    user-select: text;
    -webkit-user-select: text;
  }
  textarea::placeholder {
    color: inherit;
    opacity: 0.55;
  }
  .vazio {
    opacity: 0.6;
  }
  .cartao small {
    font-size: 0.8em;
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
  .corpo {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .adicionar {
    z-index: 1;
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 88px;
    padding: var(--space-1);
    overflow-y: auto;
    border-right: 1px solid var(--borda);
    background: var(--bg-elevado);
  }
  .item {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 52px;
    padding: var(--space-1);
    border: 1px solid transparent;
    border-radius: var(--raio);
    background: none;
    color: inherit;
    font-size: var(--texto-p, 13px);
    cursor: pointer;
  }
  .item:hover,
  .item:focus-within {
    border-color: var(--borda);
  }
  .parado {
    opacity: 0.5;
  }
  .guia {
    stroke: #ff4fd8;
  }
  .moldura {
    position: absolute;
    border: 2px solid var(--destaque-forte);
    transform-origin: 0 0;
    pointer-events: none;
  }
  .alca {
    position: absolute;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin: -15px;
    pointer-events: auto;
    touch-action: none;
    cursor: nwse-resize;
  }
  .alca::before {
    content: '';
    width: 12px;
    height: 12px;
    border: 2px solid var(--destaque-forte);
    border-radius: 50%;
    background: #fff;
  }
  .lado {
    cursor: ew-resize;
  }
  .lado::before {
    width: 6px;
    height: 20px;
    border-radius: 4px;
  }
  .deitada {
    cursor: ns-resize;
  }
  .deitada::before {
    width: 20px;
    height: 6px;
  }
  .giro {
    top: calc(100% + 34px);
    left: 50%;
    color: #17120f;
    cursor: grab;
  }
  .giro::before {
    position: absolute;
    z-index: -1;
    width: 22px;
    height: 22px;
  }
  .dica {
    position: absolute;
    z-index: 1;
    top: var(--space-3);
    left: 50%;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    max-width: calc(100% - 2 * var(--space-3));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    transform: translateX(-50%);
  }
  .biblioteca {
    position: absolute;
    z-index: 2;
    top: 70px;
    left: 100px;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 320px;
    max-height: calc(100% - 90px);
    padding: var(--space-3);
    overflow-y: auto;
    box-shadow: var(--sombra);
  }
  @media (max-width: 700px) {
    .corpo {
      flex-direction: column-reverse;
    }
    .adicionar {
      flex-direction: row;
      width: auto;
      padding-bottom: max(var(--space-1), env(safe-area-inset-bottom));
      overflow: auto hidden;
      border-top: 1px solid var(--borda);
      border-right: 0;
    }
    /* Dois dedos aproximam: os botões dariam mais uma linha. */
    .so-largo {
      display: none;
    }
    .item {
      min-width: 74px;
    }
    /* Com algo escolhido, a barra dele toma o lugar desta. */
    .com-escolhido .adicionar {
      visibility: hidden;
    }
    .biblioteca {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: auto;
      max-height: 60%;
    }
  }
</style>
