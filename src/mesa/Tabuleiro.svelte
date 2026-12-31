<script lang="ts">
  // O mapa com a grade e os tokens. Arrastar o fundo move a vista; roda do mouse ou dois dedos dão
  // zoom; arrastar um token move o token. Com uma ferramenta ligada, arrastar usa a ferramenta (dois
  // dedos e o botão do meio continuam movendo a vista). As alças mudam o tamanho do token e do mapa.
  // Segurar o clique parado marca o lugar para todos; com "Apontar", o clique marca e arrastar deixa um rastro.
  import { ARRASTO } from '../lib/mesa/biblioteca'
  import { comCurva, pontosDaMedida, type Medida } from '../lib/mesa/protocolo'
  import { rodadasRestantes } from '../lib/mesa/iniciativa'
  import { onMount, tick, untrack } from 'svelte'
  import Icone from '../componentes/Icone.svelte'
  import { dimensoes, iniciais, LIMITE_PONTOS, mapasDa, medir, vaiInteiro, type MapaNaCena, tamanhoPuxado, transformacaoDaImagem, type Area, type Cena, type Efeito, type Retangulo, type Token } from '../lib/mesa/cena'
  import { animadoEmbaixo, arrumacao, encaixarMapa, mapaEm } from '../lib/mesa/mapas'
  import { explicacaoDe } from '../lib/colinha'
  import { nomeCondicao } from '../lib/condicoes'
  import SeloCondicao from '../componentes/SeloCondicao.svelte'
  import { achatamento, cantosNoChao, ehIsometrica, emCasas, losangoDe, noChao } from '../lib/mesa/chao'
  import { lugarDoRotulo } from '../lib/mesa/rotulo'
  import { desenhoDoEfeito, efeitoArrastado, efeitoLevado, metrosDoEfeito, type Forma } from '../lib/mesa/efeitos'
  import { bloqueios, comMemoria, coneDaLuz, contornoDoAlcance, focoDaLuz, fontesDeLuz, luzPerto, naVista, vistasDe, type Vista } from '../lib/mesa/visao'
  import type { Camera } from '../lib/mesa/protocolo'
  import { ehMapaPronto } from '../lib/mesa/mapaPronto'
  import Clima from './Clima.svelte'
  import { casasDoTraco, partesDoTraco, pontaDaGrade, type Ponta } from '../lib/mesa/pincel'
  import type { Risco } from '../lib/mesa/tracar'
  import { conferirNevoa, conferirTokens, type PontaNevoa } from './nevoa'
  import CamadaNevoa from './CamadaNevoa.svelte'
  import CamadaVisao from './CamadaVisao.svelte'
  import { Lembranca } from './telas'
  import Rastros from './Rastros.svelte'
  import { corDeQuemAponta } from '../lib/mesa/rastro'
  import MapaRecortado from './MapaRecortado.svelte'
  import { comLuzes } from '../lib/mesa/recorte'
  import { noRumo, rumoPara, temLado } from '../lib/mesa/luzes'
  import CamadaLuz from './CamadaLuz.svelte'
  import { SalaJogador, SalaMestre, type Sala } from '../lib/mesa/sala.svelte'

  interface Props {
    sala: Sala
    selecionados?: string[]
    /** `area` marca um retângulo; `desenho` faz um traço livre; `selecao` escolhe vários tokens. */
    ferramenta?: 'mover' | 'regua' | 'area' | 'desenho' | 'efeito' | 'selecao' | 'poligono' | 'pincel' | 'pino' | 'parede' | 'luz' | 'circulo' | 'apontar'
    /** Para onde o mestre levou a vista de todos. */
    camera?: Camera | null
    /** Personagem de quem joga. */
    comeco?: Token
    /** A área do ritual que o mestre está pondo no mapa: a última, que ele pode arrastar sem ferramenta. */
    areaSolta?: boolean
    /** Largura do pincel da névoa, em pixels do mapa. */
    larguraPincel?: number
    /** Área da névoa: polígono ou, com `largura`, pincel. */
    aoNevoa?: (pontos: number[], largura?: number, ponta?: Ponta) => void
    /** Formato do pincel da névoa. */
    ponta?: PontaNevoa
    /** Shift + clique ou arrasto também escolhe vários tokens (só o mestre). */
    escolheVarios?: boolean
    /** Desenha as paredes (só o mestre, com o painel aberto). */
    mostrarParedes?: boolean
    /** Luz aberta no painel. */
    luzEscolhida?: string | null
    /** Linha feita com a ferramenta de parede; `folga` = 10 px da tela, em pixels do mapa. */
    aoParede?: (de: { x: number; y: number }, ate: { x: number; y: number }, folga: number) => void
    aoPorta?: (id: string) => void
    /** O mestre confere o que os jogadores veem. */
    comoJogador?: boolean
    /** Pino aberto no painel. */
    pinoAberto?: string | null
    /** Paredes que a névoa automática achou, antes de o mestre aceitar. */
    proposta?: Risco[] | null
    /** Toque no mapa, fora de tudo e sem arrastar. */
    aoTocarVazio?: () => void
    aoCriarPino?: (p: { x: number; y: number }) => void
    aoAbrirPino?: (id: string) => void
    aoMoverPino?: (id: string, x: number, y: number) => void
    tipoEfeito?: Efeito['tipo']
    aoEfeito?: (e: Forma) => void
    cor?: string
    /** `cantos`: na grade isométrica, a marcação acompanha os losangos. */
    aoMarcar?: (r: Retangulo, folga: number, cantos?: Ponto[]) => void
    /** Marcar sempre um retângulo reto, também na grade isométrica. */
    marcacaoReta?: boolean
    /** Arquivos arrastados do computador, no lugar do mapa ou no token em que caíram. */
    /** Área de efeito levada pela origem ou puxada pela ponta. */
    aoMudarEfeito?: (id: string, forma: Forma, ponta: boolean) => void
    aoSoltarArquivos?: (arquivos: File[], p: Ponto, token?: string) => void
    /** Token da biblioteca arrastado até o mapa. */
    aoSoltarGuardado?: (id: string, p: Ponto) => void
    aoDesenhar?: (pontos: number[], largura: number) => void
    /** Círculo do alcance de um ataque, em volta deste token, e quem ele pega. */
    alcance?: { token: Token; raio: number; alvos: string[] } | null
    /** Só o mestre muda tamanhos. */
    aoMudarToken?: (id: string, tamanho: number) => void
    /** Quando existe, o canto do mapa pode ser puxado e, com vários na cena, cada um arrastado. */
    aoMudarMapa?: (id: string, lugar: { x: number; y: number; largura: number; altura: number }) => void
    /** Mapa escolhido, com `aoMudarMapa`. */
    mapaEscolhido?: string | null
  }
  let {
    sala,
    selecionados = $bindable([]),
    ferramenta = 'mover',
    cor = '#ffffff',
    escolheVarios = false,
    tipoEfeito = 'circulo',
    larguraPincel = 70,
    ponta = 'redonda',
    camera = null,
    comeco,
    areaSolta = false,
    alcance = null,
    aoNevoa,
    mostrarParedes = false,
    luzEscolhida = null,
    aoParede,
    aoPorta,
    comoJogador = false,
    pinoAberto = null,
    proposta = null,
    aoTocarVazio,
    aoCriarPino,
    aoAbrirPino,
    aoMoverPino,
    aoEfeito,
    aoMarcar,
    marcacaoReta = false,
    aoMudarEfeito,
    aoSoltarArquivos,
    aoSoltarGuardado,
    aoDesenhar,
    aoMudarToken,
    aoMudarMapa,
    mapaEscolhido = $bindable(null),
  }: Props = $props()

  /** Lado do quadrado na tela, em pixels: menor que isso não dá para tocar; o outro é bom para jogar. */
  const LADO_MIUDO = 26
  const LADO_BOM = 40
  /** Quadrado menor que isso: os nomes cobririam os tokens vizinhos. */
  const LADO_NOMES = 18
  const ZOOM_MIN = 0.05
  const ZOOM_MAX = 6
  /** Menos que isso é clique, não arrasto. */
  const FOLGA = 4
  /** Tremida que o dedo dá num toque, com "Apontar" na mão. */
  const FOLGA_DEDO = 10
  const TEMPO_APONTAR = 500

  let area: HTMLDivElement
  let vista = $state({ x: 0, y: 0, zoom: 1 })
  const tamanho = $derived(dimensoes(sala.cena))
  const lado = $derived(sala.cena.grade.tamanho)
  /** Mapa visto de lado: o chão aparece encolhido na altura e as figuras ficam em pé. */
  const iso = $derived(ehIsometrica(sala.cena.grade))
  const achatado = $derived(achatamento(sala.cena.grade))
  /** Desenho que se repete para fazer a grade. */
  const molde = $derived.by(() => {
    if (sala.cena.grade.tipo === 'quadrada') return { largura: lado, altura: lado, d: `M ${lado} 0 L 0 0 0 ${lado}` }
    if (iso) {
      const { largura: l, altura: a } = losangoDe(sala.cena.grade)
      // As linhas passam dos cantos do desenho: sem isso, faltaria um pedacinho em cada cruzamento.
      return { largura: l, altura: a, d: `M${-l} ${-a} L${2 * l} ${2 * a} M${2 * l} ${-a} L${-l} ${2 * a} M${-l} ${a} L${l} ${-a} M0 ${2 * a} L${2 * l} 0 M0 ${-a} L${2 * l} ${a} M${-l} 0 L${l} ${2 * a}` }
    }
    const [t, s] = [lado, lado / Math.sqrt(3)]
    return { largura: lado, altura: 3 * s, d: `M${t / 2} 0 L${t} ${s / 2} V${1.5 * s} L${t / 2} ${2 * s} L0 ${1.5 * s} V${s / 2}Z M${t / 2} ${2 * s} V${3 * s}` }
  })
  const mapas = $derived(mapasDa(sala.cena))
  /** Os que aparecem como arquivo inteiro; os outros chegam em pedaços. */
  const recortado = $derived(!!sala.cena.mapa?.recortado && !!sala.pedacos)
  const inteiros = $derived(recortado ? mapas.filter(vaiInteiro) : mapas)
  /** O mapa que o mestre pode mudar agora. */
  const escolhido = $derived(aoMudarMapa ? (mapas.length === 1 ? mapas[0] : mapas.find((m) => m.id === mapaEscolhido)) : undefined)

  type Gesto = { tipo: 'porta'; id: string } | { tipo: 'pino'; id: string; dx: number; dy: number; inicio: { x: number; y: number }; moveu: boolean } | { tipo: 'selecao'; antes: string[] } | { tipo: 'vista' } | { tipo: 'ferramenta' } | { tipo: 'mapa' } | { tipo: 'levarMapa'; dx: number; dy: number; inicio: { x: number; y: number }; moveu: boolean } | { tipo: 'tamanho'; id: string } | { tipo: 'facho'; id: string } | { tipo: 'efeito'; id: string; ponta: boolean } | { tipo: 'token'; id: string; dx: number; dy: number; inicio: { x: number; y: number }; moveu: boolean }
  const dedos = new Map<number, { x: number; y: number }>()
  let gesto: Gesto | null = null
  type Ponto = { x: number; y: number }
  /** Régua ou retângulo em andamento; a régua fica na tela até a próxima medida. */
  let medida = $state<Medida | null>(null)
  /** Shift apertado durante a área de efeito: troca o encaixe. */
  let soltaDaGrade = $state(false)
  /** Traço livre em andamento ou cantos já marcados do polígono. */
  let traco = $state<number[]>([])
  /** Pincel de casas: onde o ponteiro estava e a forma da casa. */
  let ultimo: Ponto = { x: 0, y: 0 }
  const pontaCasas = $derived<Ponta | null>(ferramenta === 'pincel' && ponta === 'casas' ? pontaDaGrade(sala.cena.grade) : null)
  const pontaDoPincel = $derived<Ponta | undefined>(pontaCasas ?? (ponta === 'redonda' || ponta === 'casas' ? undefined : ponta))
  /** Onde está o ponteiro, para mostrar o próximo lado do polígono. */
  let proximo = $state<Ponto | null>(null)
  /** O mapa escolhido enquanto é puxado ou arrastado; só vale ao soltar. */
  let mapaNovo = $state<{ x: number; y: number; largura: number; altura: number } | null>(null)
  /** Lugar do arquivo de um mapa. A caixa é a do mapa já girado; a imagem gira por dentro dela. */
  const lugarDoFundo = (m: MapaNaCena) => {
    const { x, y, largura, altura } = m.id === escolhido?.id && mapaNovo && mapas.length > 1 ? mapaNovo : m
    const [l, a] = m.giro % 2 ? [altura, largura] : [largura, altura]
    return `left:${x + (largura - l) / 2}px;top:${y + (altura - a) / 2}px;width:${l}px;height:${a}px${m.giro ? `;transform:rotate(${m.giro * 90}deg)` : ''}`
  }
  const larguraTraco = $derived(Math.min(200, Math.max(0.5, lado * 0.08)))
  const retangulo = $derived<Retangulo | null>(
    medida && {
      x: Math.min(medida.de.x, medida.ate.x),
      y: Math.min(medida.de.y, medida.ate.y),
      l: Math.abs(medida.de.x - medida.ate.x),
      a: Math.abs(medida.de.y - medida.ate.y),
    },
  )
  /** O retângulo marcado, quando ele acompanha os losangos da grade. */
  const cantos = $derived(iso && !marcacaoReta && !proposta && ferramenta === 'area' && medida ? cantosNoChao(sala.cena.grade, medida.de, medida.ate) : null)
  const puxavel = $derived(aoMudarToken && selecionados.length === 1 ? sala.cena.tokens.find((t) => t.id === selecionados[0]) : undefined)
  const novoEfeito = $derived(
    ferramenta === 'efeito' && medida ? efeitoArrastado(sala.cena, tipoEfeito, medida.de, medida.ate, sala.cena.grade.encaixar !== soltaDaGrade) : null,
  )
  /** Durante a iniciativa, o mestre vê a defesa de quem está nela. */
  const defesa = (t: Token) => (!comoJogador && sala instanceof SalaMestre && sala.cena.iniciativa?.ordem.some((o) => o.id === t.id) ? sala.defesaDe(t) : null)
  const nomesNoToken = (t: Token) => (sala.machucado(t) && !sala.semPv(t) && !t.condicoes.includes('machucado') ? [...t.condicoes, 'machucado'] : t.condicoes)
  const comPrazo = (t: Token, chave: string) => {
    const n = rodadasRestantes(sala.cena.iniciativa, t, chave)
    return n ? `${nomeCondicao(chave)} ${n}` : nomeCondicao(chave)
  }
  /** Ao parar o mouse em cima: o que não cabe no token. */
  const aoPassar = (t: Token) => {
    const nomes = nomesNoToken(t).map((c) => {
      const n = rodadasRestantes(sala.cena.iniciativa, t, c)
      return n ? `${nomeCondicao(c)} (${n} rodada${n === 1 ? '' : 's'})` : nomeCondicao(c)
    })
    const miram = sala.alvos.filter((a) => a.id === t.id).map((a) => a.quem)
    if (miram.length) nomes.push(`Na mira de ${miram.join(', ')}`)
    return nomes.length ? [t.nome, ...nomes].filter(Boolean).join('\n') : undefined
  }
  /** Objetos do cenário primeiro, para ficarem embaixo. */
  const tokensNaTela = $derived.by(() => {
    const lista = [true, false].flatMap((objeto) => sala.cena.tokens.filter((t) => t.objeto === objeto && !(comoJogador && t.oculto)))
    // Em pé, quem está mais embaixo na tela está mais perto e tapa os de trás.
    const vez = (t: Token) => (t.porCima ? 2 : t.deitado ? 0 : 1)
    return iso ? lista.sort((a, b) => vez(a) - vez(b) || a.y - b.y) : lista
  })
  /** Altura de cada imagem para cada ponto de largura; até ela abrir, conta como quadrada. */
  const proporcoes = $state<Record<string, number>>({})
  /** O corpo do token na tela, em pixels do mapa. `pe` = quanto a base passa por baixo da imagem. */
  const caixa = (t: Token) => {
    const px = t.tamanho * lado
    if (!iso) return { x: t.x - px / 2, y: t.y - px / 2, l: px, a: px, pe: 0, emPe: false }
    const base = px / achatado
    const livre = t.formato === 'livre' && t.imagem
    const proporcao = (livre && proporcoes[livre]) || 1
    // Desenho do cenário já feito de lado: ocupa o losango inteiro e sobe a partir da ponta de baixo.
    if (t.objeto && livre) {
      const l = px * Math.SQRT2
      const chao = l / achatado
      const a = t.deitado ? chao : l * Math.min(3, proporcao)
      return { x: t.x - l / 2, y: t.porCima ? t.y - a / 2 : t.y + chao / 2 - a, l, a, pe: 0, emPe: false }
    }
    if (t.deitado) return { x: t.x - px / 2, y: t.y - base / 2, l: px, a: base, pe: 0, emPe: false }
    const pe = base * 0.3
    const a = Math.min(1.9, proporcao) * px + pe
    return { x: t.x - px / 2, y: t.y + base / 2 - a, l: px, a, pe, emPe: true }
  }
  /** Alguém embaixo deste telhado? Para quem joga, contam os próprios tokens; para o mestre, qualquer um. */
  const aberto = (telhado: Token) => {
    const dentro = (t: Token) => {
      const { i, j } = emCasas(sala.cena.grade, t.x - telhado.x, t.y - telhado.y)
      return Math.max(Math.abs(i), Math.abs(j)) < telhado.tamanho / 2
    }
    const contam = sala.mestre && !comoJogador ? sala.cena.tokens.filter((t) => !t.objeto) : sala.cena.tokens.filter((t) => sala.olhos.includes(t.id))
    return contam.some((t) => t !== telhado && !t.porCima && dentro(t))
  }
  // Texto em vez da cena: ela chega inteira a cada mudança do mestre, e só mapa ou tamanho novo recomeça.
  const imagensDosMapas = $derived(mapas.map((m) => m.imagem).join(' '))
  const chaveDoMapa = $derived(`${arrumacao(sala.cena)} ${sala.cena.mapa?.recortado} ${tamanho.largura} ${tamanho.altura}`)
  /** Contas da visão guardadas até uma parede ou porta mudar. */
  const areaDe = $derived(comMemoria($state.snapshot(bloqueios(sala.cena)), { largura: tamanho.largura, altura: tamanho.altura }))
  /** Até onde cada luz chega, parando nas paredes; só para o mestre, com o painel das paredes aberto. */
  const clarao = $derived.by(() => {
    if (!sala.mestre || comoJogador || !mostrarParedes) return []
    return acesas(sala.cena).map(({ vista: v }) => ({ id: v.id, area: linha(v.area.flatMap((p) => [p.x, p.y])) + 'Z', d: contornoDoAlcance(v, v.raio!) }))
  })
  /** Cada luz acesa: até onde chega e a cor. */
  const acesas = (cena: Cena): { vista: Vista; cor: string }[] =>
    fontesDeLuz(cena).map((t) => {
      const [corpo, foco] = [(t.tamanho * lado) / 2, focoDaLuz(t.fonte)]
      const area = areaDe(t)
      return { cor: foco.cor, vista: { id: t.id, de: { x: t.x, y: t.y }, area, d: linha(area.flatMap((p) => [p.x, p.y])), raio: (t.luz! / cena.grade.metros) * lado + corpo, achatado, cone: coneDaLuz(foco, corpo) } }
    })
  /** No escuro, a cor das luzes no chão. */
  const brilho = $derived(sala.cena.visaoLigada && sala.cena.escuro ? acesas(comLuzes(sala.cena, sala.luzes)) : [])
  /** Token escolhido com uma luz de um lado só, que dá para virar daqui. */
  const comFacho = $derived.by(() => {
    const t = ferramenta === 'mover' && !comoJogador && selecionados.length === 1 ? sala.cena.tokens.find((x) => x.id === selecionados[0]) : undefined
    return t && t.luz !== null && temLado(t.fonte) && sala.podeMudarLuz(t) ? t : undefined
  })
  /** Luz que está sendo arrastada para outro lugar. */
  const luzLevada = $derived(ferramenta === 'luz' && medida ? luzPerto(sala.cena.luzes, medida.de, 10 / vista.zoom) : undefined)
  let [telaLargura, telaAltura, rotuloLargura, rotuloAltura] = $state([0, 0, 0, 0])
  /** A distância de quem está medindo, marcando uma área ou arrastando um token, e o lugar dela na tela. */
  const rotulo = $derived.by(() => {
    const m = sala.arrasto ?? (ferramenta === 'regua' || novoEfeito ? medida : null)
    if (!m) return null
    const texto = novoEfeito && !sala.arrasto ? `${metrosDoEfeito(sala.cena, novoEfeito).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m` : medir(sala.cena, ...pontosDaMedida(m))
    const ponta = (sala.arrasto && dedoNoToken) || { x: vista.x + m.ate.x * vista.zoom, y: vista.y + m.ate.y * vista.zoom }
    return { texto, ...lugarDoRotulo(ponta, { largura: rotuloLargura, altura: rotuloAltura }, { largura: telaLargura, altura: telaAltura }, noToque) }
  })
  let ultimaVista: { mapa: string; vistas: Vista[] } | null = null
  /** O que os olhos enxergam; null = visão por personagem desligada ou o mestre vendo tudo. */
  const visto = $derived.by(() => {
    if (!sala.cena.visaoLigada || (sala.mestre && !comoJogador)) {
      ultimaVista = null
      return null
    }
    // Durante o arrasto a vista não muda, nem a de quem vai junto: não dá para espiar atrás da parede.
    if (sala.arrasto && ultimaVista?.mapa === chaveDoMapa && sala.cena.tokens.some((t) => t.id === sala.arrastando[0])) return ultimaVista.vistas
    const vistas = vistasDe(comLuzes(sala.cena, sala.luzes), sala.olhos, (t) => t, areaDe)
    ultimaVista = { mapa: chaveDoMapa, vistas }
    return vistas
  })
  /** Com o painel das paredes aberto, a sombra que os jogadores teriam, por cima do que o mestre vê. Acompanha o arrasto. */
  const previa = $derived(sala.mestre && !comoJogador && mostrarParedes && sala.cena.visaoLigada ? vistasDe(comLuzes(sala.cena, sala.luzes), sala.olhos, (t) => t, areaDe) : null)
  const lembranca = new Lembranca()
  /** Para quem joga, se a névoa cobre um ponto; null = sem névoa ou o mestre vendo tudo. */
  const cobre = $derived(sala.cena.nevoa.ligada && (iso || !sala.mestre || comoJogador) ? conferirNevoa($state.snapshot(sala.cena.nevoa.areas) as Area[]) : null)
  const coberto = $derived(!sala.mestre || comoJogador ? cobre : null)
  const tokenCoberto = $derived(coberto && conferirTokens(coberto, achatado))
  /** O token aparece na tela? Os próprios, sempre; os outros, só com uma parte à vista e fora da névoa ao mesmo tempo. */
  const aVista = (t: Token) =>
    sala.olhos.includes(t.id) ||
    (comoJogador ? t.jogadorMove && !t.soDono : sala.podeMover(t)) ||
    (visto && !t.objeto ? visto.some((v) => naVista(v, t, (t.tamanho * lado) / 2, (p) => !coberto?.(p.x, p.y))) : !tokenCoberto?.(t, (t.tamanho * lado) / 2))
  /** Em pé, a figura passa por cima da névoa e do escuro atrás dela; só quando o lugar em que ela pisa está à vista. */
  const naFrente = (t: Token) => {
    if (!iso) return false
    const vistas = visto ?? previa
    const meio = (t.tamanho * lado) / 2
    if (vistas) return vistas.some((v) => naVista(v, t, meio, (p) => !cobre?.(p.x, p.y)))
    return !cobre || !noEscuro!(t, meio)
  }
  const noEscuro = $derived(cobre && conferirTokens(cobre, achatado))
  /** Quem joga pode saber onde este token está? */
  export const mostra = (t: Token) => tokensNaTela.includes(t) && aVista(t)
  const linha = (pontos: number[]) => pontos.reduce((d, n, i) => d + (i % 2 ? ' ' : i ? ' L' : 'M') + n, '')

  $effect(() => {
    void ferramenta
    medida = null
    traco = []
    untrack(() => {
      sala.medir(null)
      sala.pararRastro()
    })
  })

  function comecarFerramenta(p: Ponto) {
    const m = noMapa(p)
    if (pontaCasas) [traco, ultimo] = [casasDoTraco(sala.cena, [], m, m, larguraPincel / lado), m]
    else if (ferramenta === 'desenho' || ferramenta === 'pincel') traco = [Math.round(m.x), Math.round(m.y)]
    else if (ferramenta === 'poligono') proximo = m
    else medida = { de: m, ate: m }
    gesto = { tipo: 'ferramenta' }
  }

  /** Já arrastou: é rastro, não um clique. */
  let riscando = false

  function seguirFerramenta(p: Ponto) {
    const m = noMapa(p)
    if (ferramenta === 'poligono') proximo = m
    else if (ferramenta === 'apontar') {
      if (!riscando && medida && Math.hypot(m.x - medida.de.x, m.y - medida.de.y) * vista.zoom < (noToque ? FOLGA_DEDO : FOLGA)) return
      if (!riscando && medida) sala.riscar(medida.de.x, medida.de.y)
      riscando = true
      sala.riscar(m.x, m.y)
    }
    else if (pontaCasas) {
      const novas = casasDoTraco(sala.cena, $state.snapshot(traco), ultimo, m, larguraPincel / lado)
      if (novas.length + 2 > LIMITE_PONTOS) {
        // Traço cheio: esta parte já vale, e o resto do arrasto começa outra.
        aoNevoa?.(novas, lado, pontaCasas)
        traco = casasDoTraco(sala.cena, [], m, m, larguraPincel / lado)
      } else if (novas.length > traco.length) traco = novas
      ultimo = m
    } else if (ferramenta === 'desenho' || ferramenta === 'pincel') {
      const n = traco.length
      const longe = Math.hypot(m.x - traco[n - 2], m.y - traco[n - 1]) * vista.zoom >= Math.max(3, ferramenta === 'pincel' ? larguraPincel * vista.zoom * 0.12 : 0)
      if (longe && n + 2 <= LIMITE_PONTOS) traco.push(Math.round(m.x), Math.round(m.y))
    } else if (medida) {
      medida.ate = m
      if (ferramenta === 'regua') {
        sala.medir($state.snapshot(medida))
        esperarCurva(p)
      }
    }
  }

  // Curvas no caminho da régua ou do token: barra de espaço, botão direito ou, na régua, o dedo parado.
  let esperaCurva: ReturnType<typeof setTimeout> | undefined
  let paradoEm: Ponto = { x: 0, y: 0 }
  let noToque = $state(false)
  /** O dedo que arrasta um token: ele pode estar longe do centro do token. */
  let dedoNoToken = $state<Ponto | null>(null)

  function marcarCurva(): boolean {
    if (gesto?.tipo === 'token' && gesto.moveu) sala.marcarCurva()
    else if (gesto?.tipo === 'ferramenta' && ferramenta === 'regua' && medida) {
      medida = comCurva($state.snapshot(medida))
      sala.medir($state.snapshot(medida))
    } else return false
    return true
  }

  function esperarCurva(p: Ponto) {
    if (!noToque || Math.hypot(p.x - paradoEm.x, p.y - paradoEm.y) < FOLGA) return
    paradoEm = p
    clearTimeout(esperaCurva)
    esperaCurva = setTimeout(() => marcarCurva() && navigator.vibrate?.(20), 600)
  }

  /** Um canto a mais; clicar no primeiro (ou no último, de novo) fecha a forma. */
  function marcarCanto() {
    if (!proximo) return
    const perto = (x: number, y: number) => Math.hypot(proximo!.x - x, proximo!.y - y) * vista.zoom < 14
    const n = traco.length
    if (n >= 6 && (perto(traco[0], traco[1]) || perto(traco[n - 2], traco[n - 1]))) {
      aoNevoa?.($state.snapshot(traco))
      traco = []
    } else if (n + 2 <= LIMITE_PONTOS && !(n && perto(traco[n - 2], traco[n - 1]))) {
      traco.push(Math.round(proximo.x), Math.round(proximo.y))
    }
  }

  function terminarFerramenta() {
    if (ferramenta === 'poligono') marcarCanto()
    else if (ferramenta === 'apontar') {
      if (riscando) sala.pararRastro()
      else if (medida) sala.apontar(medida.de.x, medida.de.y)
      riscando = false
      medida = null
    }
    else if (ferramenta === 'circulo') {
      // Um ponto só do pincel, da largura do círculo.
      const r = medida ? Math.hypot(medida.de.x - medida.ate.x, medida.de.y - medida.ate.y) : 0
      if (medida && r * vista.zoom > FOLGA) aoNevoa?.([medida.de.x, medida.de.y, medida.de.x, medida.de.y], Math.max(0.5, Math.min(20_000, r * 2)))
      medida = null
    } else if (ferramenta === 'parede' || ferramenta === 'luz') {
      if (medida) aoParede?.({ ...medida.de }, { ...medida.ate }, 10 / vista.zoom)
      medida = null
    } else if (ferramenta === 'pino') {
      if (medida) aoCriarPino?.(medida.ate)
      medida = null
    }
    else if (ferramenta === 'pincel') {
      // Um clique só também conta: vira um ponto da largura do pincel.
      aoNevoa?.(traco.length < 4 ? [...traco, ...traco] : $state.snapshot(traco), pontaCasas ? lado : larguraPincel, pontaDoPincel)
      traco = []
    } else if (ferramenta === 'desenho') {
      if (traco.length >= 4) aoDesenhar?.($state.snapshot(traco), larguraTraco)
      traco = []
    } else if (ferramenta === 'efeito') {
      if (medida && novoEfeito && Math.hypot(medida.de.x - medida.ate.x, medida.de.y - medida.ate.y) * vista.zoom > FOLGA) aoEfeito?.(novoEfeito)
      medida = null
    } else if (ferramenta === 'area') {
      const lados = cantos && medida ? emCasas(sala.cena.grade, medida.ate.x - medida.de.x, medida.ate.y - medida.de.y) : null
      const [l, a] = lados ? [Math.abs(lados.i) * lado, Math.abs(lados.j) * lado] : [retangulo?.l ?? 0, retangulo?.a ?? 0]
      // Na proposta da névoa automática, um toque também vale: tira a parede tocada.
      if (retangulo && ((l * vista.zoom > FOLGA && a * vista.zoom > FOLGA) || proposta)) aoMarcar?.(retangulo, 10 / vista.zoom, cantos ?? undefined)
      medida = null
    }
  }

  /** Leva a vista até um ponto do mapa, com o mesmo zoom. */
  export function irPara(p: Ponto) {
    const { width, height } = area.getBoundingClientRect()
    vista = { zoom: vista.zoom, x: width / 2 - p.x * vista.zoom, y: height / 2 - p.y * vista.zoom }
  }

  let esperaApontar: ReturnType<typeof setTimeout> | undefined
  /** O dedo desceu num lugar vazio e ainda não arrastou nem apontou. */
  let tocandoVazio = false
  let inicioApontar: Ponto = { x: 0, y: 0 }

  /** Conta o tempo do clique parado; qualquer arrasto cancela. */
  function esperarParaApontar(p: Ponto) {
    inicioApontar = p
    esperaApontar = setTimeout(() => {
      const m = noMapa(p)
      tocandoVazio = false
      sala.apontar(m.x, m.y)
    }, TEMPO_APONTAR)
  }

  const alternar = (id: string) => (selecionados = selecionados.includes(id) ? selecionados.filter((s) => s !== id) : [...selecionados, id])

  function comecarSelecao(p: Ponto, antes: string[]) {
    const m = noMapa(p)
    medida = { de: m, ate: m }
    gesto = { tipo: 'selecao', antes }
  }

  export function enquadrar() {
    const { width, height } = area.getBoundingClientRect()
    if (!width || !height) return
    // Os botões ocupam a faixa de cima.
    const topo = Math.min(70, height / 6)
    const zoom = limitarZoom(Math.min(width / tamanho.largura, (height - topo) / tamanho.altura) * 0.97)
    // Se sobra espaço, fica no meio da tela.
    vista = { zoom, x: (width - tamanho.largura * zoom) / 2, y: Math.max(topo, (height - tamanho.altura * zoom) / 2) }
  }

  /** Leva a vista até um personagem, em tamanho bom de ver e de tocar. */
  export function acharToken(t: Token) {
    const zoom = limitarZoom(Math.max(vista.zoom, LADO_BOM / sala.cena.grade.tamanho))
    vista = { ...vista, zoom }
    irPara(t)
  }

  /** Ponto do mapa que está no meio da tela (onde nasce um token novo). */
  export function centro() {
    const { width, height } = area.getBoundingClientRect()
    return { x: (width / 2 - vista.x) / vista.zoom, y: (height / 2 - vista.y) / vista.zoom }
  }

  /** Parte do mapa que aparece na tela: centro e lados. */
  export function visivel() {
    const { width, height } = area.getBoundingClientRect()
    return { ...centro(), l: width / vista.zoom, a: height / vista.zoom }
  }

  /** O mestre levou todos para uma parte do mapa: ela aparece inteira, seja qual for a tela. */
  $effect(() => {
    if (!camera) return
    const { x, y, l, a } = camera
    untrack(() => {
      if (gesto?.tipo === 'token') return
      const { width, height } = area.getBoundingClientRect()
      vista.zoom = limitarZoom(Math.min(width / l, height / a))
      irPara({ x, y })
    })
  })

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

  function soltarArquivos(e: DragEvent) {
    const guardado = e.dataTransfer?.getData(ARRASTO)
    if (guardado) return aoSoltarGuardado?.(guardado, noMapa(naArea(e)))
    const arquivos = [...(e.dataTransfer?.files ?? [])].filter((f) => /^(image|video)\//.test(f.type) || ehMapaPronto(f.name))
    if (!arquivos.length || !aoSoltarArquivos) return
    aoSoltarArquivos(arquivos, noMapa(naArea(e)), (e.target as HTMLElement).closest<HTMLElement>('[data-token]')?.dataset.token)
  }

  // Mapa novo (ou o primeiro que chega): mostra inteiro. Se os quadrados ficam pequenos demais para o dedo,
  // o jogador já começa no personagem dele.
  let imagensDeAntes: string[] | null = null
  $effect(() => {
    const agora = imagensDosMapas.split(' ').filter(Boolean)
    untrack(() => {
      const antes = imagensDeAntes
      imagensDeAntes = agora
      // Mais um mapa na mesma cena não tira ninguém de onde estava olhando; o mestre, que o pôs, vê o conjunto.
      if (antes?.some((h) => agora.includes(h)) && !(sala.mestre && agora.length > antes.length)) return
      enquadrar()
      if (comeco && vista.zoom * sala.cena.grade.tamanho < LADO_MIUDO) acharToken(comeco)
    })
  })

  // Entrou um mapa à esquerda ou em cima: as posições andaram, e a vista anda junto.
  const origem = $derived(`${sala.cena.origem?.x ?? 0} ${sala.cena.origem?.y ?? 0} ${imagensDosMapas}`)
  let origemDeAntes: string[] = []
  $effect(() => {
    const agora = origem.split(' ')
    untrack(() => {
      const antes = origemDeAntes
      origemDeAntes = agora
      if (!antes.slice(2).some((h) => h && agora.includes(h)) || (sala.mestre && agora.length > antes.length)) return
      vista.x -= (Number(agora[0]) - Number(antes[0])) * vista.zoom
      vista.y -= (Number(agora[1]) - Number(antes[1])) * vista.zoom
    })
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
    // Pinça no trackpad do Mac: o Safari não manda a roda com Ctrl como os outros, e daria zoom na página.
    let escala = 1
    const pinca = (e: Event) => {
      e.preventDefault()
      const g = e as MouseEvent & { scale: number }
      if (dedos.size) return
      if (g.type === 'gesturechange') aproximar(g.scale / escala, naArea(g).x, naArea(g).y)
      escala = g.type === 'gesturechange' ? g.scale : 1
    }
    const GESTOS = ['gesturestart', 'gesturechange', 'gestureend']
    for (const g of GESTOS) area.addEventListener(g, pinca, { passive: false })
    return () => {
      area.removeEventListener('wheel', roda)
      for (const g of GESTOS) area.removeEventListener(g, pinca)
      sala.pararRastro()
    }
  })

  /** Shift troca o encaixe na grade só para este movimento. */
  const trocado = (e: PointerEvent) => sala.cena.grade.encaixar !== e.shiftKey

  /** O token tocado. Na grade isométrica, um objeto alto do cenário não segura o toque de quem está atrás dele. */
  function tokenEm(e: PointerEvent): Token | undefined {
    const doElemento = (el: Element) => {
      const id = el.closest<HTMLElement>('[data-token]')?.dataset.token
      return id ? sala.cena.tokens.find((t) => t.id === id) : undefined
    }
    const token = doElemento(e.target as Element)
    if (!iso || !token?.objeto) return token
    return document.elementsFromPoint(e.clientX, e.clientY).map(doElemento).find((t) => t && !t.objeto) ?? token
  }

  function apertar(e: PointerEvent) {
    if (e.button > 1) return
    // O número que estava sendo digitado vale: o cartão dele pode sumir com este clique, antes de o campo avisar.
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLSelectElement || document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur()
    noToque = e.pointerType === 'touch'
    dedoNoToken = null
    const p = naArea(e)
    dedos.set(e.pointerId, p)
    area.setPointerCapture(e.pointerId)
    clearTimeout(esperaApontar)
    tocandoVazio = false
    if (dedos.size > 1) {
      // Segundo dedo: vira zoom, e o token que estava sendo arrastado é solto.
      if (gesto?.tipo === 'token' && gesto.moveu) sala.soltar(gesto.id)
      if (gesto?.tipo === 'ferramenta' || gesto?.tipo === 'selecao') limparMarcacao()
      mapaNovo = null
      gesto = { tipo: 'vista' }
      return
    }
    if (e.button === 1) {
      e.preventDefault()
      gesto = { tipo: 'vista' }
      return
    }
    // Apontar vale em cima de tudo: portas, pinos e tokens também.
    if (ferramenta === 'apontar') return comecarFerramenta(p)
    const alca = (e.target as HTMLElement).closest<HTMLElement>('[data-alca]')?.dataset.alca
    if (alca) {
      gesto = alca === 'mapa' ? { tipo: 'mapa' } : { tipo: 'tamanho', id: alca }
      return
    }
    const facho = (e.target as HTMLElement).closest<HTMLElement>('[data-facho]')?.dataset.facho
    if (facho) {
      gesto = { tipo: 'facho', id: facho }
      return
    }
    const efeito = (e.target as HTMLElement).closest<HTMLElement>('[data-efeito]')?.dataset
    if (efeito) {
      gesto = { tipo: 'efeito', id: efeito.efeito!, ponta: 'ponta' in efeito }
      return
    }
    const porta = (e.target as HTMLElement).closest<HTMLElement>('[data-porta]')?.dataset.porta
    if (porta) {
      gesto = { tipo: 'porta', id: porta }
      return
    }
    const pino = (e.target as HTMLElement).closest<HTMLElement>('[data-pino]')?.dataset.pino
    if (pino) {
      const alvo = sala.cena.pinos.find((q) => q.id === pino)!
      const m = noMapa(p)
      gesto = { tipo: 'pino', id: pino, dx: alvo.x - m.x, dy: alvo.y - m.y, inicio: p, moveu: false }
      return
    }
    if (ferramenta !== 'mover' && ferramenta !== 'selecao') {
      soltaDaGrade = e.shiftKey
      comecarFerramenta(p)
      return
    }
    const token = tokenEm(e)
    if (token) {
      if (sala.podeMover(token)) {
        const m = noMapa(p)
        gesto = { tipo: 'token', id: token.id, dx: token.x - m.x, dy: token.y - m.y, inicio: p, moveu: false }
        return
      }
      selecionados = [token.id]
    } else if (levarMapa(p, e)) {
      return
    } else if (ferramenta === 'selecao' || (escolheVarios && e.shiftKey)) {
      comecarSelecao(p, e.shiftKey ? selecionados : [])
      return
    } else {
      selecionados = []
      tocandoVazio = true
    }
    gesto = { tipo: 'vista' }
    esperarParaApontar(p)
  }

  /** O dedo desceu no mapa escolhido, entre vários: arrastar leva ele. Num outro, um toque o escolhe. */
  function levarMapa(p: Ponto, e: PointerEvent): boolean {
    if (!escolhido || mapas.length < 2 || ferramenta !== 'mover' || e.button) return false
    const m = noMapa(p)
    if (mapaEm(mapas, m)?.id !== escolhido.id) return false
    selecionados = []
    gesto = { tipo: 'levarMapa', dx: escolhido.x - m.x, dy: escolhido.y - m.y, inicio: p, moveu: false }
    return true
  }

  function mover(e: PointerEvent) {
    const antes = dedos.get(e.pointerId)
    if (ferramenta === 'poligono' && !dedos.size) proximo = noMapa(naArea(e))
    if (!antes || !gesto) return
    if (e.button === 2 && e.buttons & 2) marcarCurva()
    const p = naArea(e)
    if (Math.hypot(p.x - inicioApontar.x, p.y - inicioApontar.y) > FOLGA) {
      clearTimeout(esperaApontar)
      tocandoVazio = false
    }
    if (gesto.tipo === 'token') {
      if (!gesto.moveu && Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < FOLGA) return
      gesto.moveu = true
      if (noToque) dedoNoToken = p
      const m = noMapa(p)
      sala.arrastar(gesto.id, m.x + gesto.dx, m.y + gesto.dy, selecionados.includes(gesto.id) ? selecionados : [gesto.id])
    } else if (gesto.tipo === 'pino') {
      if (!gesto.moveu && Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < FOLGA) return
      gesto.moveu = true
      const m = noMapa(p)
      aoMoverPino?.(gesto.id, m.x + gesto.dx, m.y + gesto.dy)
    } else if (gesto.tipo === 'selecao') {
      if (medida) medida.ate = noMapa(p)
    } else if (gesto.tipo === 'ferramenta') {
      soltaDaGrade = e.shiftKey
      seguirFerramenta(p)
    } else if (gesto.tipo === 'tamanho') {
      const { id } = gesto
      const t = sala.cena.tokens.find((x) => x.id === id)
      const m = noMapa(p)
      if (t) aoMudarToken?.(id, tamanhoPuxado(sala.cena, Math.max(Math.abs(m.x - t.x), Math.abs(m.y - t.y) * achatado), trocado(e)))
    } else if (gesto.tipo === 'facho') {
      apontarFacho(gesto.id, p, false)
    } else if (gesto.tipo === 'efeito') {
      const { id, ponta } = gesto
      const ef = sala.cena.efeitos.find((x) => x.id === id)
      const m = noMapa(p)
      if (ef) aoMudarEfeito?.(id, ponta ? efeitoArrastado(sala.cena, ef.tipo, ef, m, trocado(e)) : efeitoLevado(sala.cena, ef, m, trocado(e)), ponta)
    } else if (gesto.tipo === 'mapa') {
      // Pelo canto a proporção se mantém; os campos do painel mudam cada lado separado.
      const m = noMapa(p)
      if (!escolhido) return
      const { x, y, largura, altura } = escolhido
      const f = Math.max(0.02, (m.x - x) / largura, (m.y - y) / altura)
      mapaNovo = { x, y, largura: largura * f, altura: altura * f }
    } else if (gesto.tipo === 'levarMapa') {
      if (!escolhido || (!gesto.moveu && Math.hypot(p.x - gesto.inicio.x, p.y - gesto.inicio.y) < FOLGA)) return
      gesto.moveu = true
      const m = noMapa(p)
      const { largura, altura } = escolhido
      mapaNovo = { ...encaixarMapa(sala.cena, escolhido, m.x + gesto.dx, m.y + gesto.dy, 10 / vista.zoom, trocado(e)), largura, altura }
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

  function apontarFacho(id: string, p: Ponto, parou: boolean) {
    const t = sala.cena.tokens.find((x) => x.id === id)
    const m = noMapa(p)
    if (t?.fonte && Math.hypot(m.x - t.x, m.y - t.y) > 1) sala.apontarLuz(t, rumoPara(sala.cena.grade, m.x - t.x, m.y - t.y), parou)
  }

  /** No celular o cartão do token cobre a parte de baixo da tela: o mapa sobe se o token ficaria atrás dele. */
  function livrarDoCartao(id: string) {
    const { width, height } = area.getBoundingClientRect()
    const t = sala.cena.tokens.find((t) => t.id === id)
    if (width > 700 || !t) return
    const base = vista.y + (t.y + (t.tamanho * lado) / 2 / achatado) * vista.zoom
    if (base > height / 2) vista.y -= base - height * 0.4
  }

  function soltar(e: PointerEvent) {
    if (!dedos.delete(e.pointerId)) return
    clearTimeout(esperaApontar)
    clearTimeout(esperaCurva)
    if (gesto?.tipo === 'token') {
      // Só o clique seleciona: arrastar não abre o cartão do token por cima do mapa.
      if (gesto.moveu) sala.soltar(gesto.id, trocado(e))
      else if (ferramenta === 'selecao' || (escolheVarios && e.shiftKey)) alternar(gesto.id)
      else {
        selecionados = [gesto.id]
        livrarDoCartao(gesto.id)
      }
      // O Safari não põe o foco em botões clicados, e as setas do teclado movem o token com foco.
      area.querySelector<HTMLElement>(`[data-token="${gesto.id}"]`)?.focus({ preventScroll: true })
    }
    if (gesto?.tipo === 'facho') apontarFacho(gesto.id, naArea(e), true)
    if (gesto?.tipo === 'porta' && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-porta]')) aoPorta?.(gesto.id)
    if (gesto?.tipo === 'pino' && !gesto.moveu) aoAbrirPino?.(gesto.id)
    if (gesto?.tipo === 'selecao') {
      const r = retangulo
      const dentro = r ? sala.cena.tokens.filter((t) => t.x >= r.x && t.x <= r.x + r.l && t.y >= r.y && t.y <= r.y + r.a).map((t) => t.id) : []
      selecionados = [...new Set([...gesto.antes, ...dentro])]
      medida = null
    }
    if (gesto?.tipo === 'ferramenta') terminarFerramenta()
    if ((gesto?.tipo === 'mapa' || gesto?.tipo === 'levarMapa') && mapaNovo && escolhido) aoMudarMapa?.(escolhido.id, { ...mapaNovo })
    mapaNovo = null
    gesto = dedos.size ? { tipo: 'vista' } : null
    if (tocandoVazio) {
      const tocado = aoMudarMapa && mapas.length > 1 ? mapaEm(mapas, noMapa(naArea(e))) : undefined
      if (tocado) mapaEscolhido = tocado.id
      else aoTocarVazio?.()
    }
    tocandoVazio = false
  }

  /** O sistema tomou o toque (gesto da borda, chamada): o que estava pela metade não vale. */
  function cancelar(e: PointerEvent) {
    tocandoVazio = false
    if (gesto?.tipo === 'ferramenta' || gesto?.tipo === 'mapa' || gesto?.tipo === 'levarMapa' || gesto?.tipo === 'porta' || gesto?.tipo === 'selecao' || (gesto && 'moveu' in gesto && !gesto.moveu)) {
      if (gesto.tipo !== 'porta') limparMarcacao()
      gesto = { tipo: 'vista' }
    }
    soltar(e)
  }

  function limparMarcacao() {
    mapaNovo = null
    medida = null
    if (ferramenta === 'regua') sala.medir(null)
    sala.pararRastro()
    riscando = false
    if (ferramenta !== 'poligono') traco = []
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
      sala.passo(token.id, ...SETAS[e.key], selecionados.includes(token.id) ? selecionados : [token.id])
      // Em pé, a ordem dos tokens na página muda com o lugar deles, e o navegador tira o foco de quem trocou.
      const botao = e.currentTarget as HTMLElement
      if (iso) tick().then(() => document.activeElement !== botao && botao.focus({ preventScroll: true }))
    }
  }
</script>

{#snippet caminho(m: Medida)}
  <polyline points={pontosDaMedida(m).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" />
  {#each m.cantos ?? [] as c, i (i)}<circle class="curva" cx={c.x} cy={c.y} r={4 / vista.zoom} />{/each}
{/snippet}

{#snippet condicoes(t: Token)}
  {@const chaves = nomesNoToken(t)}
  {#if chaves.length}
    <!-- Machucado já é a gota no canto do token. -->
    {@const selos = chaves.filter((c) => c !== 'machucado' || sala.semPv(t))}
    {#if selos.length}
      <span class="selos">{#each selos as c (c)}<SeloCondicao chave={c} rodadas={rodadasRestantes(sala.cena.iniciativa, t, c)} />{/each}</span>
    {/if}
    <span class="por-extenso" class:grave={t.condicoes.includes('morrendo')}>{chaves.map((c) => comPrazo(t, c)).join(' · ')}</span>
  {/if}
{/snippet}

{#snippet arquivoDoMapa(m: MapaNaCena)}
  {@const previa = sala.previas[m.imagem]}
  {@const fundo = sala instanceof SalaJogador && sala.semAnimacoes && vaiInteiro(m) && previa ? undefined : sala.imagens[m.imagem]}
  {#if fundo && sala.emVideo[m.imagem]}
    <!-- svelte-ignore a11y_media_has_caption -->
    <video class="fundo" src={fundo} poster={previa} style={lugarDoFundo(m)} autoplay loop muted playsinline disablepictureinpicture></video>
  {:else if fundo}
    <img class="fundo" src={fundo} style={lugarDoFundo(m)} alt="" draggable="false" />
  {:else}
    {@const chegando = sala instanceof SalaJogador ? Math.floor((sala.recebendo[m.imagem] ?? 0) * 100) : 0}
    {#if previa}
      <img class="fundo" src={previa} style={lugarDoFundo(m)} alt="" draggable="false" />
      {#if chegando}<p class="animando" style:left="{m.x}px" style:top="{m.y}px" style:font-size="{12 / vista.zoom}px">Animação chegando: {chegando}%</p>{/if}
    {:else}
    <p class="recebendo" style:left="{m.x}px" style:top="{m.y}px" style:width="{m.largura}px" style:height="{m.altura}px" style:font-size="{16 / vista.zoom}px">Recebendo o mapa…{chegando ? ` ${chegando}%` : ''}</p>
    {/if}
  {/if}
{/snippet}

<svelte:window
  onkeydown={(e) => {
    if (e.key === ' ' && marcarCurva()) e.preventDefault()
  }}
/>

<div
  class="area"
  class:com-ferramenta={ferramenta !== 'mover' && ferramenta !== 'selecao'}
  role="application"
  aria-label="Mapa da mesa"
  bind:this={area}
  bind:clientWidth={telaLargura}
  bind:clientHeight={telaAltura}
  onpointerdown={apertar}
  onpointermove={mover}
  onpointerup={soltar}
  onpointercancel={cancelar}
  oncontextmenu={(e) => e.preventDefault()}
  ondrop={soltarArquivos}
>
  <div
    class="mapa"
    class:sem-mapa={!sala.cena.mapa}
    class:de-longe={lado * vista.zoom < LADO_NOMES}
    style:width="{tamanho.largura}px"
    style:height="{tamanho.altura}px"
    style:transform="translate({vista.x}px, {vista.y}px) scale({vista.zoom})"
  >
    {#each recortado ? inteiros.filter((m) => animadoEmbaixo(mapas, m)) : inteiros as m (m.id)}{@render arquivoDoMapa(m)}{/each}
    {#if recortado && sala.pedacos}
      <MapaRecortado pedacos={sala.pedacos} />
      {#each inteiros.filter((m) => !animadoEmbaixo(mapas, m)) as m (m.id)}{@render arquivoDoMapa(m)}{/each}
    {/if}
    {#if sala.cena.desenhos.length || traco.length}
      <svg class="grade parado" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
        {#each sala.cena.desenhos as d (d.id)}<path d={linha(d.pontos)} stroke={d.cor} stroke-width={d.largura} />{/each}
        {#if traco.length && ferramenta === 'desenho'}<path d={linha(traco)} stroke={cor} stroke-width={larguraTraco} />{/if}
      </svg>
    {/if}
    {#if sala.cena.grade.visivel}
      <svg class="grade" width={tamanho.largura} height={tamanho.altura} style:opacity={sala.cena.grade.opacidade} aria-hidden="true">
        <defs>
          <pattern id="grade-mesa" x={sala.cena.grade.x} y={sala.cena.grade.y} width={molde.largura} height={molde.altura} patternUnits="userSpaceOnUse">
            <path d={molde.d} fill="none" stroke="rgb(0 0 0 / 55%)" stroke-width={3 / vista.zoom} />
            <path d={molde.d} fill="none" stroke="rgb(255 255 255 / 45%)" stroke-width={1 / vista.zoom} />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grade-mesa)" />
      </svg>
    {/if}
    {#if sala.cena.efeitos.length || novoEfeito}
      <svg class="grade efeitos" aria-hidden="true" stroke-width={2 / vista.zoom}>
        {#each sala.cena.efeitos as e (e.id)}<path d={desenhoDoEfeito(sala.cena, e)} fill={e.cor} stroke={e.cor} />{/each}
        {#if novoEfeito}<path d={desenhoDoEfeito(sala.cena, novoEfeito)} fill={cor} stroke={cor} />{/if}
      </svg>
    {/if}
    {#if tokensNaTela.some((t) => t.aura)}
      <svg class="grade efeitos" aria-hidden="true" stroke-width={2 / vista.zoom}>
        {#each tokensNaTela.filter(aVista) as t (t.id)}
          {#if t.aura}{@const r = (t.tamanho / 2 + t.aura.metros / sala.cena.grade.metros) * lado}<ellipse cx={t.x} cy={t.y} rx={r} ry={r / achatado} fill={t.aura.cor} stroke={t.aura.cor} />{/if}
        {/each}
      </svg>
    {/if}
    {#if brilho.length}<div class="brilho"><CamadaLuz luzes={brilho} olhos={visto} mapa={chaveDoMapa} {...tamanho} /></div>{/if}
    {#each tokensNaTela.filter(aVista) as t (t.id)}
      {@const px = t.tamanho * lado}
      {@const c = caixa(t)}
      <button
        class="token"
        class:selecionado={selecionados.includes(t.id)}
        class:da-vez={sala.cena.iniciativa?.vez === t.id}
        class:preso={!sala.podeMover(t)}
        class:oculto={t.oculto}
        class:por-cima={t.porCima}
        class:aberto={t.porCima && aberto(t)}
        class:sem-pv={sala.semPv(t)}
        class:na-mao={sala.arrasto && sala.arrastando.includes(t.id)}
        class:livre={t.formato === 'livre' && t.imagem}
        class:em-pe={c.emPe}
        class:deitado={iso && t.deitado && !(t.objeto && t.formato === 'livre')}
        class:na-frente={naFrente(t)}
        data-token={t.id}
        aria-label={t.nome || 'Token sem nome'}
        title={aoPassar(t)}
        style:left="{c.x}px"
        style:top="{c.y}px"
        style:width="{c.l}px"
        style:height="{c.a}px"
        style:--pe="{c.pe}px"
        style:--lado="{px}px"
        style:--achatado={achatado}
        style:--cor={t.cor}
        style:--opacidade={t.opacidade}
        style:--traco="{Math.max(Math.min(px, lado * 1.5) * 0.05, 1.5 / vista.zoom)}px"
        onfocus={(e) => e.currentTarget.matches(':focus-visible') && !selecionados.includes(t.id) && (selecionados = [t.id])}
        onkeydown={(e) => tecla(e, t)}
      >
        {#if c.emPe}<span class="base"></span>{/if}
        {#if t.imagem && sala.imagens[t.imagem]}
          <img
            src={sala.imagens[t.imagem]}
            alt=""
            draggable="false"
            style:transform={transformacaoDaImagem(t)}
            onload={(e) => {
              const { naturalWidth: l, naturalHeight: a } = e.currentTarget as HTMLImageElement
              if (t.imagem && l) proporcoes[t.imagem] = a / l
            }}
          />
        {:else}
          <span class="letras" style:font-size="{px * 0.4}px">{iniciais(t.nome)}</span>
        {/if}
        {#if sala.semPv(t)}
          <svg class="x-sem-pv" viewBox="0 0 24 24" role="img" aria-label="Sem PV"><path d="M5 5l14 14 M19 5 5 19" /></svg>
        {:else if nomesNoToken(t).includes('machucado')}
          <svg class="machucado" viewBox="0 0 24 24" role="img" aria-label="Machucado"><circle cx="12" cy="12" r="11" /><path d="M12 5c3 4 4.5 6.3 4.5 8.5a4.5 4.5 0 0 1-9 0C7.5 11.3 9 9 12 5z" /></svg>
        {/if}
        {#if sala.alvos.some((a) => a.id === t.id)}
          <svg class="mira" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Na mira de {sala.alvos.filter((a) => a.id === t.id).map((a) => a.quem).join(', ')}">{#each ['borda', ''] as classe (classe)}<path class={classe} d="M50 0v20 M50 80v20 M0 50h20 M80 50h20 M50 8a42 42 0 1 0 .1 0" />{/each}</svg>
        {/if}
        {#if alcance?.alvos.includes(t.id)}<span class="aro"></span>{/if}
        {#if defesa(t) !== null}<span class="defesa" style:font-size="{px * 0.22}px" title="Defesa">{defesa(t)}</span>{/if}
        {#if t.pv && (comoJogador ? t.pvVisivel && sala instanceof SalaMestre && (sala.mostrarPv || (sala.vendoComo !== null && sala.olhos.includes(t.id))) : t.pvVisivel || sala.mestre)}
          <span class="pv" title="{t.pv.atual} de {t.pv.max} PV{t.temporarios ? ` e ${t.temporarios} temporários` : ''}">
            <span style:width="{Math.max(0, Math.min(100, (t.pv.atual / Math.max(t.pv.max, t.pv.atual + t.temporarios)) * 100))}%"></span>
            {#if t.temporarios}<span class="extras" style:width="{Math.min(100, (t.temporarios / Math.max(t.pv.max, t.pv.atual + t.temporarios)) * 100)}%"></span>{/if}
          </span>
        {/if}
        {#if t.condicoes.length}<span class="quantas" class:grave={t.condicoes.some((c) => explicacaoDe(c)?.urgente)} style:font-size="{10 / vista.zoom}px" aria-hidden="true">{t.condicoes.length}</span>{/if}
        {#if t.nome}
          <span class="nome" style:font-size="{Math.max(Math.min(px, lado * 1.5) * 0.2, 11 / vista.zoom)}px"
            >{t.nome}{@render condicoes(t)}</span
          >
        {:else if nomesNoToken(t).length}
          <span class="nome" style:font-size="{Math.max(Math.min(px, lado * 1.5) * 0.2, 11 / vista.zoom)}px">{@render condicoes(t)}</span>
        {/if}
      </button>
    {/each}
    {#if aoMudarEfeito}
      {#each ferramenta === 'efeito' ? sala.cena.efeitos : areaSolta ? sala.cena.efeitos.slice(-1).filter((e) => e.ritual) : [] as e (e.id)}
        {#each [false, true] as ponta (ponta)}
          <span
            class="alca de-efeito"
            data-efeito={e.id}
            data-ponta={ponta ? '' : undefined}
            title={ponta ? 'Puxe para girar ou mudar o alcance' : 'Arraste para mudar de lugar'}
            style:left="{ponta ? e.x2 : e.x}px"
            style:top="{ponta ? e.y2 : e.y}px"
            style:--cor={e.cor}
            style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
          ></span>
        {/each}
      {/each}
    {/if}
    {#if puxavel}
      {@const meio = (puxavel.tamanho * lado) / 2}
      <span
        class="alca"
        data-alca={puxavel.id}
        title="Puxe para mudar o tamanho"
        style:left="{puxavel.x + meio}px"
        style:top="{puxavel.y + meio / achatado}px"
        style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
      ></span>
    {/if}
    {#if comFacho}
      {@const p = noRumo(sala.cena.grade, comFacho, comFacho.fonte!.rumo, (comFacho.tamanho * lado) / 2 + Math.max(lado * 0.8, 34 / vista.zoom))}
      <span
        class="alca de-luz"
        data-facho={comFacho.id}
        title="Puxe para apontar a luz"
        style:left="{p.x}px"
        style:top="{p.y}px"
        style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
      ></span>
    {/if}
    {#if escolhido}
      {@const m = mapaNovo ?? escolhido}
      {#if mapaNovo || mapas.length > 1}<div class="mapa-novo" style:left="{m.x}px" style:top="{m.y}px" style:width="{m.largura}px" style:height="{m.altura}px" style:border-width="{2 / vista.zoom}px"></div>{/if}
      <span
        class="alca"
        data-alca="mapa"
        title="Puxe para mudar o tamanho do mapa"
        style:left="{m.x + m.largura}px"
        style:top="{m.y + m.altura}px"
        style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
      ></span>
    {/if}
    {#if sala.cena.clima}<Clima tipo={sala.cena.clima} largura={tamanho.largura} altura={tamanho.altura} {lado} />{/if}
    {#if sala.cena.nevoa.ligada}
      <div class="nevoa" class:do-mestre={sala.mestre && !comoJogador}><CamadaNevoa areas={sala.cena.nevoa.areas} {...tamanho} /></div>
    {/if}
    {#if visto}
      <div class="nevoa"><CamadaVisao vistas={visto} lembranca={sala.cena.lembrarVisto && !comoJogador ? lembranca : null} mapa={chaveDoMapa} {mapas} {...tamanho} /></div>
    {/if}
    {#if previa}
      <div class="nevoa previa"><CamadaVisao vistas={previa} lembranca={null} mapa={chaveDoMapa} {mapas} {...tamanho} /></div>
    {/if}
    {#if sala.mestre && !comoJogador && mostrarParedes && clarao.length}
      <svg class="marcacao luzes" aria-hidden="true" stroke-width={1.5 / vista.zoom}>
        {#each clarao as l (l.id)}
          <clipPath id="clarao-{l.id}"><path d={l.area} /></clipPath>
          <path d={l.d} clip-path="url(#clarao-{l.id})" />
        {/each}
        {#each sala.cena.luzes as l (l.id)}
          <circle class="chama" class:escolhida={l.id === luzEscolhida} cx={l.x} cy={l.y} r={(l.id === luzEscolhida ? 9 : 6) / vista.zoom} />
        {/each}
      </svg>
    {/if}
    {#if alcance}
      <svg class="marcacao raio-alcance" aria-hidden="true" stroke-width={2.5 / vista.zoom}><ellipse cx={alcance.token.x} cy={alcance.token.y} rx={alcance.raio} ry={alcance.raio / achatado} /></svg>
    {/if}
    {#if proposta}
      <svg class="marcacao paredes propostas" aria-hidden="true" stroke-width={4 / vista.zoom}>
        {#each proposta as p, i (i)}<line class:porta={p.passagem} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />{/each}
      </svg>
    {/if}
    {#if sala.mestre && !comoJogador && sala.cena.paredes.length}
      {#if mostrarParedes}
        <svg class="marcacao paredes" aria-hidden="true" stroke-width={3 / vista.zoom}>
          {#each sala.cena.paredes as p (p.id)}<line class:porta={p.porta} class:aberta={p.porta === 'aberta'} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} />{/each}
        </svg>
      {/if}
      {#each sala.cena.paredes.filter((p) => p.porta) as p (p.id)}
        {@const nome = p.porta === 'aberta' ? 'Fechar a porta' : 'Abrir a porta'}
        <button
          class="porta-mesa"
          class:aberta={p.porta === 'aberta'}
          class:inerte={ferramenta === 'parede' || ferramenta === 'luz'}
          data-porta={p.id}
          aria-label={nome}
          title={nome}
          style:left="{(p.x1 + p.x2) / 2}px"
          style:top="{(p.y1 + p.y2) / 2}px"
          style:transform="translate(-50%, -50%) scale({1 / vista.zoom})"
          onkeydown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            aoPorta?.(p.id)
          }}><Icone nome={p.porta === 'aberta' ? 'porta-aberta' : 'porta'} tamanho={16} /></button
        >
      {/each}
    {/if}
    {#if traco.length && ferramenta === 'pincel'}
      <svg class="marcacao pincel" aria-hidden="true">
        {#if pontaDoPincel}
          <path class="cheio" d={(partesDoTraco({ pontos: traco.length < 4 ? [...traco, ...traco] : traco, largura: pontaCasas ? lado : larguraPincel, ponta: pontaDoPincel }) ?? []).map((p) => linha(p) + 'Z').join('')} />
        {:else}<path d={linha(traco.length < 4 ? [...traco, ...traco] : traco)} stroke-width={larguraPincel} />{/if}
      </svg>
    {:else if traco.length && ferramenta === 'poligono'}
      <svg class="marcacao" aria-hidden="true" stroke-width={2 / vista.zoom}>
        <path d={linha(proximo ? [...traco, proximo.x, proximo.y] : traco)} />
        <circle cx={traco[0]} cy={traco[1]} r={7 / vista.zoom} />
      </svg>
    {/if}
    {#if sala.arrasto}
      <svg class="marcacao" aria-hidden="true" stroke-width={2 / vista.zoom}>{@render caminho(sala.arrasto)}</svg>
    {/if}
    {#each sala.reguas as { quem, nome, medida: r } (quem)}
      <svg class="marcacao de-outro" aria-hidden="true" stroke-width={2 / vista.zoom}>{@render caminho(r)}</svg>
      <output class="distancia de-outro" style:left="{r.ate.x}px" style:top="{r.ate.y}px" style:font-size="{14 / vista.zoom}px"
        >{nome && `${nome}: `}{medir(sala.cena, ...pontosDaMedida(r))}</output
      >
    {/each}
    {#if sala.mestre && !comoJogador}
      {@const p = sala.cena.pinos.find((q) => q.id === pinoAberto)}
      {#if p && p.avisar !== null}
        {@const raio = (p.avisar / sala.cena.grade.metros) * lado}
        <svg class="marcacao luzes" aria-hidden="true" stroke-width={1.5 / vista.zoom}><ellipse cx={p.x} cy={p.y} rx={raio} ry={raio / achatado} /></svg>
      {/if}
    {/if}
    {#each comoJogador ? sala.cena.pinos.filter((p) => p.visivel) : sala.cena.pinos as p, i (p.id)}
      <button
        class="pino"
        class:aberto={pinoAberto === p.id}
        class:so-mestre={sala.mestre && !p.visivel}
        data-pino={p.id}
        title={p.titulo}
        aria-label="Pino {i + 1}: {p.titulo || 'sem título'}"
        style:left="{p.x}px"
        style:top="{p.y}px"
        style:transform="translate(0, -100%) scale({1 / vista.zoom})"
        onkeydown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          aoAbrirPino?.(p.id)
        }}>{sala.mestre ? i + 1 : 'i'}</button
      >
    {/each}
    {#if medida && retangulo && ferramenta !== 'efeito' && ferramenta !== 'pino' && ferramenta !== 'apontar'}
      <svg class="marcacao" aria-hidden="true" stroke-width={2 / vista.zoom}>
        {#if luzLevada}
          {@const raio = (luzLevada.metros / sala.cena.grade.metros) * lado}
          <ellipse cx={medida.ate.x} cy={medida.ate.y} rx={raio} ry={raio / achatado} />
        {:else if ferramenta === 'luz'}
          {@const raio = noChao(sala.cena.grade, medida.de.x - medida.ate.x, medida.de.y - medida.ate.y)}
          <ellipse cx={medida.de.x} cy={medida.de.y} rx={raio} ry={raio / achatado} />
        {:else if ferramenta === 'circulo'}
          <circle cx={medida.de.x} cy={medida.de.y} r={Math.hypot(medida.de.x - medida.ate.x, medida.de.y - medida.ate.y)} />
        {:else if ferramenta === 'regua' || ferramenta === 'parede'}
          {@render caminho(medida)}
        {:else if cantos}
          <polygon points={cantos.map((p) => `${p.x},${p.y}`).join(' ')} />
        {:else}
          <rect x={retangulo.x} y={retangulo.y} width={retangulo.l} height={retangulo.a} />
        {/if}
      </svg>
    {/if}
    {#each sala.sinais as s (s.id)}
      <span class="sinal" style:--cor={corDeQuemAponta(s.nome, sala.pessoas)} style:left="{s.x}px" style:top="{s.y}px" style:transform="translate(-50%, -50%) scale({1 / vista.zoom})">
        <span class="onda"></span><span class="onda segunda"></span><span class="centro"></span><span class="quem">{s.nome}</span>
      </span>
    {/each}
    {#each sala.rolagens as r (r.id)}
      {#each tokensNaTela.filter((t) => r.tokens.includes(t.id) && aVista(t)) as t (t.id)}
        <span
          class="balao"
          class:critico={r.critico}
          class:na-frente={naFrente(t)}
          style:left="{t.x}px"
          style:top="{caixa(t).y}px"
          style:font-size="{16 / vista.zoom}px">{r.resultado}</span
        >
      {/each}
    {/each}
  </div>
  <Rastros {sala} {vista} />
  {#if rotulo}
    <output class="distancia propria" class:no-toque={noToque} bind:offsetWidth={rotuloLargura} bind:offsetHeight={rotuloAltura} style:left="{rotulo.x}px" style:top="{rotulo.y}px"
      >{#if noToque}{#each rotulo.texto.split(' · ') as parte, i (i)}<span>{parte}</span>{/each}{:else}{rotulo.texto}{/if}</output
    >
  {/if}
</div>

<style>
  .area {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: grab;
    /* O mapa é igual em todos os temas: a névoa tem a mesma cor dos pedaços cortados em pedacos.ts. */
    --bg: #0e1013;
    --bg-elevado: #161a1f;
    --bg-campo: #1d2228;
    --bg-hover: #242a31;
    --borda: #2b323a;
    --texto: #e8eaed;
    --texto-suave: #a3abb5;
    --destaque-forte: color-mix(in srgb, var(--destaque) 55%, #fff);
    --aviso: #eeb04a;
    --perigo: #ff6b6f;
    --sucesso: #5cc46f;
    color: var(--texto);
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
    pointer-events: none;
  }
  .fundo {
    max-width: none;
  }
  .grade {
    inset: 0;
    width: 100%;
    height: 100%;
  }
  video.fundo {
    object-fit: fill;
  }
  .animando {
    position: absolute;
    margin: 0;
    padding: 0.2em 0.6em;
    color: var(--texto-suave);
    background: var(--bg-elevado);
  }
  .recebendo {
    position: absolute;
    margin: 0;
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
  .token.da-vez::after {
    content: '';
    position: absolute;
    inset: calc(var(--traco) * -3);
    border: calc(var(--traco) * 1.5) solid var(--aviso);
    border-radius: 50%;
    pointer-events: none;
  }
  .aro {
    position: absolute;
    inset: calc(var(--traco) * -2.5);
    border: calc(var(--traco) * 2) solid var(--sucesso);
    border-radius: 50%;
    box-shadow:
      0 0 0 var(--traco) rgb(0 0 0 / 65%),
      0 0 calc(var(--traco) * 5) calc(var(--traco) * 2) var(--sucesso);
    pointer-events: none;
  }
  /* Quem é a vez também está no alcance: um aro por fora do outro. */
  .da-vez > .aro {
    inset: calc(var(--traco) * -5.5);
  }
  .marcacao.raio-alcance {
    fill: rgb(92 196 111 / 7%);
    stroke: var(--sucesso);
  }
  .token.sem-pv > :is(img, .letras),
  .token.sem-pv::before {
    filter: grayscale(1) brightness(0.6);
  }
  .mira {
    position: absolute;
    inset: -26%;
    fill: none;
    stroke: #fff;
    stroke-width: 4;
    pointer-events: none;
  }
  .mira .borda {
    stroke: rgb(0 0 0 / 70%);
    stroke-width: 9;
  }
  .x-sem-pv {
    position: absolute;
    inset: 12%;
    fill: none;
    stroke: var(--perigo);
    stroke-width: 3;
    stroke-linecap: round;
    pointer-events: none;
  }
  .brilho {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .brilho > :global(.camada) {
    position: absolute;
  }
  .brilho > :global(.camada > *) {
    display: block;
    width: 100%;
    max-width: none;
    height: 100%;
  }
  .alca.de-luz {
    border-radius: 50%;
    cursor: move;
    background: var(--aviso);
  }
  .alca.de-efeito {
    border-radius: 50%;
    cursor: move;
    background: var(--cor);
  }
  /* Telhado: abaixo do token escolhido, acima dos outros; quem está embaixo dele vê através. */
  .token.por-cima {
    z-index: 1;
    transition: opacity 0.25s;
  }
  .token.por-cima.aberto {
    opacity: 0.15;
    pointer-events: none;
  }
  .luzes > :is(circle, ellipse, path) {
    stroke: var(--aviso);
    fill: rgb(245 165 36 / 8%);
  }
  .luzes .chama {
    fill: var(--aviso);
  }
  .luzes .escolhida {
    stroke: var(--texto);
  }
  .token.na-mao {
    z-index: 3;
  }
  .paredes line {
    stroke: var(--destaque-forte);
  }
  .propostas {
    filter: drop-shadow(0 0 1px var(--bg)) drop-shadow(0 0 1px var(--bg));
  }
  .paredes line.porta {
    stroke: var(--aviso);
  }
  .paredes line.aberta {
    stroke-dasharray: 6 6;
  }
  .porta-mesa {
    position: absolute;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    min-height: 0;
    padding: 0;
    border: 1px solid var(--aviso);
    border-radius: 50%;
    background: var(--bg-elevado);
    color: var(--aviso);
    cursor: pointer;
  }
  .porta-mesa.aberta {
    border-style: dashed;
    opacity: 0.8;
  }
  .porta-mesa.inerte {
    pointer-events: none;
  }
  .pino {
    position: absolute;
    z-index: 3;
    transform-origin: 0 100%;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    min-height: 0;
    padding: 0;
    border: 2px solid var(--bg);
    border-radius: 50% 50% 50% 4px;
    background: var(--aviso);
    color: var(--bg);
    font-weight: 700;
    cursor: pointer;
  }
  .pino:hover {
    background: var(--aviso);
  }
  .pino.so-mestre {
    border-style: dashed;
    opacity: 0.85;
  }
  .pino.aberto {
    border-color: var(--texto);
  }
  /* Abaixo da névoa: o arrasto de um token coberto não pode mostrar onde ele está. */
  .marcacao.de-outro,
  .marcacao .curva {
    fill: currentColor;
  }
  .distancia.de-outro {
    z-index: 1;
  }
  .machucado {
    position: absolute;
    top: -4%;
    right: -4%;
    width: 34%;
    height: 34%;
    fill: var(--bg);
    pointer-events: none;
  }
  .machucado path {
    fill: var(--perigo);
  }
  .pincel path {
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.5;
  }
  .pincel .cheio {
    fill: var(--destaque-forte);
    stroke: none;
  }
  .efeitos :is(path, ellipse) {
    fill-opacity: 0.28;
  }
  /* Todas à vista em desenhos pequenos, até quatro por linha; os nomes aparecem ao passar o mouse, e no cartão do token. */
  .selos {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.15em;
    width: max-content;
    max-width: 4.6em;
    margin: 0.1em auto;
    font-size: 1.35em;
    line-height: 1;
  }
  .por-extenso {
    display: none;
    width: max-content;
    max-width: 16em;
    margin: 0 auto;
    white-space: normal;
    text-align: center;
    color: var(--aviso);
  }
  .por-extenso.grave {
    color: var(--perigo);
  }
  .token:focus-visible .por-extenso {
    display: block;
  }
  @media (hover: hover) {
    .token:hover .por-extenso {
      display: block;
    }
  }
  /* De longe não cabe desenho nenhum: fica só quantas são. */
  .quantas {
    display: none;
    position: absolute;
    bottom: -0.6em;
    left: 50%;
    min-width: 1.4em;
    transform: translateX(-50%);
    border-radius: 1em;
    background: var(--aviso);
    color: #14181c;
    font-weight: 700;
    line-height: 1.4;
    text-align: center;
    pointer-events: none;
  }
  .quantas.grave {
    background: #ff6b6b;
  }
  .de-longe .token:not(.selecionado, .da-vez, :hover, :focus-visible) > .quantas {
    display: block;
  }
  .sinal {
    position: absolute;
    z-index: 4;
    display: grid;
    place-items: center;
    width: 110px;
    height: 110px;
    pointer-events: none;
  }
  .onda {
    position: absolute;
    inset: 0;
    border: 6px solid var(--cor);
    border-radius: 50%;
    /* Contorno escuro: aparece também em mapa claro ou da mesma cor. */
    box-shadow:
      0 0 0 2px rgb(0 0 0 / 55%),
      inset 0 0 0 2px rgb(0 0 0 / 55%);
    animation: onda 1s ease-out 3 both;
  }
  .onda.segunda {
    animation-delay: 0.3s;
  }
  .centro {
    width: 18px;
    height: 18px;
    border: 4px solid var(--cor);
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 0 2px rgb(0 0 0 / 55%);
  }
  .quem {
    position: absolute;
    top: 100%;
    padding: 2px var(--space-2);
    border-radius: var(--raio-p);
    background: var(--bg-elevado);
    color: var(--texto);
    white-space: nowrap;
  }
  @keyframes onda {
    from {
      transform: scale(0.15);
      opacity: 1;
    }
    to {
      transform: scale(1);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .onda {
      animation: none;
    }
    .onda.segunda {
      display: none;
    }
  }
  @media (max-width: 700px) {
    /* No celular o mapa fica limpo: os nomes das condições só no token escolhido. */
    .token:not(.selecionado) .por-extenso {
      display: none;
    }
    .token:not(.selecionado) .resumo {
      display: inline;
    }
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
  /* Grade isométrica: a figura fica em pé e o que marca o chão (cor, vez, alcance, mira) acompanha a base dela. */
  .base,
  .em-pe.da-vez::after,
  .em-pe > .aro,
  .em-pe > .mira {
    --folga: 0px;
    position: absolute;
    inset: auto;
    left: calc(50% - var(--lado) / 2 - var(--folga));
    bottom: calc(var(--folga) * -1);
    width: calc(var(--lado) + var(--folga) * 2);
    height: calc(var(--lado) / var(--achatado) + var(--folga) * 2);
  }
  .base {
    border: var(--traco) solid var(--cor);
    border-radius: 50%;
    background: radial-gradient(closest-side, rgb(0 0 0 / 60%), rgb(0 0 0 / 25%));
    opacity: var(--opacidade);
    pointer-events: none;
  }
  /* Atrás das pernas da figura. */
  .base,
  .em-pe.da-vez::after,
  .em-pe > .aro {
    z-index: -1;
  }
  .em-pe {
    isolation: isolate;
  }
  .em-pe.da-vez::after {
    --folga: calc(var(--traco) * 3);
  }
  .em-pe > .aro {
    --folga: calc(var(--traco) * 2.5);
  }
  .em-pe.da-vez > .aro {
    --folga: calc(var(--traco) * 5.5);
  }
  .em-pe > .mira {
    --folga: calc(var(--lado) * 0.16);
  }
  .em-pe::before,
  .em-pe > :is(img, .letras) {
    position: absolute;
    inset: 0 0 var(--pe);
    height: calc(100% - var(--pe));
  }
  .em-pe > .letras {
    display: grid;
    place-items: center;
  }
  .em-pe.livre > img {
    object-position: bottom;
  }
  .em-pe > .pv {
    height: calc(var(--lado) * 0.12);
  }
  /* Vista de cima, a imagem gira e encolhe junto com o chão. */
  .deitado > img {
    position: absolute;
    top: 50%;
    left: 0;
    height: var(--lado);
    margin-top: calc(var(--lado) / -2);
    scale: 1 calc(1 / var(--achatado));
  }
  /* Os pés estão à vista: a névoa e o escuro lá atrás não cortam a cabeça da figura. */
  .token.na-frente,
  .balao.na-frente {
    z-index: 3;
  }
  .defesa {
    position: absolute;
    top: -6%;
    left: -6%;
    min-width: 1.6em;
    padding: 0.1em 0.3em;
    border: 1px solid var(--borda);
    border-radius: 0.3em 0.3em 0.8em 0.8em;
    background: var(--bg-elevado);
    color: var(--texto);
    font-weight: 700;
    pointer-events: none;
  }
  .pv {
    position: absolute;
    left: 5%;
    bottom: 0;
    width: 90%;
    height: 12%;
    display: flex;
    border-radius: 1em;
    overflow: hidden;
    background: rgb(14 16 19 / 85%);
    pointer-events: none;
  }
  .pv span {
    height: 100%;
    background: var(--pv);
  }
  .pv .extras {
    background: #3fa7d6;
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
  /* Camada própria: arrastar um token não redesenha centenas de traços. `transform` borraria no zoom. */
  .parado {
    will-change: opacity;
  }
  .nevoa > :global(.camada) {
    position: absolute;
    color: var(--bg);
  }
  .nevoa > :global(.camada:empty) {
    background: currentcolor;
  }
  .nevoa > :global(.camada > *) {
    display: block;
    width: 100%;
    max-width: none;
    height: 100%;
  }
  .nevoa.do-mestre {
    opacity: 0.55;
  }
  .nevoa.previa {
    opacity: 0.68;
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
  /* Fora do mapa e por cima dos botões: a distância de quem mede precisa estar sempre à vista. */
  .distancia.propria {
    z-index: 4;
    transform: none;
    font-size: 14px;
  }
  .distancia.no-toque {
    box-shadow: var(--sombra);
    font-size: 17px;
    font-weight: 700;
    line-height: 1.25;
    text-align: center;
  }
  .no-toque span {
    display: block;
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
  /* A do tamanho cresce para fora: num token pequeno na tela, ela cobriria o meio dele e arrastar mudaria o tamanho. */
  .alca[data-alca]::after {
    inset: -3px -14px -14px -3px;
  }
  .mapa-novo {
    position: absolute;
    z-index: 3;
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
  .de-longe .token:not(.selecionado, .da-vez, :hover, :focus-visible) > .nome {
    display: none;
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
