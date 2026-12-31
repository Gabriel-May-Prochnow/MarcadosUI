<script lang="ts" module>
  export type Painel = 'mapa' | 'token' | 'grade' | 'nevoa' | 'desenho' | 'efeito' | 'iniciativa' | 'imagem' | 'pino' | 'parede' | 'automatica'
</script>

<script lang="ts">
  // Controles do mestre: cenas e mapas, tokens, grade, névoa, desenho e o token selecionado.
  import { untrack } from 'svelte'
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import type { ItemBiblioteca } from '../lib/mesa/armazenamentoMesa'
  import VirarImagem from './VirarImagem.svelte'
  import { gradePelaMarcacao, LIMITE_AREAS, LIMITE_DESENHOS, LIMITE_EFEITOS, LIMITE_LUZES, dentroDoMapa, LETRAS_PINO, LIMITE_ACOES, LIMITE_PAREDES, LIMITE_PINOS, LIMITE_PONTOS, dimensoes, mapasDa, TOKEN_MAX, TOKEN_MIN, vaiInteiro, virarImagem, modeloDe, proximaCor, type Modelo, type Eixo, type Area, type Clima, type Efeito, type Retangulo, type Pino, type Token } from '../lib/mesa/cena'
  import { comMetros, metrosDoEfeito, NOMES_EFEITOS, type Forma } from '../lib/mesa/efeitos'
  import { comPorta, encostar, longeDaParede, luzPerto, paredePerto, salaEncostada, semParede, semRepetir, usarPorta as trocarPorta } from '../lib/mesa/visao'
  import { definirIniciativa, deJogador, faltamRolar, rodadasRestantes, tirarDaIniciativa, type ModoInimigos } from '../lib/mesa/iniciativa'
  import { ehMapaPronto } from '../lib/mesa/mapaPronto'
  import type { ChaveRecurso } from '../lib/esquema'
  import { expressaoValida } from '../lib/dados'
  import type { Ponta } from '../lib/mesa/pincel'
  import { FORMAS_NEVOA, PONTAS, type FormaNevoa, type PontaNevoa } from './nevoa'
  import { pastaDoTipo, SEM_TIPO, TIPOS_TOKEN, type TipoPasta, type TipoToken } from '../lib/mesa/biblioteca'
  import { salaNoPonto } from '../lib/mesa/salas'
  import type { Guardado, SalaMestre } from '../lib/mesa/sala.svelte'
  import { metrosValidos, rumoPara } from '../lib/mesa/luzes'
  import LuzDoToken from './LuzDoToken.svelte'
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import Condicoes from '../componentes/Condicoes.svelte'
  import CondicoesDoToken from './CondicoesDoToken.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Cores from './Cores.svelte'
  import TopoCartao from './TopoCartao.svelte'
  import NevoaAutomatica from './NevoaAutomatica.svelte'
  import PainelParedes, { type ModoParede } from './PainelParedes.svelte'
  import Anotacao from './Anotacao.svelte'
  import PrepararTeste from './jogo/PrepararTeste.svelte'
  import { acrescentarTeste, type TestePreparado } from '../lib/mesa/testesPreparados'
  import ListaBiblioteca from './ListaBiblioteca.svelte'
  import MapasDaCena from './MapasDaCena.svelte'
  import type { LugarDoMapa } from '../lib/mesa/mapas'
  import ListaCenas from './ListaCenas.svelte'
  import Organizar from './Organizar.svelte'
  import TamanhoToken from './TamanhoToken.svelte'
  import DanoArea from './DanoArea.svelte'
  import DanoCura from './DanoCura.svelte'
  import { ALCANCES, type AlcanceVisto } from '../lib/mesa/alcance'
  import { criaturaDaAmeaca, criaturaNova } from '../lib/mesa/ameacas'
  import { porTipo, soAtaques } from '../lib/mesa/criatura'
  import { ehIsometrica, losangoDe, noChao } from '../lib/mesa/chao'
  import AlcanceToken from './AlcanceToken.svelte'
  import CamposAcao from './CamposAcao.svelte'
  import AbasToken from './AbasToken.svelte'
  import AreaDeRitual from './AreaDeRitual.svelte'
  import Especiais from './Especiais.svelte'
  import AmeacaDoToken from './AmeacaDoToken.svelte'
  import { CORES } from './cores'

  interface Props {
    sala: SalaMestre
    painel: Painel | null
    selecionados: string[]
    alinhando: boolean
    cor: string
    tipoEfeito: Efeito['tipo']
    formaNevoa: FormaNevoa
    /** Largura do pincel, em quadrados. */
    pincel: number
    ponta: PontaNevoa
    /** Luz parada aberta no painel. */
    luz: string | null
    modoParede: ModoParede
    /** Quem está na mesa ou é dono de algum token. */
    jogadores: string[]
    verTela: () => void
    treinar: () => void
    /** Leva um teste pronto do pino ao painel Testes. */
    ajustarTeste: (t: TestePreparado) => void
    /** Troca o painel aberto. */
    abrirPainel: (p: Painel) => void
    sairDoTreino: () => void
    /** Pino aberto. */
    pino: string | null
    /** Mapa escolhido, entre os da cena. */
    mapa: string | null
    ver: (p: { x: number; y: number }) => void
    centro: () => { x: number; y: number }
    fechar: () => void
    /** Fecha o que estiver aberto e volta ao mapa, sem nada escolhido. */
    sair: () => void
    abrirFicha: (id: string) => void
    /** Alcance mostrado no mapa e quem ele pega. */
    alcance: AlcanceVisto | null
    verAlcance: (v: AlcanceVisto | null) => void
    alcancados: Token[]
    ocupado: boolean
    tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>
  }
  let {
    sala,
    painel,
    selecionados = $bindable(),
    alinhando = $bindable(),
    cor = $bindable(),
    tipoEfeito = $bindable(),
    formaNevoa = $bindable(),
    pincel = $bindable(),
    ponta = $bindable(),
    luz = $bindable(),
    pino = $bindable(),
    mapa = $bindable(),
    modoParede = $bindable(),
    jogadores,
    verTela,
    treinar,
    ajustarTeste,
    abrirPainel,
    sairDoTreino,
    ver,
    centro,
    fechar,
    sair,
    abrirFicha,
    alcance,
    verAlcance,
    alcancados,
    ocupado,
    tentar,
  }: Props = $props()

  /** Pino novo abre para escrever; os outros, para ler. */
  let editandoPino = $state(false)
  $effect(() => {
    void pino
    untrack(() => {
      editandoPino = !!pino && pino === pinoNovo
      if (!editandoPino) pinoNovo = null
    })
  })
  let pinoNovo: string | null = null
  function irAoPino(id: string) {
    const p = sala.cena.pinos.find((q) => q.id === id)
    if (!p) return
    pino = id
    ver(p)
  }

  const nomeDoPino = (p: Pino) => {
    const destino = sala.cenas.find((c) => c.id === p.cena)
    return p.titulo || (destino ? `Leva a ${destino.nome}` : 'Sem título')
  }

  /** Pinos postos sem querer: nada escrito, nem mostrados, nem ligados a nada. */
  const vazios = $derived(sala.cena.pinos.filter((p) => !p.titulo.trim() && !p.texto.trim() && !p.segredo.trim() && !p.imagem && !p.cena && !p.visivel && p.avisar === null))
  function apagarVazios() {
    const ids = vazios.map((p) => p.id)
    sala.alterar((c) => (c.pinos = c.pinos.filter((p) => !ids.includes(p.id))))
    avisar({ tipo: 'info', titulo: ids.length === 1 ? 'Pino vazio apagado' : `${ids.length} pinos vazios apagados`, texto: 'Use Desfazer para voltar.' })
  }

  /** O pino é uma escada ou porta: abre a cena dela, sozinho ou com o grupo todo. */
  function irParaCena(destino: string, comGrupo: boolean) {
    pino = null
    tentar('Não foi possível trocar de cena', async () => {
      if (!comGrupo) return sala.trocarCena(destino)
      const chegada = await sala.levarGrupo(destino)
      if (!chegada) return
      fechar()
      ver(chegada)
      avisar({ tipo: 'info', titulo: 'O grupo chegou', texto: 'Os jogadores já estão vendo esta cena.' })
    })
  }

  /** Jogadores marcados para passar pelo pino sem o resto do grupo. */
  let vaoPeloPino = $state<string[]>([])
  let escolhendoQuemVai = $state(false)
  $effect(() => {
    void pino
    escolhendoQuemVai = false
  })
  const nestaCena = $derived(sala.turmas.find((t) => t.cena === sala.cenaId)?.nomes ?? [])

  function levarAlguns(destino: string, nomes: string[]) {
    const cena = sala.cenas.find((c) => c.id === destino)?.nome
    tentar('Não foi possível dividir o grupo', async () => {
      await sala.mandarPara(nomes, destino)
      escolhendoQuemVai = false
      avisar({ tipo: 'info', titulo: `${nomes.join(', ')}: agora em ${cena}`, texto: 'Você continua nesta cena.' })
    })
  }

  let automatica = $state<NevoaAutomatica>()
  /** Tipo das próximas luzes paradas; null = em volta, quatro quadrados. */
  let tipoDaLuz = $state<string | null>(null)
  let modoNevoa = $state<'revelar' | 'cobrir'>('revelar')
  let quadradosMarcados = $state(3)
  const iso = $derived(ehIsometrica(sala.cena.grade))
  const casa = $derived(sala.cena.grade.tipo === 'hexagonal' ? 'hexágono' : iso ? 'losango' : 'quadrado')
  /** Largura de uma casa para cada ponto do lado dela. */
  const larga = $derived(iso ? losangoDe({ ...sala.cena.grade, tamanho: 1 }).largura : 1)

  /** Nomes para escolher o dono: quem está na mesa e quem já é dono de algum token. */
  const donos = $derived([...new Set([...sala.pessoas, ...sala.cena.tokens.flatMap((t) => t.dono ?? [])])].sort((a, b) => a.localeCompare(b, 'pt-BR')))
  const token = $derived(painel ? undefined : selecionados.length === 1 ? sala.cena.tokens.find((t) => t.id === selecionados[0]) : undefined)
  /** Parte aberta no cartão do token. Vai de um token para outro e volta ao começo quando o cartão fecha. */
  let abaToken = $state<'token' | 'condicoes'>('token')
  $effect(() => {
    if (!token) abaToken = 'token'
  })
  const grupo = $derived(sala.cena.tokens.filter((t) => selecionados.includes(t.id)))
  /** SAN, PE ou PD que alguma ficha da seleção tem. */
  const recursosDoGrupo = $derived(
    [...new Map(grupo.filter((t) => sala.podeMudarFicha(t)).flatMap((t) => sala.recursosDe(t)).map((r) => [r.chave, { chave: r.chave, rotulo: r.rotulo }])).values()],
  )
  const mudarRecurso = (ids: string[], soma: number, chave: ChaveRecurso) => (chave === 'pv' ? sala.somarPv(ids, soma) : sala.somarRecurso(ids, chave, soma))
  const fichasFora = $derived(sala.fichas.filter((f) => !sala.cena.tokens.some((t) => t.fichaId === f.id)))
  /** Sem PV e sem ficha: um personagem caído continua na ordem. */
  const caidos = $derived(sala.cena.tokens.filter((t) => t.pv && t.pv.atual <= 0 && !t.fichaId && sala.cena.iniciativa?.ordem.some((o) => o.id === t.id)).map((t) => t.id))
  const naOrdem = $derived(sala.cena.iniciativa?.ordem.flatMap((o) => sala.cena.tokens.find((t) => t.id === o.id) ?? []) ?? [])
  const surpreender = (quem: Token[]) => sala.alterar((c) => (c.iniciativa!.surpresos = quem.map((t) => t.id)))
  const foraDaIniciativa = $derived(sala.cena.tokens.filter((t) => !t.objeto && !sala.cena.iniciativa?.ordem.some((o) => o.id === t.id)))

  function mudarNevoa(area: Area) {
    if (sala.cena.nevoa.areas.length >= LIMITE_AREAS) {
      avisar({ tipo: 'erro', titulo: 'Névoa cheia', texto: 'Use "Cobrir tudo" para recomeçar.' })
      return
    }
    sala.alterar((c) => c.nevoa.areas.push(area))
  }

  /** Revela ou cobre a sala tocada: tudo até as paredes, portas e vãos estreitos em volta. */
  export function marcarSala(p: { x: number; y: number }) {
    const { mapa, grade, paredes } = sala.cena
    if (!mapa) return
    const pontos = salaNoPonto(p, paredes, dimensoes(sala.cena), grade.tamanho, LIMITE_PONTOS)
    if (pontos) mudarNevoa({ modo: modoNevoa, pontos })
  }

  export function marcarNevoa(pontos: number[], largura?: number, ponta?: Ponta) {
    mudarNevoa({ modo: modoNevoa, pontos, largura, ponta })
  }

  /** Retângulo marcado no mapa: névoa ou alinhamento da grade. */
  export function marcar(r: Retangulo, folga: number, cantos?: { x: number; y: number }[]) {
    if (painel === 'automatica') automatica?.tirar(r, folga)
    else if (cantos && painel === 'parede') {
      const pontas = cantos.map((p) => encostar(sala.cena.paredes, p, folga))
      novasParedes(pontas.map((a, i) => ({ x1: a.x, y1: a.y, x2: pontas[(i + 1) % 4].x, y2: pontas[(i + 1) % 4].y })).filter((s) => s.x1 !== s.x2 || s.y1 !== s.y2))
    } else if (cantos && painel === 'nevoa') {
      marcarNevoa(cantos.flatMap((p) => [Math.round(p.x), Math.round(p.y)]))
    } else if (painel === 'parede') {
      const { x1, y1, x2, y2 } = salaEncostada(sala.cena.paredes, { x1: r.x, y1: r.y, x2: r.x + r.l, y2: r.y + r.a }, folga)
      if (x1 === x2 || y1 === y2) return
      novasParedes([
        { x1, y1, x2, y2: y1 },
        { x1: x2, y1, x2, y2 },
        { x1: x2, y1: y2, x2: x1, y2 },
        { x1, y1: y2, x2: x1, y2: y1 },
      ])
    } else if (painel === 'nevoa') {
      mudarNevoa({ modo: modoNevoa, ...r })
    } else if (alinhando) {
      const grade = gradePelaMarcacao(r, quadradosMarcados, sala.cena.grade.tipo)
      if (!grade) {
        avisar({ tipo: 'erro', titulo: 'Marcação pequena demais', texto: 'Aproxime o mapa e marque de novo.' })
        return
      }
      sala.alterar((c) => Object.assign(c.grade, grade, { visivel: true }))
      alinhando = false
    }
  }

  export function desenhar(pontos: number[], largura: number) {
    if (sala.cena.desenhos.length >= LIMITE_DESENHOS) {
      avisar({ tipo: 'erro', titulo: 'Muitos desenhos', texto: 'Apague alguns para continuar.' })
      return
    }
    sala.alterar((c) => c.desenhos.push({ id: gerarCodigo(12), cor, largura, pontos, autor: null }))
  }

  /** Área com a conta do dano aberta no painel. */
  let areaDoDano = $state<string | null>(null)

  export function criarEfeito(forma: Forma) {
    areaDoDano = null
    if (sala.cena.efeitos.length >= LIMITE_EFEITOS) {
      avisar({ tipo: 'erro', titulo: 'Muitas áreas', texto: 'Apague algumas para continuar.' })
      return
    }
    sala.alterar((c) => c.efeitos.push({ id: gerarCodigo(12), cor, ...forma }))
  }

  /** Dois riscos mais perto que isto são os lados da mesma parede. */
  const grossura = $derived(sala.cena.grade.tamanho * 0.3)
  const novoId = () => gerarCodigo(12)

  function novasParedes(todas: { x1: number; y1: number; x2: number; y2: number }[]) {
    const lista = semRepetir(sala.cena.paredes, todas)
    if (!lista.length) return true
    if (sala.cena.paredes.length + lista.length + 2 > LIMITE_PAREDES) {
      avisar({ tipo: 'erro', titulo: 'Muitas paredes', texto: 'Apague algumas para continuar.' })
      return false
    }
    sala.alterar((c) => c.paredes.push(...lista.map((s) => ({ id: novoId(), ...s, porta: null }))))
    return true
  }

  export function marcarParede(de: { x: number; y: number }, ate: { x: number; y: number }, folga: number) {
    if (modoParede === 'luz') {
      const existente = luzPerto(sala.cena.luzes, de, folga)
      const livre = (p: { x: number; y: number }) => dentroDoMapa(sala.cena, ...(Object.values(longeDaParede(sala.cena.paredes, p, sala.cena.grade.tamanho * 0.12)) as [number, number]))
      if (existente) {
        // Clicar abre a luz no painel; arrastar leva para outro lugar.
        luz = existente.id
        if (Math.hypot(de.x - ate.x, de.y - ate.y) >= folga * 0.5) sala.alterar((c) => Object.assign(c.luzes.find((l) => l.id === existente.id)!, livre(ate)))
        return
      }
      if (sala.cena.luzes.length >= LIMITE_LUZES) return avisar({ tipo: 'erro', titulo: 'Muitas luzes', texto: 'Apague algumas para continuar.' })
      const { tamanho, metros } = sala.cena.grade
      const raio = noChao(sala.cena.grade, de.x - ate.x, de.y - ate.y)
      // Um clique só: a distância do tipo ou quatro quadrados.
      const id = novoId()
      const tipo = sala.tiposDeLuz.find((t) => t.id === tipoDaLuz)
      const jeito = tipo && { tipo: tipo.id, abertura: tipo.abertura, cor: tipo.cor, rumo: raio < folga ? 0 : rumoPara(sala.cena.grade, ate.x - de.x, ate.y - de.y) }
      sala.alterar((c) => c.luzes.push({ id, ...livre(de), metros: metrosValidos(raio < folga ? (tipo?.metros ?? metros * 4) : Math.round((raio / tamanho) * metros * 10) / 10), ...jeito }))
      luz = id
      return
    }
    if (modoParede === 'apagar') {
      const apagada = luzPerto(sala.cena.luzes, ate, folga)
      if (apagada) return sala.alterar((c) => (c.luzes = c.luzes.filter((l) => l.id !== apagada.id)))
      const alvo = paredePerto(sala.cena.paredes, ate, folga)
      if (alvo) sala.alterar((c) => (c.paredes = semParede(c.paredes, alvo.id)))
      return
    }
    if (Math.hypot(de.x - ate.x, de.y - ate.y) < folga) {
      // Sem arrastar: o clique em uma porta abre ou fecha, também com este painel aberto.
      const porta = sala.cena.paredes.filter((p) => p.porta).find((p) => Math.hypot((p.x1 + p.x2) / 2 - ate.x, (p.y1 + p.y2) / 2 - ate.y) <= folga * 1.6)
      if (porta) usarPorta(porta.id)
      return
    }
    if (modoParede === 'porta') {
      const s = { x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }
      const comEla = comPorta(sala.cena.paredes, s, folga * 1.5, novoId, grossura)
      if (comEla.length > LIMITE_PAREDES) return avisar({ tipo: 'erro', titulo: 'Muitas paredes', texto: 'Apague algumas para continuar.' })
      sala.alterar((c) => (c.paredes = comEla))
      return
    }
    const [a, b] = [encostar(sala.cena.paredes, de, folga), encostar(sala.cena.paredes, ate, folga)]
    novasParedes([{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }])
  }

  export function usarPorta(id: string) {
    sala.alterar((c) => (c.paredes = trocarPorta(c.paredes, id, novoId, grossura)))
  }

  export function criarPino(p: { x: number; y: number }) {
    if (sala.cena.pinos.length >= LIMITE_PINOS) {
      avisar({ tipo: 'erro', titulo: 'Muitos pinos', texto: 'Apague alguns para continuar.' })
      return
    }
    const id = gerarCodigo(12)
    sala.alterar((c) => c.pinos.push({ id, ...dentroDoMapa(c, p.x, p.y), titulo: '', texto: '', segredo: '', visivel: false, imagem: null, cena: null, avisar: null }))
    pinoNovo = pino = id
  }

  export function moverPino(id: string, x: number, y: number) {
    sala.alterar((c) => {
      const p = c.pinos.find((q) => q.id === id)
      if (p) Object.assign(p, dentroDoMapa(c, x, y))
    }, `pino-${id}`)
  }

  export function mudarToken(id: string, tamanho: number) {
    const t = sala.cena.tokens.find((x) => x.id === id)
    if (t && t.tamanho !== tamanho) sala.alterar(() => (t.tamanho = tamanho), 'tamanho')
  }

  let mapasDaCena = $state<MapasDaCena>()
  export const mudarMapa = (id: string, lugar: Partial<LugarDoMapa>) => mapasDaCena?.mudar(id, lugar)
  /** O próximo mapa entra ao lado dos que já estão na cena, em vez de no lugar deles; null = ainda não escolheu. */
  let juntarPedido = $state<boolean | null>(null)
  const juntar = $derived(!!sala.cena.mapa && (juntarPedido ?? sala.cena.mapas.length > 0))
  async function porMapa(item: ItemBiblioteca) {
    if (juntar) mapa = await sala.adicionarMapa(item)
    else await sala.usarMapa(item)
  }

  export function removerSelecionado() {
    const n = grupo.length
    if (!n) return
    sala.removerTokens(selecionados)
    selecionados = []
    avisar({ tipo: 'info', titulo: n === 1 ? 'Token removido' : `${n} tokens removidos`, texto: 'Use Desfazer para voltar.' })
  }

  export async function tirarTodos() {
    const n = sala.cena.tokens.length
    const oque = n === 1 ? 'o único token' : `os ${n} tokens`
    if (!(await confirmar(`Tirar ${oque} desta cena? As outras cenas, as fichas e os tokens guardados continuam como estão.`, { titulo: 'Tirar todos os tokens?', botao: 'Tirar todos', perigo: true }))) return
    sala.removerTokens(sala.cena.tokens.map((t) => t.id))
    selecionados = []
    avisar({ tipo: 'info', titulo: 'Mapa sem tokens', texto: 'Use Desfazer para voltar.' })
  }

  /** Esconde dos jogadores; se todos já estão escondidos, mostra. */
  export function esconderSelecionado() {
    const esconder = grupo.some((t) => !t.oculto)
    sala.alterar(() => grupo.forEach((t) => (t.oculto = esconder)))
  }

  export function virarSelecionado(eixo: Eixo) {
    const comImagem = grupo.filter((t) => t.imagem)
    if (comImagem.length) sala.alterar(() => comImagem.forEach((t) => virarImagem(t, eixo)))
  }

  export function duplicarSelecionado() {
    if (grupo.length) tentar('Não foi possível duplicar', async () => (selecionados = sala.duplicarTokens(selecionados)))
  }

  export function copiarSelecionado() {
    if (!grupo.length) return
    sala.copiarTokens(selecionados)
    avisar({ tipo: 'info', titulo: grupo.length === 1 ? 'Token copiado' : `${grupo.length} tokens copiados`, texto: 'Para colar, aqui ou em outra cena, use Ctrl+V ou o botão Token.' })
  }

  export function colar() {
    if (!sala.copiados.length) return
    fechar()
    const c = centro()
    tentar('Não foi possível colar', async () => (selecionados = await sala.colarTokens(c.x, c.y)))
  }

  /** Lista aberta na janela de organizar. */
  let organizando = $state<TipoPasta | null>(null)
  let vendoAmeacas = $state(false)
  /** `inicial`: já abre nesta criatura, para mudar e salvar. */
  let vendoCriaturas = $state.raw<{ inicial: Modelo | null } | null>(null)

  /** A criatura salva de onde o token veio; se não há, uma nova com o que ele tem. */
  function criaturaDoToken(t: Token) {
    const salva = sala.modelos.find((m) => m.id === t.criatura?.modelo)
    const token = modeloDe($state.snapshot(t) as Token)
    const nova = criaturaNova(t.cor)
    vendoCriaturas = { inicial: salva ?? { ...nova, ...token, id: 'nova', nome: t.nome.replace(/ \d{1,3}$/, ''), ameaca: null, pv: token.pv ?? nova.pv, criatura: { ...nova.criatura!, ...token.criatura } } }
  }
  /** Tamanho com que entram as próximas imagens abertas como token. */
  let ladoNovo = $state(1)
  let tipoNovo = $state<TipoToken>('')
  /** Rolar as ações dos tokens sem os jogadores verem. */
  let acaoSecreta = $state(false)

  const arredondar = (n: number, casas = 2) => Number(n.toFixed(casas))

  function arquivos(e: Event): File[] {
    const campo = e.currentTarget as HTMLInputElement
    const lista = [...(campo.files ?? [])]
    campo.value = ''
    return lista
  }
  const nomeDoArquivo = (f: File) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')

  function novoMapa(e: Event) {
    const lista = arquivos(e)
    tentar('Não foi possível usar este mapa', async () => {
      const pronto = lista.find((f) => ehMapaPronto(f.name))
      if (pronto) return mapaPronto(pronto)
      const itens: ItemBiblioteca[] = []
      for (const f of lista) itens.push(await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'mapa'))
      for (const item of juntar ? itens : itens.slice(-1)) await porMapa(item)
    })
  }

  async function mapaPronto(f: File) {
    const antes = juntar ? sala.cena.paredes.length : 0
    const { portas, luzes } = await sala.usarMapaPronto(await f.text(), nomeDoArquivo(f), juntar)
    const n = (quantos: number, um: string) => `${quantos} ${um}${quantos === 1 ? '' : 's'}`
    avisar({ tipo: 'info', titulo: 'Mapa pronto para usar', texto: `Vieram a grade, ${n(Math.max(0, sala.cena.paredes.length - antes - portas.length), 'parede')}, ${n(portas.length, 'porta')} e ${luzes.length === 1 ? '1 luz' : `${luzes.length} luzes`}. Em Paredes, escolha o que elas fazem.` }, 10_000)
  }

  function novasPistas(e: Event) {
    const lista = arquivos(e)
    tentar('Não foi possível abrir a imagem', async () => {
      for (const f of lista) {
        const { hash } = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'imagem')
        if (lista.length === 1) await sala.mostrarATodos(hash)
      }
    })
  }

  function usarMapa(hash: string) {
    const item = sala.biblioteca.find((b) => b.hash === hash)
    if (item) tentar('Não foi possível usar este mapa', () => porMapa(item))
  }

  function novasFiguras(e: Event) {
    const lista = arquivos(e)
    const lado = ladoNovo
    const sugerida = pastaDoTipo(tipoNovo)
    ladoNovo = 1
    fechar()
    tentar('Não foi possível adicionar o token', async () => {
      const c = centro()
      for (const [i, f] of lista.entries()) {
        const item = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'token', { sugerida, lado: lado === 1 ? undefined : lado })
        await sala.adicionarToken({ nome: nomeDoArquivo(f), imagem: item.hash }, c.x + i * lado * sala.cena.grade.tamanho, c.y)
      }
    })
  }

  /** Arquivos arrastados do computador: em cima de um token, trocam a figura dele; no mapa, viram tokens. Vídeo vira o mapa. */
  export function soltarArquivos(lista: File[], p: { x: number; y: number }, tokenId?: string) {
    tentar('Não foi possível usar o arquivo', async () => {
      let n = 0
      for (const f of lista) {
        if (ehMapaPronto(f.name)) await mapaPronto(f)
        else if (f.type.startsWith('video/')) await porMapa(await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'mapa'))
        else {
          const { hash } = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'token')
          if (tokenId && lista.length === 1) await sala.trocarFigura(tokenId, hash)
          else await sala.adicionarToken({ nome: nomeDoArquivo(f), imagem: hash }, p.x + n++ * sala.cena.grade.tamanho, p.y)
        }
      }
    })
  }

  function novaFigura(e: Event) {
    const [f] = arquivos(e)
    const id = token?.id
    if (f && id) tentar('Não foi possível trocar a imagem', async () => sala.trocarFigura(id, (await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'token')).hash))
  }

  function imagemDoPino(e: Event) {
    const [f] = arquivos(e)
    const id = pino
    if (f)
      tentar('Não foi possível abrir a imagem', async () => {
        const { hash } = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'imagem')
        sala.alterar((c) => {
          const p = c.pinos.find((q) => q.id === id)
          if (p) p.imagem = hash
        })
      })
  }

  /** Põe o token no meio da tela e fecha o painel, para já poder arrastar. */
  function por(acao: (x: number, y: number) => Promise<unknown>) {
    fechar()
    const c = centro()
    tentar('Não foi possível adicionar o token', () => acao(c.x, c.y))
  }

  function porToken(g: Guardado, x: number, y: number) {
    return g.modelo ? sala.usarModelo(g.modelo, x, y) : sala.adicionarToken({ nome: g.nome, imagem: g.id }, x, y)
  }

  /** O painel continua aberto: cada clique em um modelo põe mais um. */
  function porGuardado(g: Guardado, p: { x: number; y: number }) {
    tentar('Não foi possível adicionar o token', () => porToken(g, p.x, p.y))
  }

  /** Token arrastado da lista até o mapa. */
  export function soltarGuardado(id: string, p: { x: number; y: number }) {
    const g = sala.guardados('token').find((i) => i.id === id)
    if (g) porGuardado(g, p)
  }

  function guardarModelo(id: string) {
    tentar('Não foi possível guardar o modelo', async () => {
      await sala.guardarModelo(id)
      avisar({ tipo: 'info', titulo: 'Modelo guardado', texto: 'Para usar de novo, em qualquer cena, abra o botão Token.' })
    })
  }

  function todasAsFichas() {
    const lista = [...fichasFora]
    por(async (x, y) => {
      for (const f of lista) await sala.adicionarFicha(f, x, y)
    })
  }

  async function tokenSemImagem() {
    fechar()
    const nome = (await perguntar('Nome do token', '', { botao: 'Adicionar' }))?.trim()
    if (nome) por((x, y) => sala.adicionarToken({ nome }, x, y))
  }

  async function novaCena() {
    const nome = (await perguntar('Nome da cena', `Cena ${sala.cenas.length + 1}`, { botao: 'Criar' }))?.trim()
    if (nome) tentar('Não foi possível criar a cena', () => sala.criarCena(nome))
  }

  async function duplicarCena() {
    const atual = sala.cenas.find((c) => c.id === sala.cenaId)
    const nome = (await perguntar('Nome da cópia', `${atual?.nome ?? 'Cena'} (cópia)`, { botao: 'Duplicar' }))?.trim()
    if (nome) tentar('Não foi possível duplicar a cena', () => sala.duplicarCena(nome))
  }

  async function renomearCena() {
    const atual = sala.cenas.find((c) => c.id === sala.cenaId)
    const nome = (await perguntar('Novo nome da cena', atual?.nome))?.trim()
    if (nome && atual) tentar('Não foi possível renomear', () => sala.renomearCena(atual.id, nome))
  }

  async function apagarCena() {
    const atual = sala.cenas.find((c) => c.id === sala.cenaId)
    if (!atual || !(await confirmar(`Apagar a cena "${atual.nome}"? O mapa e as figuras continuam na biblioteca.${sala.preparando ? '' : ' Os jogadores que estão nela vão para outra cena.'}`, { botao: 'Apagar', perigo: true }))) return
    tentar('Não foi possível apagar a cena', () => sala.apagarCena(atual.id))
  }

  function acharGrade() {
    tentar('Não foi possível ler o mapa', async () => {
      if (await sala.acharGradeDoMapa()) avisar({ tipo: 'info', titulo: 'Grade encontrada', texto: 'Se não casou direito, use Desfazer e alinhe à mão.' })
      else avisar({ tipo: 'info', titulo: 'Não achei uma grade clara neste mapa', texto: 'Use "Alinhar à mão".' })
    })
  }

  export function baixarCopia() {
    tentar('Não foi possível baixar a cópia', async () => {
      const url = URL.createObjectURL(await sala.copiaDeSeguranca())
      const a = document.createElement('a')
      a.href = url
      a.download = `mesa-${new Date().toISOString().slice(0, 10)}.mesa`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      await sala.anotarCopia(true)
    })
  }

  function abrirCopia(e: Event) {
    const [f] = arquivos(e)
    if (f)
      tentar('Não foi possível abrir a cópia', async () => {
        const n = await sala.abrirCopia(f)
        avisar({ tipo: 'info', titulo: 'Cópia aberta', texto: `${n} ${n === 1 ? 'cena acrescentada' : 'cenas acrescentadas'}. As que já estavam aqui continuam.` })
      })
  }

  function numero(e: Event, min: number, max: number, usar: (n: number) => void) {
    const campo = e.currentTarget as HTMLInputElement
    const n = campo.valueAsNumber
    recusado = !(Number.isFinite(n) && n >= min && n <= max)
    if (recusado) return
    aceito = campo.value
    usar(n)
  }
  // Campo apagado ou com número fora do limite: ao sair dele, volta o último que valeu.
  let aceito = ''
  let recusado = false
  const campoNumerico = (e: FocusEvent) => (e.target instanceof HTMLInputElement && e.target.type === 'number' ? e.target : null)
  function entrarNoCampo(e: FocusEvent) {
    aceito = campoNumerico(e)?.value ?? ''
    recusado = false
  }
  function sairDoCampo(e: FocusEvent) {
    const campo = campoNumerico(e)
    if (campo && recusado) campo.value = aceito
    recusado = false
  }
  const inteiro = (e: Event, min: number, max: number, usar: (n: number) => void) => numero(e, min, max, (n) => usar(Math.trunc(n)))
</script>

<svelte:document onfocusin={entrarNoCampo} onfocusout={sairDoCampo} />

{#snippet cores()}<Cores {cor} usar={(c) => (cor = c)} />{/snippet}

{#if token}
  <section class="painel cartao-mesa largo" aria-label="Token selecionado">
    <TopoCartao titulo={token.nome || 'Token'} fechar={sair} />
    <AbasToken bind:aba={abaToken} quantas={token.condicoes.length} />
    {#if abaToken === 'condicoes'}
      {#key token.id}<CondicoesDoToken
          ativas={token.condicoes}
          rodadas={(chave) => rodadasRestantes(sala.cena.iniciativa, token, chave)}
          mudar={sala.podeMudarFicha(token) ? (chave, ligar, rodadas) => void sala.mudarCondicao([token.id], chave, ligar, rodadas) : undefined}
        />{/key}
      {#if token.fichaId}<p class="fraco">{sala.podeMudarFicha(token) ? 'O que você muda aqui muda também na ficha.' : 'As condições vêm da ficha. O dono não liberou edição pelo mestre.'}</p>{/if}
    {:else}
      <label>
        Nome
        <input
          value={token.nome}
          maxlength="60"
          oninput={(e) => {
            const nome = e.currentTarget.value
            sala.alterar(() => (token.nome = nome), 'nome')
          }}
        />
      </label>
      {#if token.pv}
        <div class="linha">
          <label>
            PV
            <input
              type="number"
              value={token.pv.atual}
              readonly={!sala.podeMudarFicha(token)}
              onchange={(e) => inteiro(e, -9999, 9999, (n) => sala.mudarPv(token.id, n))}
            />
          </label>
          <label>
            Máximo
            <input
              type="number"
              min="1"
              value={token.pv.max}
              readonly={!!token.fichaId}
              oninput={(e) => inteiro(e, 1, 9999, (n) => sala.alterar(() => (token.pv!.max = n), 'pv-max'))}
            />
          </label>
          <label title="O dano gasta estes primeiro">
            Extras
            <input
              type="number"
              min="0"
              value={token.temporarios}
              aria-label="PV temporários"
              readonly={!sala.podeMudarFicha(token)}
              onchange={(e) => inteiro(e, 0, 9999, (n) => void sala.mudarTemporarios(token.id, n))}
            />
          </label>
        </div>
        {#if sala.podeMudarFicha(token)}{#key token.id}<DanoCura
            recursos={sala.recursosDe(token).map((r) => ({ ...r, valores: `${r.atual}/${r.max}` }))}
            aplicar={(n, chave) => mudarRecurso([token.id], n, chave)}
          />{/key}{/if}
        {#if sala.mostrarPv || sala.mostrarMachucado}
          <label class="opcao">
            <input
              type="checkbox"
              checked={token.pvVisivel}
              onchange={(e) => {
                const v = e.currentTarget.checked
                sala.alterar(() => (token.pvVisivel = v))
              }}
            /> {sala.mostrarPv ? 'Jogadores veem estes PV' : 'Jogadores veem se está machucado'}
          </label>
        {/if}
        {#if !sala.mostrarPv}
          <p class="fraco">Os números dos PV são só para você.</p>
        {/if}
      {:else}
        <button onclick={() => sala.alterar(() => (token.pv = { atual: 10, max: 10 }))}>Adicionar PV</button>
      {/if}
      {#if !token.objeto}<AlcanceToken token={token.id} visto={alcance} ver={verAlcance} alvos={alcancados} />{/if}
      {#if token.acoes.length || token.ameaca || token.criatura}
        <div class="acoes">
          {#each porTipo(token.acoes) as g (g.chave)}
            {#if !soAtaques(token.acoes)}<strong class="tipo-acao">{g.nome}</strong>{/if}
            {#each g.acoes as a (a.id)}
            {#if !a.teste && !expressaoValida(a.dano)}<strong>{a.nome || 'Ação'}</strong>{/if}
            <div class="linha">
              {#if a.teste}
                <button onclick={() => sala.rolarAcao(token, a, 'teste', acaoSecreta)} title="{a.teste.dados}d20 {a.teste.bonus < 0 ? '' : '+'}{a.teste.bonus}">{a.nome || 'Ação'}</button>
              {/if}
              {#if expressaoValida(a.dano)}
                <button onclick={() => sala.rolarAcao(token, a, 'dano', acaoSecreta)}>{a.teste ? a.dano : `${a.nome || 'Ação'} ${a.dano}`}</button>
              {/if}
              {#if a.alcance && !token.objeto}
                {@const vendo = alcance?.ataque?.id === a.id}
                {@const chave = a.alcance}
                <button class="botao-icone ver-alcance" aria-pressed={vendo} onclick={() => verAlcance(vendo ? null : { token: token.id, chave, ataque: { id: a.id, nome: a.nome } })} aria-label="Ver o alcance: {a.nome}" title="Ver o alcance no mapa ({ALCANCES.find((x) => x.chave === chave)!.nome.toLowerCase()})"><Icone nome="alcance" /></button>
              {/if}
            </div>
            {#if a.texto}<p class="fraco texto-acao">{a.texto}</p>{/if}
            {/each}
          {/each}
          <label class="opcao"><input type="checkbox" bind:checked={acaoSecreta} /> Só eu vejo o resultado</label>
        </div>
      {/if}
      {#if sala.presencaDe(token)}<button onclick={() => sala.prepararPresenca([token.id])} disabled={sala.preparando} title={sala.preparando ? 'Os jogadores não estão nesta cena' : 'Os jogadores fazem o teste de Presença Perturbadora'}>Pedir teste de presença (DT {sala.presencaDe(token)!.dt})</button>{/if}
      {#if token.ameaca}<Especiais mestre={sala} {token} />{/if}
      {#if token.ameaca || token.criatura}<AmeacaDoToken {token} rolar={(nome, teste) => sala.rolarAcao(token, { id: 'teste', nome, teste, dano: '', alcance: null }, 'teste', acaoSecreta)} />{/if}
      {#if !token.fichaId}
        <label>
          Defesa, só para você
          <input
            type="number"
            min="0"
            max="999"
            placeholder="Aparece na iniciativa"
            value={token.defesa}
            oninput={(e) => {
              const n = e.currentTarget.valueAsNumber
              sala.alterar(() => (token.defesa = n >= 0 ? Math.min(999, Math.floor(n)) : null), 'defesa')
            }}
          />
        </label>
      {/if}
      {#if token.fichaId}
        {#if !sala.podeMudarFicha(token)}<p>{sala.recursosDe(token).map((r) => `${r.rotulo} ${r.atual}/${r.max}`).join(' · ')}</p>{/if}
        {#if sala.resumoDaFicha(token)}<p>{sala.resumoDaFicha(token)}</p>{/if}
        <p class="fraco">
          {sala.podeMudarFicha(token) ? 'O que você muda aqui muda também na ficha.' : 'PV e condições vêm da ficha. O dono não liberou edição pelo mestre.'}
          </p>
        {@const id = token.fichaId}
        <button onclick={() => abrirFicha(id)}>Abrir a ficha ao lado</button>
        {#if sala.fichas.some((f) => f.id === id && f.tema)}
          {#if sala.musicas.tema?.ficha === id}
            <button onclick={() => sala.musicas.pararTema()}>Parar o tema</button>
          {:else}
            <button onclick={() => sala.musicas.tocarTema(id)}>Tocar o tema para todos</button>
          {/if}
        {/if}
      {/if}
      {#if token.jogadorMove && token.soDono}
        <label>
          Dono
          <select
            value={token.dono ?? ''}
            onchange={(e) => {
              const v = e.currentTarget.value
              sala.alterar(() => (token.dono = v || null))
            }}
          >
            <option value="">{token.fichaId ? `Dono da ficha${sala.donoDaFicha(token) ? ` (${sala.donoDaFicha(token)})` : ''}` : 'Ninguém ainda'}</option>
            {#each donos as nome (nome)}<option value={nome}>{nome}</option>{/each}
          </select>
        </label>
        {#if token.fichaId}
          <p class="fraco">O dono da ficha move se entrou no site com a conta dele. Se não, escolha o nome dele aqui.</p>
        {:else if !donos.length}
          <p class="fraco">Os nomes aparecem quando os jogadores entram na mesa.</p>
        {/if}
      {/if}
      {#if sala.cena.visaoLigada}
        <label>
          Enxerga até, em metros
          <input
            type="number"
            min="0"
            step="any"
            placeholder={sala.cena.escuro ? 'Só com luz' : 'Sem limite'}
            value={token.alcance}
            oninput={(e) => {
              const n = e.currentTarget.valueAsNumber
              sala.alterar(() => (token.alcance = Number.isFinite(n) ? Math.max(0, Math.min(100_000, n)) : null), 'alcance')
            }}
          />
        </label>
      {/if}
      {#key token.id}<LuzDoToken {sala} {token} />{/key}
      <label class="opcao">
        <input
          type="checkbox"
          checked={token.oculto}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar(() => (token.oculto = v))
          }}
        /> Escondido dos jogadores
      </label>
      <details>
        <summary>Mais opções</summary>
        <div class="mais">
          <label>
            Quem pode mover
            <select
              value={!token.jogadorMove ? 'mestre' : token.soDono ? 'dono' : 'todos'}
              onchange={(e) => {
                const v = e.currentTarget.value
                sala.alterar(() => Object.assign(token, { jogadorMove: v !== 'mestre', soDono: v !== 'todos' }))
              }}
            >
              <option value="dono">Só o dono</option>
              <option value="todos">Todos os jogadores</option>
              <option value="mestre">Só o mestre</option>
            </select>
          </label>
          <label>
            Tamanho, em quadrados
            <input
              type="number"
              min={TOKEN_MIN}
              max={TOKEN_MAX}
              step="any"
              value={token.tamanho}
              oninput={(e) => numero(e, TOKEN_MIN, TOKEN_MAX, (n) => sala.alterar(() => (token.tamanho = n), 'tamanho'))}
            />
          </label>
          <label>
            Opacidade: {Math.round(token.opacidade * 100)}%
            <input type="range" min="0.1" max="1" step="0.05" value={token.opacidade} oninput={(e) => numero(e, 0.1, 1, (n) => sala.alterar(() => (token.opacidade = n), 'opacidade'))} />
          </label>
          <label class="arquivo">
            <Icone nome="imagem" tamanho={16} /> {token.imagem ? 'Trocar imagem' : 'Adicionar imagem'}
            <input class="sr-only" type="file" accept="image/*" onchange={novaFigura} disabled={ocupado} aria-label="Escolher a imagem do token" />
          </label>
          {#if token.imagem}
            <label class="opcao">
              <input
                type="checkbox"
                checked={token.formato === 'circulo'}
                onchange={(e) => {
                  const v = e.currentTarget.checked
                  sala.alterar(() => Object.assign(token, { formato: v ? 'circulo' : 'livre', formatoEscolhido: true }))
                }}
              /> {iso ? 'Imagem recortada em círculo' : 'Bolinha colorida embaixo da imagem'}
            </label>
          {/if}
          <label class="opcao">
            <input
              type="checkbox"
              checked={token.fixo}
              onchange={(e) => {
                const v = e.currentTarget.checked
                sala.alterar(() => (token.fixo = v))
              }}
            /> Preso no lugar
          </label>
          <label class="opcao">
            <input
              type="checkbox"
              checked={token.objeto}
              onchange={(e) => {
                const v = e.currentTarget.checked
                sala.alterar(() => Object.assign(token, { objeto: v, porCima: false }))
              }}
            /> {iso ? 'Objeto do cenário' : 'Objeto do cenário, embaixo dos outros'}
          </label>
          {#if iso && !token.porCima}
            <label class="opcao">
              <input
                type="checkbox"
                checked={token.deitado}
                onchange={(e) => {
                  const v = e.currentTarget.checked
                  sala.alterar(() => (token.deitado = v))
                }}
              /> Deitado no chão, em vez de em pé
            </label>
          {/if}
          {#if token.objeto}
            <label class="opcao">
              <input
                type="checkbox"
                checked={token.porCima}
                onchange={(e) => {
                  const v = e.currentTarget.checked
                  sala.alterar(() => (token.porCima = v))
                }}
              /> Telhado: cobre os outros e some quando alguém entra
            </label>
          {/if}
          <label>
            Acompanha
            <select
              value={token.presoA ?? ''}
              onchange={(e) => {
                const v = e.currentTarget.value
                sala.alterar(() => (token.presoA = v || null))
              }}
            >
              <option value="">Ninguém</option>
              {#each sala.cena.tokens.filter((t) => t.id !== token.id) as t (t.id)}<option value={t.id}>{t.nome || 'Token sem nome'}</option>{/each}
            </select>
          </label>
          <label class="opcao">
            <input
              type="checkbox"
              checked={!!token.aura}
              onchange={(e) => {
                const v = e.currentTarget.checked
                sala.alterar(() => (token.aura = v ? { metros: 3, cor: CORES[3] } : null))
              }}
            /> Aura em volta
          </label>
          {#if token.aura}
            {@const aura = token.aura}
            <label>
              Alcance da aura, em metros
              <input type="number" min="0.1" step="any" value={aura.metros} oninput={(e) => numero(e, 0.1, 10_000, (n) => sala.alterar(() => (aura.metros = n), 'aura'))} />
            </label>
            <Cores cor={aura.cor} usar={(c) => sala.alterar(() => (aura.cor = c))} />
          {/if}
          {#if token.imagem}
            <label>
              Girar a imagem: {Math.round(token.angulo)}°
              <input type="range" min="0" max="360" step="15" value={token.angulo} oninput={(e) => numero(e, 0, 360, (n) => sala.alterar(() => (token.angulo = n % 360), 'angulo'))} />
            </label>
          {/if}
          {#if token.formato === 'circulo' || !token.imagem}
            <span class="fraco">Cor do token</span>
            <Cores cor={token.cor} usar={(c) => sala.alterar(() => (token.cor = c))} />
          {/if}
          <strong>Ações</strong>
          {#each token.acoes as a (a.id)}
            <CamposAcao acao={a} mudar={(f, digitando) => sala.alterar(f, digitando ? `acao-${a.id}` : undefined)} apagar={() => sala.alterar(() => (token.acoes = token.acoes.filter((x) => x.id !== a.id)))} />
          {/each}
          <button
            disabled={token.acoes.length >= LIMITE_ACOES}
            onclick={() => sala.alterar(() => token.acoes.push({ id: gerarCodigo(12), nome: '', teste: { dados: 1, bonus: 0 }, dano: '', alcance: null }))}>Adicionar ação</button
          >
          {#if !token.fichaId && !token.objeto}<button onclick={() => criaturaDoToken(token)}>{token.criatura ? 'Mudar a criatura' : 'Salvar em Minhas criaturas'}</button>{/if}
          {#if !token.criatura}<button onclick={() => guardarModelo(token.id)} disabled={ocupado}>Guardar como modelo</button>{/if}
          <button onclick={copiarSelecionado}>Copiar para outra cena</button>
        </div>
      </details>
      {#if token.imagem}<VirarImagem virar={virarSelecionado} />{/if}
      <div class="linha">
        <button onclick={duplicarSelecionado}><Icone nome="copiar" tamanho={14} /> Duplicar</button>
        <button class="botao-perigo" onclick={removerSelecionado}><Icone nome="lixeira" tamanho={14} /> Remover</button>
      </div>
    {/if}
  </section>
{:else if !painel && grupo.length > 1}
  <section class="painel cartao-mesa largo" aria-label="Tokens selecionados">
    <TopoCartao titulo="{grupo.length} tokens" fechar={sair} />
    <div class="linha">
      <button onclick={() => sala.alterar(() => grupo.forEach((t) => (t.oculto = true)))} disabled={grupo.every((t) => t.oculto)}>Esconder</button>
      <button onclick={() => sala.alterar(() => grupo.forEach((t) => (t.oculto = false)))} disabled={!grupo.some((t) => t.oculto)}>Mostrar</button>
    </div>
    {#if grupo.some((t) => t.pv && sala.podeMudarFicha(t))}
      {#key selecionados.join()}<DanoCura rotulo="PV para todos" recursos={recursosDoGrupo} aplicar={(n, chave) => mudarRecurso(selecionados, n, chave)} />{/key}
    {/if}
    {#if grupo.some((t) => sala.podeMudarFicha(t))}
      <Condicoes
        ativas={grupo[0].condicoes.filter((chave) => grupo.every((t) => t.condicoes.includes(chave)))}
        rodadas={() => null}
        mudar={(chave, ligar, rodadas) => sala.mudarCondicao(selecionados, chave, ligar, rodadas)}
      />
    {/if}
    <button onclick={() => sala.porNaOrdem(grupo.map((t) => t.id))}>Adicionar à iniciativa</button>
    <button onclick={copiarSelecionado}>Copiar para outra cena</button>
    {#if grupo.some((t) => t.imagem)}<VirarImagem virar={virarSelecionado} />{/if}
    <div class="linha">
      <button onclick={duplicarSelecionado}><Icone nome="copiar" tamanho={14} /> Duplicar</button>
      <button class="botao-perigo" onclick={removerSelecionado}><Icone nome="lixeira" tamanho={14} /> Remover</button>
    </div>
  </section>
{:else if painel === 'mapa'}
  <section class="painel cartao-mesa largo" aria-label="Mapa">
    <TopoCartao titulo="Mapa" fechar={sair} />
    <ListaCenas
      {sala}
      {ocupado}
      {tentar}
      abrir={(id) => {
        selecionados = []
        tentar('Não foi possível trocar de cena', () => sala.trocarCena(id))
      }}
    />
    <button class="organizar" onclick={() => (organizando = 'cena')}><Icone nome="dossie" tamanho={16} /> Organizar cenas e mapas</button>
    <p class="fraco">Ao trocar de cena, só você vê. Os jogadores mudam quando você mostrar a cena a eles.</p>
    <div class="linha quebra">
      <button onclick={novaCena} disabled={ocupado}>Nova</button>
      <button onclick={duplicarCena} disabled={ocupado}>Duplicar</button>
      <button onclick={renomearCena} disabled={ocupado}>Renomear</button>
      <button class="botao-perigo" onclick={apagarCena} disabled={ocupado || sala.cenas.length < 2}>Apagar</button>
    </div>
    <MapasDaCena bind:this={mapasDaCena} {sala} bind:escolhido={mapa} />
    {#if sala.cena.mapa}
      <div class="linha quebra" role="group" aria-label="O que o próximo mapa faz">
        <button aria-pressed={!juntar} onclick={() => (juntarPedido = false)}>Trocar {sala.cena.mapas.length ? 'os mapas' : 'o mapa'}</button>
        <button aria-pressed={juntar} onclick={() => (juntarPedido = true)}>Adicionar ao lado</button>
      </div>
    {/if}
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> {juntar ? 'Abrir mais um mapa' : 'Abrir imagem do mapa'}
      <input class="sr-only" type="file" accept="image/*,video/mp4,video/webm,.dd2vtt,.uvtt,.df2vtt" multiple onchange={novoMapa} disabled={ocupado} aria-label="Escolher a imagem do mapa" />
    </label>
    <p class="fraco">Também serve mapa animado (GIF, ou vídeo MP4 e WebM, até 100 MB; o vídeo pesa bem menos na internet) e o arquivo do Dungeondraft (.dd2vtt), que já traz grade, paredes, portas e luzes.</p>
    {#if sala.preparandoMapa}<p class="fraco" role="status">Preparando uma versão mais leve do mapa animado, para chegar rápido aos jogadores…</p>{/if}
    {#if sala.guardados('mapa').length}
      <h3>Mapas guardados</h3>
      <ListaBiblioteca {sala} tipo="mapa" {ocupado} {tentar} usar={(g) => usarMapa(g.id)} />
    {/if}
    <label>
      Clima
      <select
        value={sala.cena.clima ?? ''}
        onchange={(e) => {
          const v = (e.currentTarget.value || null) as Clima | null
          sala.alterar((c) => (c.clima = v))
        }}
      >
        <option value="">Nenhum</option>
        <option value="chuva">Chuva</option>
        <option value="neve">Neve</option>
        <option value="neblina">Neblina</option>
        <option value="cinzas">Cinzas</option>
      </select>
    </label>
    <details>
      <summary>Cópia de segurança</summary>
      <p class="fraco">Os mapas e tokens ficam só neste aparelho. A cópia leva tudo para outro.</p>
      <div class="linha">
        <button onclick={baixarCopia} disabled={ocupado}><Icone nome="baixar" tamanho={14} /> Baixar</button>
        <label class="arquivo">
          <Icone nome="subir" tamanho={14} /> Abrir
          <input class="sr-only" type="file" onchange={abrirCopia} disabled={ocupado} aria-label="Abrir cópia da mesa" />
        </label>
      </div>
    </details>
  </section>
{:else if painel === 'token'}
  <section class="painel cartao-mesa largo" aria-label="Adicionar token">
    <TopoCartao titulo="Token" fechar={sair} />
    {#if fichasFora.length}
      <h3>Fichas da campanha</h3>
      {#each fichasFora as f (f.id)}
        <button class="ficha" onclick={() => por((x, y) => sala.adicionarFicha(f, x, y))} disabled={ocupado}>
          <span>{f.nome}</span> <small>{f.pv.atual}/{f.pv.max} PV</small>
        </button>
      {/each}
      {#if fichasFora.length > 1}
        <button onclick={todasAsFichas} disabled={ocupado}>Adicionar todas ({fichasFora.length})</button>
      {/if}
      <h3>Outros tokens</h3>
    {/if}
    <button class="organizar" onclick={() => (vendoAmeacas = true)}><Icone nome="livro" tamanho={16} /> Ameaças dos livros</button>
    <button class="organizar" onclick={() => (vendoCriaturas = { inicial: null })}><Icone nome="lapis" tamanho={16} /> Minhas criaturas</button>
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> Abrir imagem
      <input class="sr-only" type="file" accept="image/*" multiple onchange={novasFiguras} disabled={ocupado} aria-label="Escolher imagens de tokens" />
    </label>
    <div class="tamanho-novo">
      <span>Tamanho ao entrar, em quadrados</span>
      <TamanhoToken valor={ladoNovo} rotulo="Tamanho das imagens que você abrir" mudar={(n) => (ladoNovo = n)} />
    </div>
    <div class="tamanho-novo">
      <span>Guardar em</span>
      <select bind:value={tipoNovo} aria-label="Guardar em">
        {#each TIPOS_TOKEN as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
        <option value="">{SEM_TIPO}</option>
      </select>
    </div>
    <button onclick={tokenSemImagem}>Só com nome</button>
    {#if sala.copiados.length}
      <button onclick={colar} disabled={ocupado}>Colar {sala.copiados.length === 1 ? sala.copiados[0].nome || 'token copiado' : `${sala.copiados.length} tokens copiados`}</button>
    {/if}
    {#if sala.guardados('token').length}
      <h3>Guardados</h3>
      <ListaBiblioteca {sala} tipo="token" {ocupado} {tentar} usar={(g) => (g.modelo ? porGuardado(g, centro()) : por((x, y) => porToken(g, x, y)))} />
      <p class="fraco so-mouse">Também dá para arrastar da lista até o mapa.</p>
    {/if}
    <button class="organizar" onclick={() => (organizando = 'token')}><Icone nome="dossie" tamanho={16} /> Organizar tokens</button>
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.mostrarPv}
        onchange={(e) => {
          const v = e.currentTarget.checked
          tentar('Não foi possível guardar a escolha', () => sala.mudarMostrarPv(v))
        }}
      /> Jogadores veem os PV dos tokens
    </label>
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.mostrarMachucado}
        onchange={(e) => {
          const v = e.currentTarget.checked
          tentar('Não foi possível guardar a escolha', () => sala.mudarMostrarMachucado(v))
        }}
      /> Marcar como machucado quem está com metade dos PV, e quem chegou a 0
    </label>
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.jogadoresTrocamFigura}
        onchange={(e) => {
          const v = e.currentTarget.checked
          tentar('Não foi possível guardar a escolha', () => sala.mudarTrocamFigura(v))
        }}
      /> Cada jogador pode trocar a imagem do próprio token
    </label>
  </section>
{:else if painel === 'parede'}
  <PainelParedes {sala} bind:modo={modoParede} bind:tipoDaLuz {luz} {jogadores} {ocupado} fechar={sair} automatica={() => abrirPainel('automatica')} {verTela} {treinar} {sairDoTreino} />
{:else if painel === 'automatica'}
  <NevoaAutomatica
    bind:this={automatica}
    {sala}
    fechar={sair}
    seguir={(p) => {
      if (p === 'nevoa') [formaNevoa, modoNevoa] = ['sala', 'revelar']
      abrirPainel(p)
    }}
  />
{:else if painel === 'pino'}
  {@const aberto = sala.cena.pinos.find((p) => p.id === pino)}
  {@const lendo = !!aberto && !editandoPino && !!(aberto.titulo || aberto.texto || aberto.segredo || aberto.cena)}
  <section class="painel cartao-mesa largo" aria-label="Pinos">
    <TopoCartao titulo={!aberto ? 'Pinos' : lendo ? nomeDoPino(aberto) : 'Anotação do pino'} fechar={sair} />
    {#if aberto && lendo}
      {#if aberto.imagem && sala.imagens[aberto.imagem]}<img class="foto-pino" src={sala.imagens[aberto.imagem]} alt="" />{/if}
      {#if aberto.texto}<Anotacao texto={aberto.texto} pinos={sala.cena.pinos} abrir={irAoPino} mestre={sala} ajustar={ajustarTeste} />{/if}
      {#if aberto.segredo}
        <div class="segredo"><small>Só para você</small><Anotacao texto={aberto.segredo} pinos={sala.cena.pinos} abrir={irAoPino} mestre={sala} ajustar={ajustarTeste} /></div>
      {/if}
      <button aria-pressed={aberto.visivel} onclick={() => sala.alterar(() => (aberto.visivel = !aberto.visivel))}>{aberto.visivel ? 'Os jogadores veem' : 'Mostrar aos jogadores'}</button>
      {#if aberto.imagem}<button onclick={() => tentar('Não foi possível mostrar a imagem', () => sala.mostrarATodos(aberto.imagem))}>Abrir a imagem para todos</button>{/if}
      {#if sala.cenas.some((c) => c.id === aberto.cena)}
        {@const nome = sala.cenas.find((c) => c.id === aberto.cena)?.nome}
        {#if sala.podeLevarGrupo}<button class="botao-primario" disabled={ocupado} onclick={() => irParaCena(aberto.cena!, true)}>{sala.dividido ? 'Levar quem está aqui para' : 'Levar o grupo para'} {nome}</button>{/if}
        {#if nestaCena.length > 1}
          {#if escolhendoQuemVai}
            <fieldset class="vao">
              <legend>Quem vai para {nome}?</legend>
              {#each nestaCena as n (n)}<label class="opcao"><input type="checkbox" value={n} bind:group={vaoPeloPino} /> {n}</label>{/each}
              <div class="linha">
                <button onclick={() => (escolhendoQuemVai = false)}>Cancelar</button>
                <button class="botao-primario" disabled={ocupado || !vaoPeloPino.length} onclick={() => levarAlguns(aberto.cena!, vaoPeloPino)}>Levar</button>
              </div>
            </fieldset>
          {:else}
            <button disabled={ocupado} onclick={() => ((vaoPeloPino = []), (escolhendoQuemVai = true))}>Levar só alguns para {nome}</button>
          {/if}
        {/if}
        <button disabled={ocupado} onclick={() => irParaCena(aberto.cena!, false)}>Abrir {nome} só para mim</button>
      {/if}
      <div class="linha">
        <button onclick={() => (pino = null)}>Ver todos</button>
        <button class="botao-primario" onclick={() => (editandoPino = true)}>Editar</button>
      </div>
    {:else if aberto}
      <label>
        Título
        <input
          value={aberto.titulo}
          maxlength="80"
          oninput={(e) => {
            const v = e.currentTarget.value
            sala.alterar(() => (aberto.titulo = v), `pino-titulo-${aberto.id}`)
          }}
        />
      </label>
      <label>
        Anotações
        <textarea
          rows="5"
          maxlength={LETRAS_PINO}
          value={aberto.texto}
          placeholder="Comece a linha com - para fazer um tópico"
          oninput={(e) => {
            const v = e.currentTarget.value
            sala.alterar(() => (aberto.texto = v), `pino-texto-${aberto.id}`)
          }}
        ></textarea>
      </label>
      <label>
        Só para você, mesmo se mostrar o pino
        <textarea
          rows="4"
          maxlength={LETRAS_PINO}
          value={aberto.segredo}
          oninput={(e) => {
            const v = e.currentTarget.value
            sala.alterar(() => (aberto.segredo = v), `pino-segredo-${aberto.id}`)
          }}
        ></textarea>
      </label>
      <PrepararTeste
        adicionar={(escrito) => {
          const novo = acrescentarTeste(aberto.segredo, escrito)
          if (novo.length > LETRAS_PINO) sala.aoErro('A anotação está cheia', new Error('Apague uma parte do que está em "Só para você" para caber o teste.'))
          else sala.alterar(() => (aberto.segredo = novo))
        }}
      />
      {#if !aberto.texto && !aberto.segredo}
        <button onclick={() => sala.alterar(() => Object.assign(aberto, { texto: 'O que se vê:\n- \n\nPistas:\n- ', segredo: 'Testes:\n- \n\nO que acontece:\n- ' }))}>Começar com um modelo</button>
      {/if}
      {#if sala.cena.pinos.some((p) => p !== aberto && p.titulo.trim())}
        <select
          aria-label="Ligar a outro pino"
          value=""
          onchange={(e) => {
            const titulo = e.currentTarget.value
            e.currentTarget.value = ''
            if (titulo) sala.alterar(() => (aberto.texto = `${aberto.texto.trimEnd()}${aberto.texto.trim() ? '\n' : ''}[[${titulo}]]`.slice(0, LETRAS_PINO)))
          }}
        >
          <option value="">Ligar a outro pino…</option>
          {#each sala.cena.pinos.filter((p) => p.id !== aberto.id && p.titulo.trim()) as p (p.id)}<option value={p.titulo.trim()}>{p.titulo}</option>{/each}
        </select>
      {/if}
      <label class="opcao">
        <input
          type="checkbox"
          checked={aberto.visivel}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar(() => (aberto.visivel = v))
          }}
        /> Mostrar aos jogadores, com o texto e a imagem
      </label>
      {#if aberto.imagem}
        {#if sala.imagens[aberto.imagem]}<img class="foto-pino" src={sala.imagens[aberto.imagem]} alt="" />{/if}
        <div class="linha">
          <button onclick={() => tentar('Não foi possível mostrar a imagem', () => sala.mostrarATodos(aberto.imagem))}>Abrir para todos</button>
          <button onclick={() => sala.alterar(() => (aberto.imagem = null))}>Tirar imagem</button>
        </div>
      {:else}
        <label class="arquivo">
          <Icone nome="imagem" tamanho={16} /> Adicionar imagem
          <input class="sr-only" type="file" accept="image/*" onchange={imagemDoPino} disabled={ocupado} aria-label="Escolher a imagem do pino" />
        </label>
      {/if}
      <label class="opcao">
        <input
          type="checkbox"
          checked={aberto.avisar !== null}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar(() => (aberto.avisar = v ? sala.cena.grade.metros : null))
          }}
        /> Me avisar quando um personagem chegar perto
      </label>
      {#if aberto.avisar !== null}
        <label>
          A que distância, em metros
          <input type="number" min="0" step="any" value={aberto.avisar} oninput={(e) => numero(e, 0, 10_000, (n) => sala.alterar(() => (aberto.avisar = n), `pino-avisar-${aberto.id}`))} />
        </label>
      {/if}
      {#if sala.cenas.length > 1}
        <label>
          Leva a outra cena
          <select
            value={sala.cenas.some((c) => c.id === aberto.cena) ? aberto.cena : ''}
            onchange={(e) => {
              const v = e.currentTarget.value || null
              sala.alterar(() => (aberto.cena = v))
            }}
          >
            <option value="">Nenhuma</option>
            {#each sala.cenas.filter((c) => c.id !== sala.cenaId) as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
          </select>
        </label>
        {#if sala.cenas.some((c) => c.id === aberto.cena)}
          <p class="fraco">Adicione lá um pino que leve de volta a esta cena: é nele que o grupo chega.</p>
          <button disabled={ocupado} onclick={() => irParaCena(aberto.cena!, false)}>Abrir esta cena</button>
        {/if}
      {/if}
      <div class="linha">
        <button onclick={() => ((editandoPino = false), aberto.titulo || aberto.texto || aberto.segredo || aberto.cena || (pino = null))}>Pronto</button>
        <button
          class="botao-perigo"
          onclick={() => {
            sala.alterar((c) => (c.pinos = c.pinos.filter((p) => p.id !== aberto.id)))
            pino = null
            avisar({ tipo: 'info', titulo: 'Pino apagado', texto: 'Use Desfazer para voltar.' })
          }}><Icone nome="lixeira" tamanho={14} /> Apagar</button
        >
      </div>
    {:else}
      <p class="fraco">Clique no mapa para adicionar um pino com anotações. Só você vê, até mostrar aos jogadores.</p>
      {#each sala.cena.pinos as p, i (p.id)}
        <button
          class="ficha"
          onclick={() => {
            pino = p.id
            ver(p)
          }}><span>{i + 1}. {nomeDoPino(p)}</span></button
        >
      {/each}
      {#if vazios.length}<button onclick={apagarVazios}><Icone nome="lixeira" tamanho={14} /> {vazios.length === 1 ? 'Apagar o pino vazio' : `Apagar os ${vazios.length} pinos vazios`}</button>{/if}
    {/if}
  </section>
{:else if painel === 'imagem'}
  <section class="painel cartao-mesa largo" aria-label="Mostrar imagem">
    <TopoCartao titulo="Imagem" fechar={sair} />
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> Abrir e mostrar
      <input class="sr-only" type="file" accept="image/*,video/mp4,video/webm" multiple onchange={novasPistas} disabled={ocupado} aria-label="Escolher a imagem para mostrar" />
    </label>
    <p class="fraco">Pista, foto, documento ou vídeo curto: aparece por cima do mapa de todos. Várias de uma vez só ficam guardadas aqui, para mostrar depois. O que você mostra, menos vídeo, fica nas pistas do Diário para o grupo rever.</p>
    <ListaBiblioteca {sala} tipo="imagem" {ocupado} {tentar} usar={(g) => tentar('Não foi possível mostrar a imagem', () => sala.mostrarATodos(g.id))} />
    <button class="organizar" onclick={() => (organizando = 'imagem')}><Icone nome="dossie" tamanho={16} /> Organizar documentos</button>
  </section>
{:else if painel === 'grade'}
  <section class="painel cartao-mesa" aria-label="Grade">
    <TopoCartao titulo="Grade" fechar={sair} />
    {#if alinhando}
      {#if sala.cena.grade.tipo === 'hexagonal'}
        <p>Arraste no mapa da borda esquerda à direita de {quadradosMarcados} hexágonos lado a lado, começando na altura da ponta de cima deles.</p>
      {:else if iso}
        <p>Arraste no mapa um retângulo em volta de um bloco de {quadradosMarcados} × {quadradosMarcados} losangos, encostando nas quatro pontas dele.</p>
      {:else}
        <p>Arraste no mapa em volta de {quadradosMarcados} × {quadradosMarcados} quadrados desenhados nele.</p>
      {/if}
      <label>
        {sala.cena.grade.tipo === 'hexagonal' ? 'Quantos hexágonos' : `Quantos ${casa}s de lado`}
        <input type="number" min="1" max="50" value={quadradosMarcados} oninput={(e) => inteiro(e, 1, 50, (n) => (quadradosMarcados = n))} />
      </label>
      <button onclick={() => (alinhando = false)}>Cancelar</button>
    {:else}
      <label class="opcao">
        <input
          type="checkbox"
          checked={sala.cena.grade.visivel}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar((c) => (c.grade.visivel = v))
          }}
        /> Mostrar a grade
      </label>
      <label>
        Formato
        <select
          value={sala.cena.grade.tipo}
          onchange={(e) => {
            const v = e.currentTarget.value as typeof sala.cena.grade.tipo
            sala.alterar((c) => Object.assign(c.grade, { tipo: v, x: 0, y: 0 }))
          }}
        >
          <option value="quadrada">Quadrados</option>
          <option value="hexagonal">Hexágonos</option>
          <option value="dimetrica">Isométrica (losango 2 por 1)</option>
          <option value="isometrica">Isométrica (30 graus)</option>
        </select>
      </label>
      {#if iso}
        <p class="fraco">Para mapas desenhados de lado. A 2 por 1 é a mais comum; se as linhas não baterem com as do mapa, tente a de 30 graus. Os tokens ficam em pé: imagens de corpo inteiro com fundo transparente ficam melhores.</p>
      {/if}
      <label>
        Opacidade da grade: {Math.round(sala.cena.grade.opacidade * 100)}%
        <input
          type="range"
          min="0.05"
          max="1"
          step="0.05"
          value={sala.cena.grade.opacidade}
          disabled={!sala.cena.grade.visivel}
          oninput={(e) => numero(e, 0.05, 1, (n) => sala.alterar((c) => (c.grade.opacidade = n), 'grade-opacidade'))}
        />
      </label>
      <label class="opcao">
        <input
          type="checkbox"
          checked={sala.cena.grade.encaixar}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar((c) => (c.grade.encaixar = v))
          }}
        /> Encaixar os tokens na grade
      </label>
      <p class="fraco">Segure Shift ao arrastar para fazer o contrário só naquela vez.</p>
      <label>
        Metros por {casa}
        <input
          type="number"
          min="0.01"
          step="any"
          value={sala.cena.grade.metros}
          oninput={(e) => numero(e, 0.01, 100_000, (n) => sala.alterar((c) => (c.grade.metros = n), 'metros'))}
        />
      </label>
      <label>
        {casa === 'quadrado' ? 'Tamanho' : 'Largura'} do {casa}, em pixels
        <input
          type="number"
          min={Math.ceil(10 * larga)}
          max={Math.floor(1000 * larga)}
          step="any"
          value={Math.round(sala.cena.grade.tamanho * larga * 100) / 100}
          oninput={(e) => numero(e, 10 * larga, 1000 * larga, (n) => sala.alterar((c) => (c.grade.tamanho = n / larga), 'grade-tamanho'))}
        />
      </label>
      {#if sala.cena.mapa && !sala.cena.mapa.video && !iso}
        <button onclick={acharGrade} disabled={ocupado}>Achar a grade do mapa</button>
      {/if}
      <button onclick={() => (alinhando = true)}>Alinhar à mão</button>
    {/if}
  </section>
{:else if painel === 'nevoa'}
  <section class="painel cartao-mesa largo" aria-label="Névoa">
    <TopoCartao titulo="Névoa" fechar={sair} />
    {#if sala.cena.mapa}<button onclick={() => abrirPainel('automatica')}>Névoa automática</button>{/if}
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.cena.nevoa.ligada}
        onchange={(e) => {
          const v = e.currentTarget.checked
          sala.alterar((c) => (c.nevoa.ligada = v))
        }}
      /> Cobrir o mapa com névoa
    </label>
    {#if sala.cena.nevoa.ligada}
      <div class="linha quebra">
        {#each Object.entries(FORMAS_NEVOA) as [forma, nome] (forma)}
          <button aria-pressed={formaNevoa === forma} onclick={() => (formaNevoa = forma as FormaNevoa)}>{nome}</button>
        {/each}
      </div>
      <p class="fraco">
        {#if formaNevoa === 'poligono'}Clique em cada canto. Para fechar, clique de novo no primeiro.{:else if formaNevoa === 'circulo'}Arraste do centro para a borda.{:else if formaNevoa === 'sala'}{sala.cena.paredes.length ? `Toque numa sala para ${modoNevoa === 'revelar' ? 'revelar' : 'cobrir'} até as paredes e portas dela.` : 'Precisa de paredes: use a névoa automática ou desenhe em Paredes.'}{:else}Arraste no mapa para {modoNevoa === 'revelar' ? 'revelar' : 'cobrir'}.{/if}
      </p>
      {#if mapasDa(sala.cena).some(vaiInteiro)}
        <p class="fraco">Um mapa animado vai inteiro para os jogadores: o que está coberto só some na tela.</p>
      {/if}
      {#if formaNevoa === 'pincel'}
        <div class="linha quebra" role="group" aria-label="Formato do pincel">
          {#each Object.entries(PONTAS) as [chave, nome] (chave)}
            <button aria-pressed={ponta === chave} onclick={() => ((ponta = chave as PontaNevoa), chave === 'casas' && (pincel = Math.max(1, Math.round(pincel))))}>{nome}</button>
          {/each}
        </div>
        <label>
          Largura do pincel: {pincel.toLocaleString('pt-BR')} {pincel === 1 ? 'quadrado' : 'quadrados'}
          <input type="range" min={ponta === 'casas' ? 1 : 0.5} max="8" step={ponta === 'casas' ? 1 : 0.5} bind:value={pincel} />
        </label>
      {/if}
      <div class="linha">
        <button aria-pressed={modoNevoa === 'revelar'} onclick={() => (modoNevoa = 'revelar')}>Revelar</button>
        <button aria-pressed={modoNevoa === 'cobrir'} onclick={() => (modoNevoa = 'cobrir')}>Cobrir</button>
      </div>
      <button onclick={() => sala.alterar((c) => c.nevoa.areas.pop())} disabled={!sala.cena.nevoa.areas.length}>Desfazer</button>
      <button onclick={() => sala.alterar((c) => (c.nevoa.areas = []))} disabled={!sala.cena.nevoa.areas.length}>Cobrir tudo</button>
    {/if}
  </section>
{:else if painel === 'desenho'}
  <section class="painel cartao-mesa" aria-label="Desenho">
    <TopoCartao titulo="Desenho" fechar={sair} />
    {@render cores()}
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.jogadoresDesenham}
        onchange={(e) => {
          const v = e.currentTarget.checked
          tentar('Não foi possível guardar a escolha', () => sala.mudarJogadoresDesenham(v))
        }}
      /> Jogadores podem desenhar
    </label>
    <div class="linha">
      <button onclick={() => sala.alterar((c) => c.desenhos.pop())} disabled={!sala.cena.desenhos.length}>Desfazer</button>
      <button onclick={() => sala.alterar((c) => (c.desenhos = []))} disabled={!sala.cena.desenhos.length}>Apagar tudo</button>
    </div>
  </section>
{:else if painel === 'efeito'}
  {@const area = sala.cena.efeitos.find((e) => e.id === areaDoDano)}
  <section class="painel cartao-mesa" aria-label="Área de efeito">
    <TopoCartao titulo={area ? 'Dano na área' : 'Área de efeito'} fechar={sair} />
    {#if area}
      {#key area.id}<DanoArea {sala} {area} voltar={() => (areaDoDano = null)} />{/key}
    {:else}
    <div class="linha">
      {#each Object.entries(NOMES_EFEITOS) as [tipo, nome] (tipo)}
        <button aria-pressed={tipoEfeito === tipo} onclick={() => (tipoEfeito = tipo as Efeito['tipo'])}>{nome}</button>
      {/each}
    </div>
    {@render cores()}
    <p class="fraco">Arraste no mapa a partir da origem.</p>
    {#each sala.cena.efeitos as e (e.id)}
      <div class="item">
        <span class="amostra" style:background={e.cor}></span>
        <span class="nome">{e.nome || NOMES_EFEITOS[e.tipo]}{#if e.ritual?.rodadas}<small>mais {e.ritual.rodadas} {e.ritual.rodadas === 1 ? 'rodada' : 'rodadas'}</small>{/if}</span>
        <button class="dano-area" onclick={() => (areaDoDano = e.id)} aria-label="Dano: {NOMES_EFEITOS[e.tipo]}">Dano</button>
        <input
          type="number"
          min="0.1"
          step="any"
          aria-label="Metros: {NOMES_EFEITOS[e.tipo]}"
          value={arredondar(metrosDoEfeito(sala.cena, e))}
          onchange={(ev) => numero(ev, 0.1, 10_000, (n) => sala.alterar((c) => Object.assign(e, comMetros(c, e, n))))}
        /> m
        <button class="botao-icone" onclick={() => sala.alterar((c) => (c.efeitos = c.efeitos.filter((x) => x.id !== e.id)))} aria-label="Apagar {NOMES_EFEITOS[e.tipo]}">
          <Icone nome="lixeira" tamanho={14} />
        </button>
      </div>
      {#if e.ritual}<AreaDeRitual mestre={sala} area={e} />{/if}
    {/each}
    {#if sala.cena.efeitos.length > 1}
      <button onclick={() => sala.alterar((c) => (c.efeitos = []))}>Apagar todas</button>
    {/if}
    {/if}
  </section>
{:else if painel === 'iniciativa'}
  {@const ini = sala.cena.iniciativa}
  <section class="painel cartao-mesa largo" aria-label="Iniciativa">
    <TopoCartao titulo="Iniciativa" fechar={sair} />
    {#if !ini}
      <button class="botao-primario" onclick={() => sala.pedirIniciativa(foraDaIniciativa.map((t) => t.id))} disabled={!sala.cena.tokens.length}>Pedir iniciativa a todos</button>
      <p class="fraco">Cada jogador recebe um botão para rolar. Os inimigos rolam sozinhos.</p>
      {@render inimigosRolam()}
      <button onclick={() => sala.porNaOrdem(foraDaIniciativa.map((t) => t.id))} disabled={!sala.cena.tokens.length}>Começar com todos os tokens</button>
      <p class="fraco">Para usar só alguns, selecione os tokens e use "Adicionar à iniciativa".</p>
    {:else}
      {#each ini.ordem as o (o.id)}
        {@const t = sala.cena.tokens.find((x) => x.id === o.id)}
        <div class="item" class:vez={ini.vez === o.id}>
          <span class="nome">
            {t?.nome || 'Token sem nome'}
            {#if t?.pv}
              <label class="pv-da-lista" class:caiu={t.pv.atual <= 0}>
                PV <input type="number" value={t.pv.atual} disabled={!sala.podeMudarFicha(t)} onchange={(e) => inteiro(e, -9999, 9999, (n) => sala.mudarPv(t.id, n))} aria-label="PV de {t.nome || 'token sem nome'}" /> de {t.pv.max}
              </label>
            {/if}
          </span>
          <input
            type="number"
            aria-label="Iniciativa de {t?.nome || 'token sem nome'}"
            value={o.valor}
            onchange={(e) => {
              const n = e.currentTarget.valueAsNumber
              sala.alterar((c) => definirIniciativa(c.iniciativa!, o.id, Number.isFinite(n) ? Math.max(-9999, Math.min(9999, n)) : null))
            }}
          />
          <button class="botao-icone" onclick={() => sala.alterar((c) => tirarDaIniciativa(c.iniciativa!, [o.id]))} aria-label="Tirar {t?.nome || 'token'} da iniciativa">
            <Icone nome="fechar" tamanho={14} />
          </button>
        </div>
      {/each}
      {#if foraDaIniciativa.length}
        <select
          aria-label="Adicionar à iniciativa"
          value=""
          onchange={(e) => {
            const id = e.currentTarget.value
            e.currentTarget.value = ''
            if (id) sala.porNaOrdem(id === 'todos' ? foraDaIniciativa.map((t) => t.id) : [id])
          }}
        >
          <option value="">Adicionar token…</option>
          {#if foraDaIniciativa.length > 1}<option value="todos">Todos os {foraDaIniciativa.length} que estão fora</option>{/if}
          {#each foraDaIniciativa as t (t.id)}<option value={t.id}>{t.nome || 'Token sem nome'}</option>{/each}
        </select>
      {/if}
      {#if ini.rodada === 1}
        {@const surpresos = ini.surpresos ?? []}
        <details>
          <summary>Surpreendidos: {surpresos.length || 'ninguém'}</summary>
          <p class="fraco">Não agem na primeira rodada, e a Defesa deles cai 5 nela.</p>
          <div class="linha">
            <button onclick={() => surpreender(naOrdem.filter(deJogador))}>Jogadores</button>
            <button onclick={() => surpreender(naOrdem.filter((t) => !deJogador(t)))}>Inimigos</button>
            <button onclick={() => surpreender([])}>Ninguém</button>
          </div>
          {#each naOrdem as t (t.id)}
            <label class="opcao"><input type="checkbox" checked={surpresos.includes(t.id)} onchange={(e) => surpreender(naOrdem.filter((x) => (x.id === t.id ? e.currentTarget.checked : surpresos.includes(x.id))))} /> {t.nome || 'Token sem nome'}</label>
          {/each}
        </details>
      {/if}
      {@render inimigosRolam()}
      <button onclick={() => sala.rolarIniciativas()} disabled={!ini.ordem.some((o) => o.valor === null)}>Rolar os que faltam</button>
      <!-- Embaixo do outro: ele some quando o último valor é digitado, e o clique que saiu do campo se perderia. -->
      {#if !ini.pedida && faltamRolar(sala.cena).length}<button onclick={() => sala.pedirIniciativa([])}>Pedir a quem falta</button>{/if}
      <p class="fraco">Iniciativa rolada na ficha entra sozinha aqui, até a de pouco antes do combate. Empates rolam de novo sozinhos.</p>
      {#if caidos.length}
        <button onclick={() => sala.alterar((c) => tirarDaIniciativa(c.iniciativa!, caidos))}>Tirar quem caiu ({caidos.length})</button>
      {/if}
      <button onclick={() => sala.encerrarCombate()}>Encerrar</button>
    {/if}
  </section>
{/if}

{#if vendoAmeacas}
  {#await import('./Ameacas.svelte') then { default: Ameacas }}
    <Ameacas
      {sala}
      {ocupado}
      fechar={() => (vendoAmeacas = false)}
      usar={(a, como) => {
        const c = centro()
        tentar('Não foi possível adicionar a ameaça', () => sala.adicionarAmeaca(a, c.x, c.y, como))
      }}
      copiar={(a) => {
        vendoAmeacas = false
        vendoCriaturas = { inicial: criaturaDaAmeaca(a, proximaCor(sala.cena)) }
      }}
    />
  {:catch}
    <p class="painel cartao-mesa" role="alert">Não foi possível abrir as ameaças. Confira a internet e abra de novo.</p>
  {/await}
{/if}

{#if vendoCriaturas}
  {#await import('./Criaturas.svelte') then { default: Criaturas }}
    <Criaturas
      {sala}
      {ocupado}
      {tentar}
      inicial={vendoCriaturas.inicial}
      fechar={() => (vendoCriaturas = null)}
      dosLivros={() => {
        vendoCriaturas = null
        vendoAmeacas = true
      }}
      usar={(m, como) => {
        const c = centro()
        tentar('Não foi possível adicionar a criatura', () => sala.usarModelo(m, c.x, c.y, como))
      }}
    />
  {:catch}
    <p class="painel cartao-mesa" role="alert">Não foi possível abrir as criaturas. Confira a internet e abra de novo.</p>
  {/await}
{/if}

{#if organizando}
  <Organizar
    {sala}
    bind:tipo={organizando}
    fechar={() => (organizando = null)}
    abrirCena={(id) => {
      organizando = null
      selecionados = []
      tentar('Não foi possível trocar de cena', () => sala.trocarCena(id))
    }}
    usarMapa={(hash) => {
      organizando = null
      usarMapa(hash)
    }}
    porNoMapa={(lista) => {
      organizando = null
      por(async (x, y) => {
        for (const g of lista) await porToken(g, x, y)
      })
    }}
    mostrar={(hash) => {
      organizando = null
      tentar('Não foi possível mostrar a imagem', () => sala.mostrarATodos(hash))
    }}
  />
{/if}

{#snippet inimigosRolam()}
  <label>
    Os inimigos rolam
    <select value={sala.inimigosRolam} onchange={(e) => sala.mudarInimigosRolam(e.currentTarget.value as ModoInimigos)}>
      <option value="iguais">Iguais juntos</option>
      <option value="todos">Todos juntos, como no livro</option>
      <option value="cada">Cada um o seu</option>
    </select>
  </label>
{/snippet}

<style>
  :global(.cartao-mesa) {
    position: absolute;
    z-index: 1;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    left: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 240px;
    max-height: calc(100% - 62px - 2 * var(--space-3));
    padding: var(--space-3);
    overflow-y: auto;
    box-shadow: var(--sombra);
  }
  .largo {
    width: 280px;
  }
  label:not(.opcao, .arquivo) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    color: var(--texto-suave);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
  .linha {
    display: flex;
    gap: var(--space-2);
  }
  .mais {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .quebra {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .acoes {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .tipo-acao {
    color: var(--texto-suave);
    font-size: 14px;
  }
  .texto-acao {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  .foto-pino {
    max-width: 100%;
    max-height: 200px;
    object-fit: contain;
    border-radius: var(--raio);
  }
  .linha > * {
    flex: 1;
  }
  .linha > button {
    padding-inline: var(--space-1);
  }
  .linha input {
    width: 100%;
  }
  .arquivo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 1px;
  }
  .organizar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .tamanho-novo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    color: var(--texto-suave);
  }
  .fraco,
  summary {
    color: var(--texto-suave);
  }
  summary {
    cursor: pointer;
  }
  details[open] summary,
  details .fraco {
    margin-bottom: var(--space-2);
  }
  h3 {
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .ficha {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    text-align: left;
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .item .nome {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .item input {
    width: 72px;
  }
  .item .pv-da-lista {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: var(--space-1);
    color: var(--texto-suave);
    font-size: var(--texto-p);
    font-weight: 400;
  }
  .item .pv-da-lista.caiu {
    color: var(--perigo);
  }
  .item .pv-da-lista input {
    width: 60px;
    padding: 2px var(--space-1);
  }
  .item.vez .nome {
    color: var(--aviso);
    font-weight: 600;
  }
  .amostra {
    width: 14px;
    height: 14px;
    border-radius: 50%;
  }
  .quebra {
    flex-wrap: wrap;
  }
  .quebra button {
    flex: 1 1 80px;
  }
  .vao {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  .segredo {
    padding: var(--space-2);
    border-left: 3px solid var(--aviso);
    background: var(--bg-campo);
  }
  button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  @media (pointer: coarse) {
    .so-mouse {
      display: none;
    }
    /* Para o dedo. Com letra menor que 16px, o iPhone aproxima a página ao tocar no campo. */
    :global(.cartao-mesa :is(button, select, summary, .opcao, .arquivo, a, input:not([type='checkbox'], .sr-only))) {
      min-height: 40px;
    }
    :global(.cartao-mesa :is(select, textarea, input)) {
      font-size: 16px;
    }
    :global(.cartao-mesa .botao-icone) {
      min-width: 40px;
    }
    :global(.cartao-mesa .cor) {
      width: 40px;
      height: 40px;
    }
    summary {
      align-content: center;
    }
  }
  @media (max-width: 700px) {
    /* No celular o painel fica embaixo, para o mapa continuar à vista. */
    :global(.cartao-mesa) {
      top: auto !important;
      bottom: max(var(--space-3), env(safe-area-inset-bottom));
      left: var(--space-3) !important;
      right: var(--space-3) !important;
      width: auto !important;
      max-height: 45%;
      gap: var(--space-2);
    }
  }
</style>
