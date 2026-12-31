// Estado da mesa aberta. O navegador do mestre é o centro: guarda a cena, recebe os pedidos dos
// jogadores, confere e repassa a todos. O do jogador mostra o que o mestre manda.

import { JEITOS } from './perseguicao'
import { CAUSALIDADE_SEMPRE } from './poderesDeCena'
import { achar, vezes } from '../efeitoRolagem'
import type { Firestore, Unsubscribe } from 'firebase/firestore'
import type { ArmazenamentoAgentes, Rolagem } from '../armazenamento'
import { alcancesDaFicha, noAlcance, type ChaveAlcance } from './alcance'
import { deCasas, emCasas, noChao } from './chao'
import { gerarCodigo } from '../campanhaMapeamento'
import { calcular } from '../calculos'
import { alterarFicha, lerArquivoDaFicha, observarFichasDaCampanha, observarLog, registrarNoLog, type QuemSou } from '../campanhas'
import { comCondicao, condicoesDaFicha, mudarCondicaoNaFicha, nomeCondicao } from '../condicoes'
import type { Agente, ChaveRecurso, VidaTemporaria } from '../esquema'
import { comTotal, gastarVida, totalTemporaria } from '../vidaTemporaria'
import { ajustarAtual, resumoEscudo, type RecursoEscudo } from '../escudo'
import { expressaoValida, rolarExpressao, rolarTeste } from '../dados'
import { dados3d } from '../dados3d.svelte'
import { tipoDoArquivo } from '../dados3d/arquivos'
import { arquivosDaPele, peleDoTema, type Pele } from '../dados3d/peles'
import { aoMudarInternet, comInternet, ehFaltaDeInternet, ErroSemInternet, internet } from '../internet.svelte'
import { ELEMENTOS, nomePericia, PERICIAS } from '../regras'
import { agenteParaDocumento, documentoParaAgente, PREFIXO_IMAGEM, referenciaDoTema, type DocumentoFicha } from '../nuvemMapeamento'
import type { AmeacaCatalogo } from '../catalogo/tipos'
import { atualizarToken, lerTesteAmeaca, numerosDoToken, tokenDaAmeaca } from './ameacas'
import { LIMITE_CRIATURAS } from './criatura'
import * as guarda from './armazenamentoMesa'
import {
  somarVida,
  acompanhantes,
  cenaParaJogador,
  cenaVazia,
  consertar,
  dentroDoMapa,
  dimensoes,
  imagensDaCena,
  LIMITE_MODELOS,
  LIMITE_PAREDES,
  modeloDe,
  modeloSchema,
  nomeNumerado,
  jogadorPodeMover,
  LIMITE_DESENHOS,
  LIMITE_TOKENS,
  lugarLivre,
  metadeDosPv,
  posicaoFinal,
  proximaCor,
  segurarEfeitos,
  tamanhoGradeInicial,
  ehDono,
  mesmoNome,
  type Acao,
  type Cena,
  type Efeito,
  type Modelo,
  type Pino,
  type TesteMesa,
  type Token,
  type Eixo,
  virarImagem,
  LIMITE_MAPAS,
  mapasDa,
  soInteiros,
  vaiInteiro,
  type MapaNaCena,
  type Parede,
  type TipoLuz,
} from './cena'
import { acender, acompanharTipo, fonteDe, juntarTipos, lerTipos, rumoPara, temLado } from './luzes'
import { arrumacao, cabem, guardarMapas, imagemDoConjunto, lugarDoMapaNovo, mapaDaParede } from './mapas'
import { juntarPastas, lerPasta, nomeDePasta, pastaDoTipo, semPastas, type Pastas, type TipoPasta } from './biblioteca'
import { acharGrade } from './acharGrade'
import { lerMapa, paredesDosRiscos, type Leitura, type Passagens } from './acharParedes'
import type { Risco } from './tracar'
import { Ligacao } from './conexao'
import { Historico } from './historico'
import { lerTipos as lerDanos, type Golpe } from './acerto'
import { agirAgora, condicoesAoMudarPv, contarTurnoMorrendo, defesaEscolhida, encerrarIniciativa, definirIniciativa, deJogador, escolherDefesa, esperarParaAgir, fimDoPrazo, gastarDefesa, gruposDaIniciativa, MODOS_INIMIGOS, orientar, passarVez, porNaIniciativa, proximoDaVez, prazosVencidos, surpreso, type DefesaEspecial, type ModoEspera, type ModoInimigos } from './iniciativa'
import { fazerMiniatura, fazerPrevia, girarImagem, LADO_DOCUMENTO, LADO_IMAGEM, LADO_TOKEN, prepararImagem, prepararMapa, prepararSom, prepararVideo, temTransparencia } from './imagemMesa'
import { cenaDeTreino, desenharMapaTreino, ehTreino, NOME_TREINO, type PassoTreino } from './treino'
import { lerCopia, montarCopia, precisaDeCopia } from './copia'
import type { Especial } from '../especiais'
import { areaDoRitual, chaveDasPartes } from '../rituaisDeArea'
import { naArea } from './efeitos'
import { areasQueAgem, dtDasAreas, gastarAreas, levarAreas, saidasDeArea, vulneravelPelaArea } from './areas'
import { acrescentar } from './diario'
import { cenaDoNome, chegada, chegar, ehPersonagem, mesmoPersonagem, mudarLugares, mudarTurma, quemVai, tirarTokens, type Lugar } from './divisao'
import {
  LETRAS_DIARIO,
  LETRAS_DO_JOGADOR,
  lerDoJogador,
  lerDoMestre,
  LIMITE_DOCUMENTO,
  LIMITE_FIGURA,
  LIMITE_PISTAS,
  LIMITE_RASTRO,
  LIMITE_SONS,
  LIMITE_VIDEO,
  ReceptorImagens,
  type Cabecalho,
  resultadoCurto,
  resultadosCurtos,
  dadosDaMesa,
  rolarNaMesa,
  type PedidoRolagem,
  type Camera,
  type MensagemJogador,
  type MensagemMestre,
  comCurva,
  type Alvo,
  pontosDaMedida,
  type Medida,
  type RolagemMesa,
  type PresencaPedida,
  type ResultadoPresenca,
  type JogoDoJogador,
} from './protocolo'
import { PASTA_OWLBEAR, type BibliotecaOwlbear, type ImagemPosta, type ItemDeFora } from './owlbear'
import { aplicarMapaPronto, lerMapaPronto, type MapaPronto } from './mapaPronto'
import { atravessa, bloqueios, type Segmento } from './visao'
import { lerVeneno, perigoDe, periciaDoPerigo, trocarPerigo, type PerigoNaFicha } from '../perigos'
import { autorDaChave, ritualDaChave } from '../rituaisNoAlvo'
import { ritualNoCatalogo } from '../ritualNoCatalogo'
import { casoDaLinha, linhaDoPerigo, voltaNaVez, voltaNoFim, type LinhaDoPerigo } from './perigo'
import { confrontoDoRotulo, confrontoPor, type Confronto as ConfrontoMesa, type Resultado as ResultadoConfronto } from '../manobras'
import { Musicas, type VideoDaMesa } from './musicas.svelte'
import { juntarListas, SEGUNDOS_SUAVE } from './musica'
import { JogoMestre, type PericiaDaFicha, type RolagemDoJogo } from './jogo.svelte'
import { mudarCaso, type Caso, type MudancaQuadro } from './casos'
import { comRelogioDaqui } from './contadores'
import type { TipoAcao } from './investigacao'
import type { AcaoFurtiva } from './furtividade'
import type { EscolhaCorrida } from './perseguicao'
import { defesasDaFicha, foraDeCombate, grupoDaVez, nomeComVezes, rolarGolpe, vezesDaAcao } from './ataques'
import { comecam, DT_SANGRANDO, rolarComeco, type EfeitoDoComeco } from './comeco'
import { descontosDasCondicoes, somaDosDescontos } from '../condicoesNoTeste'
import { gastarPontos } from '../pontosTemporarios'
import { ajustesDoAtaque, type Ajuste } from './posicao'
import { dtDoDanoMassivo, SEM_PROTECAO, type Protecao } from './protecao'
import { dadosContraRitual, lerDt, rituaisDaFicha, type RitualNaMesa } from './rituais'
import { chaveDoTreino, efeitoEmprestado, NOMES_ATE, ROTULO_DISSIPAR, serveEmprestar } from '../emprestados'
import { efeitoDoRitual, jeitosDosRituais, rituaisParaAliados, sustentadosPor } from '../efeitosDeRitual'
import { AJUDAS, ajudasDaFicha, comAjuda, ritualDaAjuda, textoDaAjuda, type Ajuda, type ChaveAjuda } from '../ajudas'
import { abaloDaPerda, dadosContraMedo, danoDaLinha, danoParaPD, juntarPresencas, perdaDoPedido, presencaDoToken, resistenciaMental, rotuloDaPresenca, SIGLA_PERDA, type LinhaPresenca, type PedidoPresenca, type Presenca } from './presenca'
import { lanceDe } from '../dados3d/criticos'
import { comPontos, sumiu, type Rastro } from './rastro'
import { Pendencias, type Envio } from './pendencias'
import { Cortador, MapaEmPedacos, ReceptorPedacos } from './pedacos'
import { Observador, Recebido, type CenaRecortada } from './recorte'
import * as sinal from './sinal'
import { imagemDaFicha } from '../foto'
import { somDaFicha } from '../musicaDaFicha'
import { apagarMiniatura, lerMiniatura, salvarMiniatura } from './miniaturas'
import { apagarLeve, guardarParte, guardarRecebido, lerLeve, lerMetade, lerRecebido, salvarLeve, type MapaLeve, type Metade } from './guardados'

export const LIMITE_PESSOAS = 30
/** Quem recarrega a página pode aparecer duas vezes por alguns segundos. */
const ESPERA_NOME_REPETIDO = 12_000
/** Depois disto, o mapa animado vai como está. */
const ESPERA_CONVERSAO = 90_000

/** Traços já copiados: a lista de pontos nunca muda por dentro, só é trocada inteira. */
const pontosLidos = new WeakMap<number[], number[]>()

/** Cópia da cena, sem copiar de novo os traços da névoa e dos desenhos: com muitos, cada cópia travaria a mesa. */
function fotografar(cena: Cena): Cena {
  const comPontos = <T extends { pontos: number[] }>(d: T): T => {
    let pontos = pontosLidos.get(d.pontos)
    if (!pontos) pontosLidos.set(d.pontos, (pontos = $state.snapshot(d.pontos) as number[]))
    return { ...d, pontos }
  }
  const { desenhos, nevoa, ...resto } = cena
  return {
    ...($state.snapshot(resto) as typeof resto),
    desenhos: desenhos.map(comPontos),
    nevoa: { ligada: nevoa.ligada, areas: nevoa.areas.map((a) => ('pontos' in a ? comPontos(a) : { ...a })) },
  }
}
const INTERVALO_MOVER = 50
/** Entre uma leva de miniaturas e outra. */
const LEVA_MINIATURAS = 120
const INTERVALO_VISTAS = 100
/** Sem se mexer por este tempo, o token do jogador parou. */
const ESPERA_PARAR = 200
const ESPERA_CONEXAO = 25_000
const TENTATIVAS = 3
/** Depois das tentativas seguidas, continua tentando com calma, cada vez mais espaçado. */
const ESPERA_LONGA = [30_000, 60_000, 120_000]
const INTERVALO_FIGURA = 2000
/** Mudanças no quadro que esperam a imagem, por jogador. */
const LIMITE_ESPERA_IMAGEM = 100
/** Sons e imagens de dados que cada jogador pode mandar numa ligação: ninguém troca tanto numa sessão. */
const LIMITE_ARQUIVOS_DADO = 60
const DURACAO_ROLAGEM = 9000
const CHAVE_INIMIGOS = 'mesa-inimigos'
const CHAVE_JUNTOS = 'mesa-juntos'
/** Por quanto tempo vale a iniciativa rolada antes de entrar na ordem. */
const VALE_INICIATIVA = 15 * 60_000
const DURACAO_SINAL = 3000
const INTERVALO_LIMPEZA = 300
const INTERVALO_SINAL = 300
/** O tempo de os dados pararem na tela de quem testa: a perda só aparece na ficha depois. */
const ESPERA_DOS_DADOS = 2500
const LIMITE_PRESENCAS = 10
/** Joga com Determinação no lugar de Sanidade e PE. */
export const usaPD = (ficha: Pick<FichaMesa, 'recursos'>) => ficha.recursos.some((r) => r.chave === 'pd')
/** Duração da animação da falha crítica, que vem antes da de falha. */
const DURACAO_FALHA_CRITICA = 2600
/** Com o ponteiro parado, de quanto em quanto tempo ele repete onde está. */
const REPETIR_RASTRO = 1000

export interface Sinal {
  id: number
  x: number
  y: number
  nome: string
}

/** Som que está tocando para todos. */
export interface SomNoAr {
  hash: string
  /** Muda quando o mesmo som recomeça. */
  n: number
  repetir: boolean
  volume: number
  /** No relógio deste aparelho. */
  comecou: number
  /** Música de uma lista ou tema de um personagem; sem isto, som solto. */
  papel?: 'musica' | 'tema'
}

/** Recado que só esta pessoa recebeu. */
export interface Bilhete {
  id: number
  de: string
  texto: string
}

const BILHETES_NA_TELA = 5

/** O que o tabuleiro usa, igual para mestre e jogador. */
export abstract class Sala {
  abstract readonly mestre: boolean
  cena = $state<Cena>(cenaVazia())
  /** Endereço local de cada imagem já disponível (hash → blob:). */
  imagens = $state<Record<string, string>>({})
  /** Das imagens abertas, as que são vídeo: um GIF pode ter chegado em versão leve. */
  emVideo = $state<Record<string, boolean>>({})
  /** Imagem parada de cada mapa animado, enquanto ele não chega ou com as animações desligadas. */
  previas = $state<Record<string, string>>({})
  /** Os mapas animados se mexem para os jogadores (o mestre escolhe). */
  animacoes = $state(true)
  pessoas = $state<string[]>([])
  /** Rolagens que acabaram de sair, da mais antiga para a mais nova. */
  rolagens = $state.raw<(RolagemMesa & SoDoMestre & { id: number })[]>([])
  /** Rolagens desde que a mesa abriu, da mais nova para a mais antiga. */
  ultimasRolagens = $state.raw<(RolagemMesa & SoDoMestre & { id: number })[]>([])
  /** Diário do grupo: o mestre escreve, todos leem. */
  diario = $state('')
  /** Os jogadores podem desenhar no mapa. */
  jogadoresDesenham = $state(false)
  /** Pausada, os jogadores não veem o mapa. */
  pausada = $state(false)
  /** Lugares do mapa que alguém acabou de apontar. */
  sinais = $state.raw<Sinal[]>([])
  /** Quem está apontando agora, com o rastro do ponteiro; o daqui é `eu`. */
  rastros = $state.raw<Rastro[]>([])
  /** Réguas e arrastos dos outros. */
  reguas = $state.raw<{ quem: string; nome: string; medida: Medida }[]>([])
  /** Quem cada jogador está mirando. */
  alvos = $state.raw<Alvo[]>([])
  /** De onde saiu e onde vai cair o token que está sendo arrastado aqui. */
  arrasto = $state.raw<Medida | null>(null)
  /** Imagem que o mestre está mostrando a todos por cima do mapa. */
  mostrada = $state<string | null>(null)
  sons = $state.raw<SomNoAr[]>([])
  /** Música do YouTube que está tocando para todos. */
  video = $state.raw<VideoDaMesa | null>(null)
  /** Recados recebidos que ainda não foram fechados. */
  bilhetes = $state.raw<Bilhete[]>([])
  private ultimoBilhete = 0

  protected receberBilhete(de: string, texto: string) {
    this.bilhetes = [...this.bilhetes, { id: ++this.ultimoBilhete, de, texto }].slice(-BILHETES_NA_TELA)
  }

  fecharBilhete(id: number) {
    this.bilhetes = this.bilhetes.filter((b) => b.id !== id)
  }


  /** Imagens já mostradas, da mais antiga à mais nova. */
  pistas = $state.raw<string[]>([])
  /** Mapa em pedaços e luzes de quem não está à vista (só no jogador). */
  pedacos: MapaEmPedacos | null = null
  luzes = $state.raw<CenaRecortada['luzes']>([])
  /** O que está sendo mostrado é um vídeo. */
  mostradaVideo = $state(false)
  private medidaPendente: { medida: Medida | null } | undefined
  private envioMedida: ReturnType<typeof setTimeout> | undefined
  private ultimoId = 0
  /** Tokens que estão sendo arrastados aqui: mensagens de fora não mexem neles. */
  arrastando: string[] = []

  private ultimoEnvio = 0
  private envioPendente: ReturnType<typeof setTimeout> | undefined

  abstract podeMover(token: Token): boolean

  /** Tokens pelos quais os jogadores (ou este jogador) enxergam. */
  abstract readonly olhos: string[]

  private achar(id: string): Token | undefined {
    const token = this.cena.tokens.find((t) => t.id === id)
    return token && this.podeMover(token) ? token : undefined
  }

  /** Onde cada um estava quando o arrasto começou. */
  private antesDoArrasto = new Map<string, { x: number; y: number }>()

  private arrastados = () => this.cena.tokens.filter((t) => this.arrastando.includes(t.id))

  /** Leva o grupo junto, sem desfazer a formação quando um deles chega na beirada. */
  private deslocar(tokens: Token[], dx: number, dy: number) {
    const { largura, altura } = dimensoes(this.cena)
    const segurar = (d: number, valores: number[], limite: number) =>
      Math.max(-Math.min(...valores), Math.min(limite - Math.max(...valores), d))
    const fx = segurar(dx, tokens.map((t) => t.x), largura)
    const fy = segurar(dy, tokens.map((t) => t.y), altura)
    for (const t of tokens) Object.assign(t, { x: t.x + fx, y: t.y + fy })
  }

  /** Alguma parede no caminho segura estes tokens? (O mestre atravessa tudo.) */
  protected barrado(_tokens: Token[], _dx: number, _dy: number): boolean {
    return false
  }

  /** Move durante o arrasto, com o `grupo` junto; os outros recebem no máximo 20 posições por segundo. */
  arrastar(id: string, x: number, y: number, grupo: string[] = [id]) {
    const token = this.achar(id)
    if (!token) return
    if (!this.arrastando.length) {
      this.antesDeMover()
      const juntos = [id, ...grupo.filter((g) => g !== id && this.achar(g))]
      this.arrastando = [...juntos, ...acompanhantes(this.cena, juntos)]
      this.antesDoArrasto = lugaresDe(this.arrastados())
    }
    const de = this.arrasto?.de ?? { x: token.x, y: token.y }
    const p = dentroDoMapa(this.cena, x, y)
    if (!this.barrado(this.arrastados(), p.x - token.x, p.y - token.y)) this.deslocar(this.arrastados(), p.x - token.x, p.y - token.y)
    this.arrasto = { de, ate: posicaoFinal(this.cena, token, token.x, token.y), cantos: this.arrasto?.cantos }
    if (!token.oculto) this.medir(this.arrasto)
    if (this.envioPendente) return
    this.envioPendente = setTimeout(
      () => {
        this.envioPendente = undefined
        this.ultimoEnvio = Date.now()
        this.arrastados().forEach((t, _, grupo) => this.avisarMovimento(t, grupo))
      },
      Math.max(0, this.ultimoEnvio + INTERVALO_MOVER - Date.now()),
    )
  }

  /** O caminho do arrasto faz uma curva aqui: a distância soma os trechos. */
  marcarCurva() {
    if (!this.arrasto) return
    this.arrasto = comCurva(this.arrasto)
    if (!this.arrastados().some((t) => t.oculto)) this.medir(this.arrasto)
  }

  /** `encaixar` troca, só desta vez, a escolha da grade (Shift ao soltar). */
  soltar(id: string, encaixar = this.cena.grade.encaixar) {
    const tokens = this.arrastados()
    const de = this.arrasto?.de
    this.arrastando = []
    this.arrasto = null
    this.medir(null)
    clearTimeout(this.envioPendente)
    this.envioPendente = undefined
    const token = tokens.find((t) => t.id === id)
    if (!token) return
    this.levarAte(tokens, token, posicaoFinal(this.cena, token, token.x, token.y, encaixar), de, this.antesDoArrasto)
  }

  /** `de` = de onde o guia saiu. */
  private levarAte(tokens: Token[], guia: Token, p: { x: number; y: number }, de = { x: guia.x, y: guia.y }, antes = lugaresDe(tokens)) {
    if (!this.barrado(tokens, p.x - guia.x, p.y - guia.y)) this.deslocar(tokens, p.x - guia.x, p.y - guia.y)
    tokens.forEach((t) => this.avisarMovimento(t, tokens))
    this.aoPararDeMover(antes)
    // A lanterna aponta para onde se anda.
    const [dx, dy] = [guia.x - de.x, guia.y - de.y]
    if (Math.hypot(dx, dy) < 1) return
    for (const t of tokens) if (temLado(t.fonte)) this.virarAoAndar(t, rumoPara(this.cena.grade, dx, dy))
  }

  /** Pode acender, apagar e apontar a luz deste token? */
  abstract podeMudarLuz(token: Token): boolean

  protected abstract virarAoAndar(token: Token, rumo: number): void

  /** Vira a luz para este lado. `parou` = soltou a alça; no meio do gesto, os outros recebem de vez em quando. */
  abstract apontarLuz(token: Token, rumo: number, parou?: boolean): void

  /** Anda um quadrado (setas do teclado). Nos losangos: direita e baixo descem, esquerda e cima sobem. */
  passo(id: string, dx: number, dy: number, grupo: string[] = [id]) {
    const token = this.achar(id)
    if (!token) return
    this.antesDeMover('passo')
    const casa = deCasas(this.cena.grade, dx, dy)
    const juntos = [id, ...grupo.filter((g) => g !== id && this.achar(g))]
    const levados = acompanhantes(this.cena, juntos)
    const tokens = [token, ...this.cena.tokens.filter((t) => t !== token && (juntos.includes(t.id) || levados.includes(t.id)))]
    this.levarAte(tokens, token, posicaoFinal(this.cena, token, token.x + casa.x, token.y + casa.y))
  }

  /** Mostra aos outros a régua daqui (ou o arrasto), no máximo 20 vezes por segundo; null apaga. */
  medir(medida: Medida | null) {
    this.medidaPendente = { medida }
    this.envioMedida ??= setTimeout(() => {
      this.envioMedida = undefined
      const pendente = this.medidaPendente
      this.medidaPendente = undefined
      if (pendente) this.avisarMedida(pendente.medida)
    }, INTERVALO_MOVER)
  }

  protected abstract avisarMedida(medida: Medida | null): void

  protected receberMedida(quem: string, nome: string, medida: Medida | null) {
    const outras = this.reguas.filter((r) => r.quem !== quem)
    this.reguas = medida ? [...outras, { quem, nome, medida }] : outras
  }

  /** O token aparece marcado como machucado? */
  machucado(token: Token): boolean {
    return token.machucado
  }

  /** O token aparece como sem PV? */
  semPv(token: Token): boolean {
    return token.semPv
  }

  /** O mestre guarda a posição para o desfazer. */
  protected antesDeMover(_chave?: string) {}

  /** Rola dados para todos verem; `secreta` = só o mestre vê. */
  abstract rolar(pedido: PedidoRolagem, secreta?: boolean): void

  /** Mostra a todos um sinal neste ponto do mapa. */
  abstract apontar(x: number, y: number): void

  protected mostrarSinal(sinal: Omit<Sinal, 'id'>) {
    const id = ++this.ultimoId
    this.sinais = [...this.sinais.slice(-9), { ...sinal, id }]
    setTimeout(() => (this.sinais = this.sinais.filter((s) => s.id !== id)), DURACAO_SINAL)
  }

  // O rastro sai em levas, no máximo 20 por segundo; cada tela junta os pontos e os apaga sozinha.
  private rastroPendente: number[] = []
  private ultimoRastro: number[] = []
  private rastroEnviado = 0
  private envioRastro: ReturnType<typeof setInterval> | undefined
  private limpezaRastros: ReturnType<typeof setTimeout> | undefined

  /** O ponteiro passou por aqui, à vista de todos. */
  riscar(x: number, y: number) {
    this.ultimoRastro = [x, y]
    this.rastroPendente.push(x, y)
    this.receberRastro('eu', this.nomeDaqui(), [x, y], 0)
    this.envioRastro ??= setInterval(() => {
      if (!this.rastroPendente.length) {
        if (Date.now() - this.rastroEnviado < REPETIR_RASTRO) return
        this.rastroPendente = this.ultimoRastro
        this.receberRastro('eu', this.nomeDaqui(), this.ultimoRastro, 0)
      }
      this.enviarRastro()
    }, INTERVALO_MOVER)
  }

  /** Soltou o ponteiro. */
  pararRastro() {
    if (!this.envioRastro) return
    clearInterval(this.envioRastro)
    this.envioRastro = undefined
    if (this.rastroPendente.length) this.enviarRastro()
    this.avisarRastro([])
    this.receberRastro('eu', this.nomeDaqui(), [], 0)
  }

  private enviarRastro() {
    this.rastroEnviado = Date.now()
    this.avisarRastro(this.rastroPendente.slice(-LIMITE_RASTRO))
    this.rastroPendente = []
  }

  protected abstract nomeDaqui(): string

  protected abstract avisarRastro(pontos: number[]): void

  protected receberRastro(quem: string, nome: string, pontos: number[], espalhar = INTERVALO_MOVER) {
    const antes = this.rastros.find((r) => r.quem === quem)
    if (!antes && !pontos.length) return
    this.rastros = [...this.rastros.filter((r) => r !== antes), comPontos(antes, quem, nome, pontos, performance.now(), espalhar)]
    this.limpezaRastros ??= setTimeout(() => this.limparRastros(), INTERVALO_LIMPEZA)
  }

  private limparRastros() {
    const agora = performance.now()
    if (this.rastros.some((r) => sumiu(r, agora))) this.rastros = this.rastros.filter((r) => !sumiu(r, agora))
    this.limpezaRastros = this.rastros.length ? setTimeout(() => this.limparRastros(), INTERVALO_LIMPEZA) : undefined
  }

  /** `grupo`: todos os que andam juntos nesta vez. */
  protected abstract avisarMovimento(token: Token, grupo: Token[]): void

  /** Os tokens movidos aqui pararam; `antes` = onde estavam. */
  protected aoPararDeMover(_antes: Map<string, { x: number; y: number }>) {}

  protected mostrarImagem(hash: string, blob: Blob) {
    if (this.imagens[hash]) return
    if (blob.type.startsWith('video/')) this.emVideo[hash] = true
    this.imagens[hash] = URL.createObjectURL(blob)
  }

  protected esquecerImagem(hash: string) {
    if (this.imagens[hash]) URL.revokeObjectURL(this.imagens[hash])
    delete this.imagens[hash]
    delete this.emVideo[hash]
  }

  /** Mostra a rolagem por alguns segundos, depois de os dados 3D (se ligados) pararem; `junto` acontece com ela. */
  protected mostrarRolagem(rolagem: RolagemMesa & SoDoMestre, junto?: () => void) {
    const id = ++this.ultimoId
    dados3d.jogar(rolagem.dados, rolagem.pele ?? peleDoTema('sangue'), rolagem.critico, () => {
      this.rolagens = [...this.rolagens.slice(-3), { ...rolagem, id }]
      this.ultimasRolagens = [{ ...rolagem, id }, ...this.ultimasRolagens.slice(0, 29)]
      setTimeout(() => (this.rolagens = this.rolagens.filter((x) => x.id !== id)), DURACAO_ROLAGEM)
      junto?.()
    })
  }

  protected soltarImagens(manter: string[] = []) {
    for (const hash of Object.keys(this.imagens)) if (!manter.includes(hash)) this.esquecerImagem(hash)
  }

  abstract encerrar(): void
}

// ---------- Mestre ----------

interface Jogador {
  id: string
  ligacao: Ligacao
  nome: string | null
  /** Conta conferida pelas regras do banco no pedido de entrada, nunca pelo que ele diz. */
  uid?: string
  janela?: string
  /** Os sons que já foram avisados a ele: só uma mudança é mandada. */
  sons?: string
  /** Número do último movimento recebido dele. */
  movido?: number
  ultimoSinal: number
  ultimaFigura: number
  ultimaRolagem: number
  /** Aparência dos dados 3D dele e quantos arquivos já mandou para ela. */
  pele?: Pele
  arquivosDoDado: number
  /** Quantas vezes pediu cada mapa animado: só o último pedido vale. */
  envios: Map<string, number>
  ultimoTrecho: number
  /** Pedido de troca de figura e a imagem dele: chegam por canais diferentes, em qualquer ordem. */
  pedidoFigura?: { id: string; imagem: string }
  figura?: { imagem: string; blob: Blob }
  /** Mudanças no quadro à espera da imagem delas, que vem pelo outro canal. */
  esperaImagem?: { caso: string; mudanca: MudancaQuadro }[]
  /** Cena que ele está vendo, e o que já recebeu dela. */
  cenaId?: string
  recebido: Recebido
  /** Tokens que ele está movendo (chaves de `parados`): olham de onde saíram até parar. */
  movendo: Set<string>
  /** Início da régua (ou do arrasto) em uso. */
  medindo: { x: number; y: number } | null
  /** Token que ele está mirando. */
  alvo?: string
  pararDepois?: ReturnType<typeof setTimeout>
  corrigirDepois?: ReturnType<typeof setTimeout>
  /** Últimos testes, investigação e contadores mandados a ele: só vai de novo o que mudou. */
  jogo?: string
}

/** O que cada um vê numa cena com jogadores. Uma por cena: o que já foi calculado para uma não serve na outra. */
interface VistasDaCena {
  observador: Observador
  cortador: Cortador
  depois?: ReturnType<typeof setTimeout>
  andouDeNovo: boolean
  /** Quantas vezes a cena foi para todos. */
  envios: number
}

/** Quem atacou (o mesmo personagem pode estar em mais de uma cena) e até onde o ataque chega. */
export interface AlcanceDoDano {
  tokens: string[]
  chave: ChaveAlcance
}

/** O que a rolagem tem a mais no navegador do mestre: nada disto vai para os jogadores. */
export interface SoDoMestre {
  /** O que dá para tirar dos PV. */
  dano?: number
  /** Até onde o ataque chega. */
  alcance?: AlcanceDoDano
  /** O total do ataque e o dano por tipo, para comparar com a Defesa e as resistências. */
  golpe?: Golpe
  /** O teste de resistência que o ritual pede. */
  ritual?: RitualNaMesa
  /** O veneno que estava na arma: chave de `perigos.ts`. */
  veneno?: string
  /** Vários ataques de uma vez: voltam ao cartão pelo histórico. */
  ataques?: AtaquesRolados
}

/** Um dos ataques rolados juntos. */
export interface AtaqueRolado {
  id: number
  /** Token e nome de quem atacou. */
  de: string
  nome: string
  alvo: string
  critico: boolean
  dano: number
  /** Sem teste de ataque: o dano é direto. */
  golpe?: Golpe
  corpoACorpo: boolean | null
}

export interface AtaquesRolados {
  cena: string
  linhas: AtaqueRolado[]
}

/** O que desconta do dano, na forma do catálogo ("Corte 5"). */
export type DefesasDano = Pick<AmeacaCatalogo, 'resistencias' | 'vulnerabilidades' | 'imunidades'>

/** Teste de resistência contra uma área. */
export type ChaveResistencia = 'fortitude' | 'reflexos' | 'vontade'

/** Dano de uma área de efeito, rolado uma vez para todos. */
export interface AreaDeDano {
  expressao: string
  /** '' = sem tipo. */
  tipo: string
  /** Null = ninguém testa. */
  teste: { chave: ChaveResistencia; dt: number } | null
}

/** Ficha da campanha, no que interessa à mesa. */
/** Um efeito do começo da vez, à espera de o mestre confirmar. */
export interface LinhaDoComeco extends EfeitoDoComeco {
  id: number
  cena: string
  token: string
}

const lugaresDe = (tokens: Token[]) => new Map(tokens.map((t) => [t.id, { x: t.x, y: t.y }]))

export interface PerigoRolado {
  id: number
  /** Tentou sair de uma área que segura: para onde cada um ia, se passar. */
  saida?: Map<string, { x: number; y: number }>
  chave: string
  cena: string
  linhas: LinhaDoPerigo[]
}

export interface EspecialUsado {
  id: number
  /** O perigo que ela é (`especiais.ts`). */
  chave: string
  titulo: string
  token: string
  cena: string
  alcance?: ChaveAlcance
  /** Pega todos os personagens no alcance. */
  todos: boolean
  alvo?: string
  /** O dano que a ficha já rolou. */
  valor?: number
}

export interface RitualLancado {
  id: number
  titulo: string
  de: string[]
  alvos: string[]
  cena: string
  alcance?: AlcanceDoDano
  ritual: RitualNaMesa
  /** Dano rolado; 0 = sem dano ao conjurar. */
  valor: number
}

export interface FichaMesa {
  id: string
  nome: string
  foto: string
  pv: { atual: number; max: number }
  temporaria: VidaTemporaria[]
  /** Trecho da música tema: o documento dele na conta. */
  tema: string | null
  /** SAN e PE, ou PD: só para o mestre. */
  recursos: RecursoEscudo[]
  condicoes: string[]
  perigos: PerigoNaFicha[]
  /** Rituais sustentados por ela, pelo id do catálogo. */
  sustenta: string[]
  /** Efeitos de ritual ligados nela. */
  comRituais: string[]
  /** Elemento da afinidade; '' = nenhum. */
  afinidade: string
  iniciativa: { valorAtributo: number; bonus: number }
  resistencias: Record<ChaveResistencia, TesteMesa>
  vigor: number
  atributos: Record<string, number>
  pericias: Record<string, PericiaDaFicha>
  /** Habilidades que mudam a perseguição e a furtividade. */
  jeitos: string[]
  /** Afinidade de Instintos Sanguinários: não é flanqueado nem fica desprevenido. */
  alerta: boolean
  nex: number
  /** O que desconta do dano mental. */
  mental: number
  /** Dados a mais em Vontade contra medo: Cicatrizes Psicológicas, jogando com Determinação. */
  contraMedo: number
  /** Soma ao teste contra a presença (Aura de Confiança de um aliado). */
  contraPresenca: number
  /** Habilidades desta ficha que ajudam os aliados. */
  ajudas: ChaveAjuda[]
  /** Rituais dela que deixam algo num aliado, pelo id do catálogo. */
  fortalecem: string[]
  defesasDano: DefesasDano
  /** Turnos que começou morrendo: as marcas da ficha. */
  turnosMorrendo: number
  /** Null = sem o treinamento que a defesa especial pede. */
  bloqueio: number | null
  esquiva: number | null
  /** Treinado em Luta: pode contra-atacar. */
  contraAtaca: boolean
  /** O dono deixa o mestre mudar a ficha. */
  editavel: boolean
  defesa: number
  /** Até onde chega cada ataque, pelo nome. */
  alcances: Map<string, ChaveAlcance | null>
  /** Os rituais que pedem teste de resistência, pelo nome que aparece na rolagem. */
  rituais: Map<string, RitualNaMesa>
  /** Outros números da ficha, só para o mestre. */
  resumo: string
  /** Conta e nome do dono. */
  dono: string | null
  nomeDono: string
}

function resumir(agente: Agente): Pick<FichaMesa, 'recursos' | 'resumo' | 'bloqueio' | 'esquiva' | 'contraAtaca'> {
  const { recursos, defesa, bloqueio, esquiva } = resumoEscudo(agente)
  const treinado = (pericia: string) => (agente.skills[pericia]?.training ?? 0) > 0
  return {
    bloqueio: treinado('fortitude') ? bloqueio : null,
    esquiva: treinado('reflexos') ? esquiva : null,
    contraAtaca: treinado('luta'),
    recursos: recursos.filter((r) => r.chave !== 'pv'),
    resumo: `Defesa ${defesa} · Bloqueio ${bloqueio} · Esquiva ${esquiva}`,
  }
}

/** Cada jogador pode ver uma parte da cena. */
const temNevoa = (cena: Cena) => cena.nevoa.ligada || cena.visaoLigada

const porNome = (lista: Modelo[]) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))

export interface CenaDaLista {
  id: string
  nome: string
  pasta: string
  /** Hash do mapa, para a miniatura. */
  mapa: string | null
}

/** Uma linha das listas do mestre: cena, imagem da biblioteca ou modelo de token. */
export interface Guardado {
  id: string
  nome: string
  pasta: string
  imagem: string | null
  video?: boolean
  /** Do token, em quadrados. */
  lado: number
  modelo?: Modelo
}

/** Como terminou uma importação. */
export interface ResultadoImportacao {
  /** Como cada imagem ficou na biblioteca. */
  hashes: Map<string, string>
  novos: number
  repetidos: number
  falhas: { nome: string; motivo: string }[]
  /** Acabou o espaço do aparelho no meio. */
  semEspaco: boolean
}

function mapaNaCena(c: Cena, item: guarda.ItemBiblioteca) {
  c.mapa = { imagem: item.hash, largura: item.largura, altura: item.altura, video: !!item.video, ...(item.animada ? { animada: true } : {}) }
  c.mapas = []
  delete c.origem
  Object.assign(c.grade, { tamanho: tamanhoGradeInicial(item.largura, item.altura), x: 0, y: 0 })
}

export class SalaMestre extends Sala {
  readonly mestre = true
  /** Jogadores sem sinal, ainda na lista porque podem voltar sozinhos. */
  semSinal = $state<string[]>([])
  /** A mesa foi aberta em outra aba ou aparelho, que passou a valer no lugar desta. */
  substituida = $state(false)
  cenas = $state.raw<CenaDaLista[]>([])
  /** Cena aberta na tela do mestre. */
  cenaId = $state('')
  /** Cena do grupo: a dos jogadores que não estão em `lugares`. */
  cenaNoArId = $state('')
  /** Com o grupo dividido, quem está em outra cena. */
  lugares = $state.raw<Lugar[]>([])
  /** Todas as cenas em que há jogadores. */
  readonly cenasNoAr: string[] = $derived([...new Set([this.cenaNoArId, ...this.lugares.map((l) => l.cena)])])
  readonly dividido = $derived(this.lugares.length > 0)
  /** O mestre está mexendo numa cena que nenhum jogador vê. */
  readonly preparando = $derived(!this.cenasNoAr.includes(this.cenaId))
  biblioteca = $state<guarda.ItemBiblioteca[]>([])
  fichas = $state.raw<FichaMesa[]>([])
  /** Anotações que só o mestre vê. */
  notas = $state('')
  /** Os jogadores veem os PV dos tokens; começa desligado. */
  mostrarPv = $state(false)
  /** Os jogadores veem quem está com metade dos PV ou menos, sem o número. */
  mostrarMachucado = $state(true)
  aoErro: (titulo: string, e: unknown) => void = () => {}
  /** Fichas que entraram na campanha com a mesa aberta. */
  aoEntrarFicha: (nome: string) => void = () => {}
  podeDesfazer = $state(false)
  podeRefazer = $state(false)

  private readonly sessaoBase = gerarCodigo(16)
  private sessao = this.sessaoBase
  private jogadores = new Map<string, Jogador>()
  private paradas: Unsubscribe[] = []
  private salvarNoAr: ReturnType<typeof setTimeout> | undefined
  private salvarDepois: ReturnType<typeof setTimeout> | undefined
  private enviarDepois: ReturnType<typeof setTimeout> | undefined
  /** Cenas que esperam o próximo envio e a próxima gravação. */
  private aEnviar = new Set<string>()
  private aGravar = new Set<string>()
  private encerrada = false
  private salvas = new Map<string, guarda.CenaSalva>()
  private historico = new Historico<Cena>()

  /** Cada jogador pode trocar a figura do próprio token. */
  jogadoresTrocamFigura = $state(false)
  /** Quando os jogadores movem os tokens. */
  movimento = $state<guarda.Movimento>('livre')
  /** Tokens guardados para usar de novo: os modelos desta campanha e as criaturas do mestre, que servem em todas. */
  modelos = $state.raw<Modelo[]>([])
  /** Tipos de luz desta campanha. */
  tiposDeLuz = $state.raw<TipoLuz[]>(lerTipos(undefined))
  private mudouTipos = false

  /** Muda a lista; `mudado` = o tipo que era e como ficou, para as luzes desta cena que o usam. */
  async mudarTiposDeLuz(lista: TipoLuz[] | null, mudado?: { antes: TipoLuz; agora: TipoLuz }) {
    this.tiposDeLuz = lerTipos(lista)
    this.mudouTipos = !!lista
    if (mudado) this.alterar((c) => acompanharTipo(c, mudado.antes, mudado.agora), `tipo-luz-${mudado.agora.id}`)
    await this.salvarOpcoes()
  }

  podeMudarLuz(token: Token) {
    return !!fonteDe(token)
  }

  /** Faz parte do movimento: sai junto com ele no Desfazer. */
  protected virarAoAndar(token: Token, rumo: number) {
    token.fonte!.rumo = rumo
  }

  apontarLuz(token: Token, rumo: number) {
    if (token.fonte) this.alterar(() => (token.fonte!.rumo = rumo), `rumo-${token.id}`)
  }

  /** Pastas de cada lista, com as vazias. */
  pastas = $state.raw<Pastas>(semPastas())
  /** Tokens copiados, prontos para colar. */
  copiados = $state.raw<Token[]>([])

  podeMover(token: Token) {
    return !token.fixo
  }

  /** Todos os tokens que são de alguém: é o que se vê sem ser dono de nenhum. */
  get olhos(): string[] {
    void this.pessoas
    if (this.vendoToken && this.cena.tokens.some((t) => t.id === this.vendoToken)) return [this.vendoToken]
    const nome = this.vendoComo
    const jogador = nome === null ? undefined : [...this.jogadores.values()].find((j) => j.nome === nome)
    return this.olhosEm(this.cena, nome === null ? undefined : { nome, uid: jogador?.uid })
  }

  /** Na conferência do que os jogadores veem: o nome de um deles, ou null = todos juntos. */
  vendoComo = $state<string | null>(null)
  /** Na mesma conferência, o que um só token vê, com ou sem dono. */
  vendoToken = $state<string | null>(null)

  private olhosEm(cena: Cena, jogador?: Pick<Jogador, 'nome' | 'uid'>): string[] {
    const visiveis = cena.tokens.filter((t) => !t.oculto)
    const seus = visiveis.filter((t) => jogador?.nome && ehDono(t, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(t)?.dono ?? undefined))
    return (seus.length ? seus : visiveis.filter((t) => t.dono || t.fichaId)).map((t) => t.id)
  }

  private pendencias: Pendencias

  constructor(
    private db: Firestore,
    readonly mesa: sinal.Mesa,
  ) {
    super()
    this.pendencias = new Pendencias(mesa.campaignId, (e) => this.aoErro('Não foi possível guardar as mudanças das fichas neste aparelho', e))
  }

  async iniciar() {
    await this.lerCenas()
    this.biblioteca = await guarda.listarBiblioteca()
    this.completarPastas()
    if (this.encerrada) return
    this.musicas.conferir()
    this.conferirCopia()
    void this.lerCatalogo()
    // O mapa já está neste aparelho: a mesa abre sem esperar a conta, e continua se a internet cair.
    this.paradas.push(aoMudarInternet((fora) => void (fora ? this.usarFichasGuardadas() : this.abrirParaTodos())))
    if (internet.fora) await this.usarFichasGuardadas()
    else void this.abrirParaTodos()
  }

  // ---------- Internet ----------

  /** Mudanças feitas sem internet que acabaram de ir para a conta. */
  aoEnviar: (envio: Envio, nomes: (ids: string[]) => string[]) => void = () => {}
  /** Quantas vezes a mesa se abriu para os jogadores: uma por volta da internet. */
  private aberturas = 0
  private tentarAbrir: ReturnType<typeof setTimeout> | undefined
  private enviarDeNovo: ReturnType<typeof setTimeout> | undefined
  private pararEntradas: Unsubscribe | undefined
  private acompanhando = false

  /** Avisa na conta que a mesa está aberta e recebe os jogadores. De novo a cada vez que a internet volta. */
  private async abrirParaTodos() {
    const vez = ++this.aberturas
    const vale = () => vez === this.aberturas && !this.encerrada && !this.substituida
    clearTimeout(this.tentarAbrir)
    try {
      if (vez > 1) await sinal.religar(this.db)
      if (this.acompanhando) {
        // Enquanto este aparelho estava sem internet, o mestre pode ter aberto a mesa em outro.
        const agora = await comInternet(() => sinal.obterMesa(this.db, this.mesa.id))
        if (vale() && agora?.aberta && !sinal.mesmaSessao(agora.aberta, this.sessao)) return this.trocada()
      }
      await comInternet(() => sinal.limparEntradas(this.db, this.mesa.id))
      if (!vale()) return
      this.sessao = vez > 1 ? `${this.sessaoBase}.${vez}` : this.sessaoBase
      await comInternet(() => sinal.marcarAberta(this.db, this.mesa.id, this.sessao))
      if (!vale()) return
      this.pararEntradas?.()
      this.pararEntradas = sinal.observarEntradas(this.db, this.mesa.id, this.sessao, (id, oferta, uid) => this.receberJogador(id, oferta, uid), this.perdeuConexao)
      this.acompanhar()
      await this.enviarPendencias()
    } catch (e) {
      if (!vale() || internet.fora) return // tenta de novo quando ela voltar
      if (vez === 1 || !ehFaltaDeInternet(e)) this.aoErro('A mesa ainda não abriu para os jogadores', e)
      this.tentarAbrir = setTimeout(() => this.abrirParaTodos(), 15_000)
    }
  }

  private readonly perdeuConexao = (e: unknown) => this.aoErro('A mesa perdeu a conexão', e)

  /** Outra janela ou aparelho passou a valer no lugar desta. */
  private trocada() {
    // Grava já o que falta: depois disto, esta janela não escreve mais nada.
    this.gravar()
    this.substituida = true
    this.desligar()
  }

  private async usarFichasGuardadas() {
    if (this.fichasLidas) return
    const lista = await this.pendencias.guardadas().catch((e) => (console.error('Falha ao ler as fichas guardadas', e), []))
    if (!this.fichasLidas && !this.encerrada) await this.lerFichas(lista)
  }

  private async enviarPendencias() {
    const envio = await this.pendencias.enviar(this.db)
    if (envio.fichas.length || envio.recusadas.length) this.aoEnviar(envio, (ids) => this.fichas.filter((f) => ids.includes(f.id)).map((f) => f.nome))
    for (const id of envio.fichas) this.avisarFicha(id)
    clearTimeout(this.enviarDeNovo)
    if (!this.pendencias.vazio && !internet.fora && !this.encerrada) this.enviarDeNovo = setTimeout(() => void this.enviarPendencias(), 15_000)
  }

  private acompanhar() {
    if (this.acompanhando) return
    this.acompanhando = true
    this.paradas.push(
      () => this.pararEntradas?.(),
      sinal.observarMesa(
        this.db,
        this.mesa.id,
        (m) => {
          if (sinal.mesmaSessao(m?.aberta ?? null, this.sessao) || this.encerrada) return
          this.trocada()
        },
        this.perdeuConexao,
      ),
      observarFichasDaCampanha(this.db, this.mesa.campaignId, (lista) => void this.receberFichas(lista), (e) =>
        console.error('Falha ao acompanhar as fichas na mesa', e),
      ),
      // Só as rolagens públicas: as secretas do mestre nunca vão para a mesa.
      observarLog(this.db, this.mesa.campaignId, false, false, ({ novas }) => novas.forEach((n) => this.jaMostradas.delete(String(n.id)) || this.receberRolagem(n)), (e) =>
        console.error('Falha ao acompanhar as rolagens na mesa', e),
      ),
    )
  }

  // ---------- Cenas ----------

  private async lerCenas() {
    const campanhaId = this.mesa.campaignId
    const lista = await guarda.listarCenas(campanhaId)
    if (!lista.length) {
      const nova = this.cenaNova('Cena 1')
      await guarda.salvarCena(nova)
      lista.push(nova)
    }
    this.salvas = new Map(lista.map((c) => [c.id, c]))
    const opcoes = await guarda.lerOpcoes(campanhaId)
    this.mostrarPv = opcoes?.mostrarPv ?? false
    this.mostrarMachucado = opcoes?.mostrarMachucado ?? true
    this.jogadoresDesenham = opcoes?.jogadoresDesenham ?? false
    this.movimento = opcoes?.movimento ?? 'livre'
    this.animacoes = opcoes?.animacoes ?? true
    this.jogadoresTrocamFigura = opcoes?.jogadoresTrocamFigura ?? false
    this.pausada = opcoes?.pausada ?? false
    this.diario = opcoes?.diario ?? ''
    this.notas = opcoes?.notas ?? ''
    this.pistas = opcoes?.pistas ?? []
    this.tiposDeLuz = lerTipos(opcoes?.tiposDeLuz)
    this.mudouTipos = !!opcoes?.tiposDeLuz
    this.musicas.listas = await guarda.listarMusicas()
    this.musicas.doCombate = opcoes?.musicaCombate ?? ''
    this.musicas.volume = opcoes?.musicaVolume ?? this.musicas.volume
    this.musicas.temaNoCritico = opcoes?.temaNoCritico ?? false
    this.copia = { copiaEm: opcoes?.copiaEm, copiaAdiadaEm: opcoes?.copiaAdiadaEm }
    this.modelos = porNome([...(opcoes?.modelos ?? []), ...(await guarda.listarCriaturas())].flatMap((t) => consertar(modeloSchema, t) ?? []))
    // Antes do resto: abrir a cena já grava as opções, e as pastas vazias se perderiam.
    this.pastas = await guarda.lerPastas(campanhaId)
    const comDefeito = lista.filter((c) => c.original !== undefined && !c.avisada)
    if (comDefeito.length) {
      for (const c of comDefeito) c.avisada = true
      this.aoErro('Parte da mesa não pôde ser lida', new Error(`Confira a cena ${comDefeito.map((c) => `"${c.nome}"`).join(', ')}: o que estava com defeito ficou de fora.`))
    }
    const noAr = this.salvas.get(opcoes?.cenaId ?? '') ?? lista[0]
    this.cenaNoArId = noAr.id
    this.lugares = (opcoes?.lugares ?? []).filter((l) => l.cena !== noAr.id && this.salvas.has(l.cena))
    this.jogo.abrir(opcoes?.jogo ?? {})
    this.presencas = (opcoes?.presencas ?? []).filter((p) => this.salvas.has(p.cena))
    // Quem já estava no mapa antes de haver este aviso não conta como criatura que apareceu agora.
    this.presencasVistas = new Set(opcoes?.presencasVistas ?? this.cenasNoAr.flatMap((id) => (temNevoa(this.salvas.get(id)!.cena) ? [] : this.salvas.get(id)!.cena.tokens.filter((t) => t.ameaca && !t.oculto).map((t) => this.chaveParado(id, t.id)))))
    await this.mostrarCena(noAr)
    this.listarNomes()
  }

  private cenaNova(nome: string, cena = cenaVazia()): guarda.CenaSalva {
    return { id: gerarCodigo(12), campanhaId: this.mesa.campaignId, nome: nome.trim().slice(0, 80), criadaEm: new Date().toISOString(), cena }
  }

  private listarNomes() {
    this.cenas = [...this.salvas.values()].map(({ id, nome, pasta, cena }) => ({ id, nome, pasta: pasta ?? '', mapa: (id === this.cenaId ? this.cena : cena).mapa?.imagem ?? null }))
  }

  private async mostrarCena(c: guarda.CenaSalva) {
    await this.carregarImagens(imagensDaCena(c.cena))
    // As imagens podem demorar, e os jogadores continuam mexendo: o que mudou até aqui é gravado antes da troca.
    if (this.aEnviar.size) this.enviarCena([...this.aEnviar])
    this.gravar()
    this.medir(null)
    this.reguas = []
    this.rastros = []
    const cena = structuredClone(c.cena)
    this.arrastando = []
    this.arrasto = null
    this.cenaId = c.id
    this.cena = cena
    this.alvos = this.alvosEm(c.id)
    this.historico.limpar()
    this.verHistorico()
    this.aplicarFichas(this.cena)
    this.listarNomes()
    this.musicaDaCena = c.musica ?? ''
    this.conferirMusica()
    await this.ajustarFormatos()
    await this.salvarOpcoes()
  }

  /** Tokens com imagem de fundo transparente ficam sem a bolinha, a não ser que o mestre a tenha pedido. */
  private async ajustarFormatos() {
    const cena = this.cena
    for (const t of cena.tokens) {
      if (t.imagem && !t.formatoEscolhido && t.formato === 'circulo' && (await this.transparente(t.imagem))) t.formato = 'livre'
    }
    if (this.cena === cena) this.publicar()
  }

  private transparentes = new Map<string, boolean>()

  private async transparente(hash: string): Promise<boolean> {
    let sim = this.transparentes.get(hash)
    if (sim === undefined) {
      const img = await guarda.obterImagem(hash)
      sim = !!img && (await temTransparencia(img.blob).catch(() => false))
      this.transparentes.set(hash, sim)
    }
    return sim
  }

  /** A cena como está agora, esteja ela aberta aqui ou não. */
  private viva(id: string): Cena {
    return id === this.cenaId ? this.cena : this.salvas.get(id)!.cena
  }

  /** Cena em que este jogador está. */
  cenaDe(nome: string | null): string {
    return cenaDoNome(this.lugares, this.cenaNoArId, nome)
  }

  /** Mudança que veio dos jogadores ou das fichas: vale na cena deles, que pode não ser a aberta aqui. */
  private mudarEm(id: string, mudar: (cena: Cena) => void, chave?: string) {
    if (id === this.cenaId) return this.alterar(mudar, chave)
    this.mudarSemDesfazer(id, mudar)
  }

  private mudarSemDesfazer(id: string, mudar: (cena: Cena) => void) {
    mudar(this.viva(id))
    if (id === this.cenaId) return this.publicar()
    this.gravarOutraDepois(id)
    this.agendarEnvio(id)
  }

  /** Grava uma cena que não é a aberta aqui. */
  private gravarOutraDepois(id: string) {
    this.aGravar.add(id)
    clearTimeout(this.salvarNoAr)
    this.salvarNoAr = setTimeout(() => this.gravarOutras(), 400)
  }

  private gravarOutras() {
    clearTimeout(this.salvarNoAr)
    for (const id of this.aGravar) {
      const salva = this.salvas.get(id)
      if (salva) this.guardarCena(salva)
    }
    this.aGravar.clear()
  }

  private salvarOpcoes() {
    return guarda.salvarOpcoes({ campanhaId: this.mesa.campaignId, cenaId: this.cenaNoArId, lugares: this.lugares, mostrarPv: this.mostrarPv, mostrarMachucado: this.mostrarMachucado, jogadoresDesenham: this.jogadoresDesenham, jogadoresTrocamFigura: this.jogadoresTrocamFigura, movimento: this.movimento, animacoes: this.animacoes, pausada: this.pausada, diario: this.diario, notas: this.notas, pistas: this.pistas, modelos: this.modelos.filter((m) => !m.criatura), tiposDeLuz: this.mudouTipos ? this.tiposDeLuz : undefined, pastas: { cena: this.pastas.cena }, presencas: $state.snapshot(this.presencas), presencasVistas: [...this.presencasVistas].slice(-1000), jogo: this.jogo.guardar(), musicaCombate: this.musicas.doCombate, musicaVolume: this.musicas.volume, temaNoCritico: this.musicas.temaNoCritico, ...this.copia })
  }

  /** Mostra ou esconde os PV para os jogadores, em todas as cenas da campanha. */
  async mudarMostrarPv(mostrar: boolean) {
    this.mostrarPv = mostrar
    this.enviarCena()
    await this.salvarOpcoes()
  }

  async mudarMostrarMachucado(mostrar: boolean) {
    this.mostrarMachucado = mostrar
    this.enviarCena()
    await this.salvarOpcoes()
  }

  private diarioDepois: ReturnType<typeof setTimeout> | undefined

  mudarDiario(texto: string) {
    this.diario = texto.slice(0, LETRAS_DIARIO)
    this.gravarDiarioDepois()
  }

  mudarNotas(texto: string) {
    this.notas = texto.slice(0, LETRAS_DIARIO)
    this.gravarDiarioDepois()
  }

  /** Acrescenta um trecho no fim, na sessão de hoje. */
  anotar(onde: 'diario' | 'notas', trecho: string) {
    const novo = acrescentar(this[onde], trecho, new Date())
    if (novo.length > LETRAS_DIARIO) return this.aoErro('O diário está cheio', new Error('Apague uma parte antiga para continuar anotando.'))
    if (onde === 'diario') this.mudarDiario(novo)
    else this.mudarNotas(novo)
  }

  private gravarDiarioDepois() {
    clearTimeout(this.diarioDepois)
    this.diarioDepois = setTimeout(() => this.gravarDiario(), 400)
  }

  private gravarDiario() {
    if (this.diarioDepois === undefined) return
    clearTimeout(this.diarioDepois)
    this.diarioDepois = undefined
    this.repassar({ t: 'diario', texto: this.diario })
    this.salvarOpcoes().catch((e) => this.aoErro('Não foi possível salvar o diário neste aparelho', e))
  }

  async mudarTrocamFigura(podem: boolean) {
    this.jogadoresTrocamFigura = podem
    this.enviarCena()
    await this.salvarOpcoes()
  }

  async mudarMovimento(quando: guarda.Movimento) {
    this.movimento = quando
    this.enviarCena()
    await this.salvarOpcoes()
  }

  async mudarJogadoresDesenham(podem: boolean) {
    this.jogadoresDesenham = podem
    this.enviarCena()
    await this.salvarOpcoes()
  }

  semPv(token: Token): boolean {
    return this.mostrarMachucado && token.pvVisivel && !!token.pv && token.pv.atual <= 0
  }

  machucado(token: Token): boolean {
    return this.mostrarMachucado && token.pvVisivel && metadeDosPv(token)
  }

  async carregarImagens(hashes: string[]) {
    for (const hash of hashes) {
      if (this.imagens[hash]) continue
      const img = await guarda.obterImagem(hash)
      if (img && !this.encerrada) this.mostrarImagem(hash, img.blob)
      if (img && vaiInteiro({ video: !!img.video, animada: img.animada })) this.levePronto(hash)
    }
  }

  private leves = new Map<string, Promise<MapaLeve>>()
  /** Fazendo a versão leve de um mapa agora. */
  preparandoMapa = $state(false)
  /** Uma conversão por vez: cada uma ocupa o computador inteiro por alguns segundos. */
  private convertendo: Promise<unknown> = Promise.resolve()

  /** A versão do mapa animado que vai para os jogadores. Fica pronta já ao adicionar o mapa, e guardada. */
  private levePronto(hash: string): Promise<MapaLeve> {
    let pronto = this.leves.get(hash)
    if (!pronto) {
      pronto = this.convertendo.then(() => this.prepararLeve(hash))
      this.convertendo = pronto
      this.leves.set(hash, pronto)
    }
    return pronto
  }

  /** Nunca falha: sem versão leve, vai o original. */
  private async prepararLeve(hash: string): Promise<MapaLeve> {
    const nada: MapaLeve = { hash, versao: 'original', previa: null, leve: null }
    if (this.encerrada) return nada
    const guardada = await lerLeve(hash)
    if (guardada) return guardada
    const img = await guarda.obterImagem(hash).catch(() => null)
    if (!img) return nada
    const falhou = (oque: string) => (e: unknown) => (console.warn(oque, e), null)
    const previa = await fazerPrevia(img.blob).catch(falhou('Mapa animado sem imagem parada'))
    this.previasProntas.set(hash, previa)
    // O conversor só é baixado por quem tem mapa animado pesado; sem internet, fica para outra vez.
    const conversor = await import('./leve').catch(falhou('Conversor de mapas indisponível'))
    if (!conversor) return { ...nada, previa }
    this.preparandoMapa = true
    const leve = await conversor
      .fazerLeve(img.blob, AbortSignal.timeout(ESPERA_CONVERSAO))
      .catch(falhou('Mapa animado sem versão leve'))
      .finally(() => (this.preparandoMapa = false))
    const pronto = { hash, versao: leve ? gerarCodigo(12) : 'original', previa, leve }
    await salvarLeve(pronto)
    return pronto
  }

  /** A imagem parada fica pronta bem antes da versão leve. */
  private previasProntas = new Map<string, Blob | null>()

  private async mandarMapaAnimado(jogador: Jogador, m: Extract<MensagemJogador, { t: 'pedir' }>, precisa: () => boolean) {
    const hash = m.imagem
    const { ligacao } = jogador
    const original = await guarda.obterImagem(hash)
    if (!original) return
    const pronto = this.levePronto(hash)
    if (m.previa) {
      const previa = this.previasProntas.get(hash) ?? (await lerLeve(hash))?.previa ?? (await fazerPrevia(original.blob).catch(() => null))
      if (previa) ligacao.enviarImagem(hash, previa, { previa: true }, precisa)
    }
    if (m.arquivo === false) return
    // Pedir de novo, ou desistir, cancela o envio que estava no meio.
    const vez = (jogador.envios.get(hash) ?? 0) + 1
    jogador.envios.set(hash, vez)
    const { leve, versao } = await pronto
    const usaLeve = leve && !(m.semWebm && leve.type === 'video/webm')
    const blob = usaLeve ? leve : original.blob
    const daVersao = usaLeve ? versao : 'original'
    const desde = m.tem?.versao === daVersao && m.tem.bytes < blob.size ? m.tem.bytes : 0
    ligacao.enviarImagem(hash, blob, { versao: daVersao, desde }, () => jogador.envios.get(hash) === vez && this.animacoes && precisa())
  }

  async mudarAnimacoes(ligadas: boolean) {
    this.animacoes = ligadas
    this.enviarCena()
    await this.salvarOpcoes()
  }

  /** Abre a cena só na tela do mestre; os jogadores continuam na deles até `mostrarAosJogadores`. */
  async trocarCena(id: string) {
    const destino = this.salvas.get(id)
    if (!destino || id === this.cenaId) return
    await this.mostrarCena(destino)
  }

  /** Leva todos os jogadores para a cena aberta aqui. */
  async mostrarAosJogadores() {
    if (this.cenaNoArId === this.cenaId && !this.dividido) return
    await this.mudarQuemVe({ lugares: [], principal: this.cenaId })
  }

  /** Muda a cena de cada jogador e manda a todos o que passam a ver. */
  private async mudarQuemVe({ lugares, principal }: { lugares: Lugar[]; principal: string }) {
    this.gravarOutras()
    this.reguas = []
    this.rastros = []
    this.cenaNoArId = principal
    this.lugares = lugares
    // O que era só das cenas que ficaram vazias.
    for (const id of [...this.vistas.keys()]) if (!this.cenasNoAr.includes(id)) this.soltarVistas(id)
    this.alvos = this.alvosEm(this.cenaId)
    this.enviarCena()
    this.conferirMusica()
    await this.salvarOpcoes()
  }

  // ---------- Grupo dividido ----------

  /** Todos os que já entraram nesta sessão, com a conta: o personagem de quem caiu também é achado pela ficha. */
  private conhecidos = new Map<string, string | undefined>()

  /** Jogadores de cada cena: os que estão na mesa e os que ficaram em outra cena ao sair. */
  get turmas(): { cena: string; nomes: string[] }[] {
    const nomes = this.jogadoresConhecidos
    return this.cenasNoAr.map((cena) => ({ cena, nomes: nomes.filter((n) => this.cenaDe(n) === cena) }))
  }

  get jogadoresConhecidos(): string[] {
    const nomes = [...this.pessoas, ...this.lugares.map((l) => l.nome)]
    return nomes.filter((n, i) => nomes.findIndex((o) => mesmoNome(n, o)) === i).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }

  /** Os tokens escolhidos saem de uma cena e chegam à outra. Não entra no desfazer, que só conhece uma das duas. */
  private levarTokens(origem: string, destino: string, escolher: (t: Token) => boolean, ponto?: { x: number; y: number }) {
    const vao = quemVai($state.snapshot(this.viva(origem)) as Cena, escolher)
    if (!vao.length) return
    const { x, y, pino } = ponto ? { ...ponto, pino: false } : chegada(this.viva(destino), origem)
    this.mudarSemDesfazer(destino, (c) => chegar(c, vao, x, y, pino, () => gerarCodigo(12)))
    this.mudarSemDesfazer(origem, (c) => tirarTokens(c, vao.map((t) => t.id)))
    this.carregarImagens(destino === this.cenaId ? vao.flatMap((t) => t.imagem ?? []) : []).catch((e) => console.error('Falha ao ler as figuras', e))
    this.historico.limpar()
    this.verHistorico()
  }

  /** Numa cena sem jogadores podem ter ficado personagens de antes, que agora estão em outra: saem de lá. */
  private tirarRepetidos(destino: string) {
    if (this.cenasNoAr.includes(destino)) return
    const emOutras = this.cenasNoAr.flatMap((id) => this.viva(id).tokens.filter(ehPersonagem))
    const repetidos = this.viva(destino).tokens.filter((t) => ehPersonagem(t) && emOutras.some((o) => mesmoPersonagem(o, t)))
    if (repetidos.length) this.mudarSemDesfazer(destino, (c) => tirarTokens(c, repetidos.map((t) => t.id)))
  }

  /** Estes jogadores e os personagens deles vão para a cena; os outros continuam onde estão. */
  async mandarPara(nomes: string[], destino: string) {
    if (!this.salvas.has(destino)) return
    const vao = nomes.filter((n) => this.cenaDe(n) !== destino)
    if (!vao.length) return
    const origens = [...new Set(vao.map((n) => this.cenaDe(n)))].map((id) => ({ id, nomes: vao.filter((n) => this.cenaDe(n) === id) }))
    for (const { id, nomes } of origens) {
      const donos = nomes.map((nome) => ({ nome, uid: this.conhecidos.get(nome) }))
      this.levarTokens(id, destino, (t) => donos.some((d) => ehDono(t, d, this.fichaDo(t)?.dono ?? undefined)))
    }
    this.tirarRepetidos(destino)
    let novo = { lugares: mudarLugares(this.lugares, this.cenaNoArId, vao, destino), principal: this.cenaNoArId }
    // Foram todos, um a um: a cena do grupo agora é esta.
    const onde = new Set([...this.conhecidos.keys(), ...this.jogadoresConhecidos].map((n) => cenaDoNome(novo.lugares, novo.principal, n)))
    if (onde.size === 1 && !this.viva(novo.principal).tokens.some(ehPersonagem)) novo = { lugares: [], principal: destino }
    await this.mudarQuemVe(novo)
    this.gravar()
  }

  /** Acaba a divisão: todos vêm para a cena aberta aqui, com os personagens em volta do ponto. */
  async juntarGrupo(x: number, y: number) {
    for (const id of this.cenasNoAr) if (id !== this.cenaId) this.levarTokens(id, this.cenaId, () => true, { x, y })
    await this.mostrarAosJogadores()
    this.gravar()
  }

  async criarCena(nome: string) {
    const nova = this.cenaNova(nome)
    await guarda.salvarCena(nova)
    this.salvas.set(nova.id, nova)
    this.listarNomes()
    await this.trocarCena(nova.id)
  }

  // ---------- Treino de paredes e luz ----------

  /** A cena aberta é a do treino. */
  readonly noTreino: boolean = $derived(ehTreino(this.cena))
  treinoFeito = $state.raw<PassoTreino[]>([])

  /** Abre a cena de treino do começo, só para o mestre. */
  async abrirTreino() {
    const mapa = await this.guardarNaBiblioteca(await desenharMapaTreino(), NOME_TREINO, 'mapa')
    // Sobra de um treino que não foi fechado pelo botão.
    for (const [id, c] of [...this.salvas]) if (ehTreino(c.cena)) await this.apagarCena(id)
    this.treinoFeito = []
    const nova = this.cenaNova(NOME_TREINO, cenaDeTreino(mapa.hash))
    await guarda.salvarCena(nova)
    this.salvas.set(nova.id, nova)
    this.listarNomes()
    await this.trocarCena(nova.id)
  }

  /** Fecha e apaga a cena de treino e o mapa dela; `volta` = cena que estava aberta antes. */
  async sairDoTreino(volta: string | null) {
    const id = this.cenaId
    const mapa = this.cena.mapa?.imagem
    if (volta) await this.trocarCena(volta)
    await this.apagarCena(id)
    if (mapa && !(await guarda.quemUsa(mapa))) await this.apagarDaBiblioteca(mapa)
  }

  /** Uma cena para cada mapa, com o nome dele e numa pasta igual à dele. A cena aberta não muda. */
  async criarCenasDosMapas(hashes: string[]): Promise<string[]> {
    const novas: string[] = []
    for (const item of this.biblioteca.filter((b) => hashes.includes(b.hash))) {
      const nova = this.cenaNova(item.nome)
      mapaNaCena(nova.cena, item)
      if (item.pastas?.mapa) nova.pasta = await this.criarPasta('cena', item.pastas.mapa)
      await guarda.salvarCena(nova)
      this.salvas.set(nova.id, nova)
      novas.push(nova.id)
    }
    this.listarNomes()
    return novas
  }

  /** Cópia da cena aberta, com outro nome. As fichas continuam ligadas aos tokens. */
  async duplicarCena(nome: string) {
    const nova = { ...this.cenaNova(nome, fotografar(this.cena)), musica: this.musicaDaCena }
    await guarda.salvarCena(nova)
    this.salvas.set(nova.id, nova)
    this.listarNomes()
    await this.trocarCena(nova.id)
  }

  async renomearCena(id: string, nome: string) {
    const c = this.salvas.get(id)
    if (!c || !nome.trim()) return
    c.nome = nome.trim().slice(0, 80)
    await guarda.salvarCena(c)
    this.listarNomes()
  }

  // ---------- Pastas ----------

  /** Junta às pastas criadas as que têm alguma coisa dentro. */
  private completarPastas(outras = semPastas()) {
    const da = (tipo: 'mapa' | 'token' | 'imagem') => this.biblioteca.map((b) => b.pastas?.[tipo])
    this.pastas = {
      cena: juntarPastas(this.pastas.cena, outras.cena, [...this.salvas.values()].map((c) => c.pasta)),
      mapa: juntarPastas(this.pastas.mapa, outras.mapa, da('mapa')),
      token: juntarPastas(this.pastas.token, outras.token, da('token'), this.modelos.map((m) => m.pasta)),
      imagem: juntarPastas(this.pastas.imagem, outras.imagem, da('imagem')),
    }
  }

  private async mudarPastas(tipo: TipoPasta, lista: string[]) {
    this.pastas = { ...this.pastas, [tipo]: juntarPastas(lista) }
    await (tipo === 'cena' ? this.salvarOpcoes() : guarda.salvarPastasDaBiblioteca(this.pastas))
  }

  /** Devolve o nome com que ela ficou: o de uma pasta que já existia, se for igual. */
  async criarPasta(tipo: TipoPasta, texto: string): Promise<string> {
    const nome = nomeDePasta(texto, this.pastas[tipo])
    if (lerPasta(nome).nome && !this.pastas[tipo].includes(nome)) await this.mudarPastas(tipo, [...this.pastas[tipo], nome])
    return nome
  }

  /** Cenas pelo id; o resto pelo hash da imagem ou pelo id do modelo. Pasta vazia = fora delas; só o tipo = solto nele. */
  async porNaPasta(tipo: TipoPasta, ids: string[], pasta: string) {
    if (pasta) pasta = await this.criarPasta(tipo, pasta)
    if (tipo === 'cena') {
      for (const id of ids) {
        const c = this.salvas.get(id)
        if (!c || (c.pasta ?? '') === pasta) continue
        c.pasta = pasta
        await guarda.salvarCena(c)
      }
      return this.listarNomes()
    }
    if (tipo === 'token' && this.modelos.some((m) => ids.includes(m.id))) {
      await this.trocarModelos(this.modelos.map((m) => (ids.includes(m.id) ? { ...m, pasta } : m)))
    }
    await this.mudarItens(ids, (b) => ({ pastas: { ...b.pastas, [tipo]: pasta } }))
  }

  /** O que há em cada lista. Nos tokens, os modelos vêm antes das figuras. */
  guardados(tipo: TipoPasta): Guardado[] {
    // O mapa da cena aberta pode ter acabado de mudar.
    if (tipo === 'cena') return this.cenas.map(({ id, nome, pasta, mapa }) => ({ id, nome, pasta, imagem: id === this.cenaId ? (this.cena.mapa?.imagem ?? null) : mapa, lado: 1 }))
    const itens = this.biblioteca
      .filter((b) => b.tipo === tipo || b.tambem?.includes(tipo))
      .map((b) => ({ id: b.hash, nome: b.nome, pasta: b.pastas?.[tipo] ?? '', imagem: b.hash, video: b.video, lado: b.lado ?? 1 }))
    if (tipo !== 'token') return itens
    return [...this.modelos.map((m) => ({ id: m.id, nome: m.nome, pasta: m.pasta, imagem: m.imagem, lado: m.tamanho, modelo: m })), ...itens]
  }

  private naPasta(tipo: TipoPasta, pasta: string): string[] {
    return this.guardados(tipo).filter((g) => g.pasta === pasta).map((g) => g.id)
  }

  /** Com o nome de outra pasta, as duas viram uma. Devolve o nome com que ficou. */
  async renomearPasta(tipo: TipoPasta, de: string, texto: string): Promise<string> {
    const para = nomeDePasta(texto, this.pastas[tipo].filter((p) => p !== de))
    if (!lerPasta(para).nome || para === de) return de
    await this.porNaPasta(tipo, this.naPasta(tipo, de), para)
    await this.mudarPastas(tipo, [...this.pastas[tipo].filter((p) => p !== de), para])
    return para
  }

  /** Apaga só a pasta: o que está nela fica fora das pastas, no mesmo tipo. */
  async apagarPasta(tipo: TipoPasta, pasta: string) {
    await this.porNaPasta(tipo, this.naPasta(tipo, pasta), pastaDoTipo(lerPasta(pasta).tipo))
    await this.mudarPastas(tipo, this.pastas[tipo].filter((p) => p !== pasta))
  }

  /** Põe a cena no lugar de outra da lista, na pasta dela. */
  async moverCena(id: string, para: string) {
    const [c, alvo] = [this.salvas.get(id), this.salvas.get(para)]
    if (!c || !alvo || c === alvo) return
    const lista = [...this.salvas.values()]
    const [de, ate] = [lista.indexOf(c), lista.indexOf(alvo)]
    lista.splice(de, 1)
    lista.splice(ate, 0, c)
    c.pasta = alvo.pasta
    this.salvas = new Map(lista.map((x) => [x.id, x]))
    this.listarNomes()
    for (const [ordem, x] of lista.entries()) {
      if (x.ordem === ordem && x !== c) continue
      x.ordem = ordem
      await guarda.salvarCena(x)
    }
  }

  /** Miniaturas por hash, lidas ou feitas uma de cada vez quando uma lista abre. */
  miniaturas = $state.raw<Record<string, string>>({})
  private fila: Promise<void> = Promise.resolve()

  pedirMiniaturas(hashes: string[]) {
    this.fila = this.fila.then(async () => {
      const videos = new Set(this.biblioteca.filter((b) => b.video).map((b) => b.hash))
      // Aparecem em levas: a lista inteira confere cada mudança, e com centenas de imagens uma por uma pesaria.
      let prontas: Record<string, string> = {}
      let ultima = 0
      const mostrar = () => {
        this.miniaturas = { ...this.miniaturas, ...prontas }
        prontas = {}
        ultima = performance.now()
      }
      for (const hash of new Set(hashes)) {
        if (this.encerrada) break
        if (hash in this.miniaturas || videos.has(hash)) continue
        const mini = (await lerMiniatura(hash)) ?? (await this.novaMiniatura(hash))
        prontas[hash] = mini ? URL.createObjectURL(mini) : ''
        if (performance.now() - ultima > LEVA_MINIATURAS) mostrar()
      }
      if (this.encerrada) for (const url of Object.values(prontas)) URL.revokeObjectURL(url)
      else if (Object.keys(prontas).length) mostrar()
    }).catch((e) => console.error('Falha ao ler as miniaturas', e))
  }

  private async novaMiniatura(hash: string): Promise<Blob | null> {
    const img = await guarda.obterImagem(hash)
    const mini = img && (await fazerMiniatura(img.blob).catch(() => null))
    if (mini) void salvarMiniatura(hash, mini)
    return mini
  }

  /** Vídeo não tem miniatura: a lista mostra o primeiro quadro dele. */
  pedirMiniaturasDe(itens: Guardado[]) {
    const hashes = (video: boolean) => itens.filter((g) => !!g.video === video).flatMap((g) => g.imagem ?? [])
    this.pedirMiniaturas(hashes(false))
    const videos = hashes(true)
    if (videos.length) this.carregarImagens(videos).catch((e) => console.error('Falha ao ler os vídeos', e))
  }

  async apagarCena(id: string) {
    if (this.salvas.size < 2) throw new Error('A mesa precisa de pelo menos uma cena.')
    if (id === this.cenaId) await this.trocarCena(id !== this.cenaNoArId ? this.cenaNoArId : (this.cenasNoAr.find((k) => k !== id) ?? [...this.salvas.keys()].find((k) => k !== id)!))
    // Quem estava nela vai para onde está o grupo; se era a do grupo, para a que ficou aberta aqui.
    if (this.cenasNoAr.includes(id)) await this.mudarQuemVe(mudarTurma(this.lugares, this.cenaNoArId, id, id === this.cenaNoArId ? this.cenaId : this.cenaNoArId))
    this.salvas.delete(id)
    await guarda.apagarCena(id)
    this.listarNomes()
  }

  /**
   * Muda a cena, com direito a desfazer. Com `chave`, mudanças seguidas (digitar, puxar) viram um passo
   * só no desfazer.
   */
  alterar(mudar: (cena: Cena) => void, chave?: string) {
    this.registrar(chave)
    mudar(this.cena)
    levarAreas(this.cena)
    segurarEfeitos(this.cena)
    this.publicar()
  }

  // ---------- Desfazer ----------

  private registrar(chave?: string) {
    this.historico.registrar(() => fotografar(this.cena), chave)
    this.verHistorico()
  }

  protected antesDeMover(chave?: string) {
    this.registrar(chave)
  }

  private verHistorico() {
    this.podeDesfazer = this.historico.podeDesfazer
    this.podeRefazer = this.historico.podeRefazer
  }

  /** PV e condições das fichas não voltam: quem manda neles é a ficha. */
  desfazer() {
    this.voltarPara('desfazer')
  }

  refazer() {
    this.voltarPara('refazer')
  }

  private voltarPara(sentido: 'desfazer' | 'refazer') {
    if (this.arrastando.length) return
    const cena = this.historico[sentido](fotografar(this.cena))
    if (!cena) return
    this.cena = cena
    this.verHistorico()
    this.aplicarFichas(this.cena)
    this.carregarImagens(imagensDaCena(cena)).catch((e) => console.error('Falha ao ler as imagens da cena', e))
    this.publicar()
  }

  /** Grava neste aparelho e manda a cena a todos. */
  private publicar() {
    this.agendarGravacao()
    if (!this.preparando) this.agendarEnvio(this.cenaId)
  }

  private agendarEnvio(id: string) {
    this.aEnviar.add(id)
    this.enviarDepois ??= setTimeout(() => this.enviarCena([...this.aEnviar]), 80)
    // O combate pode ter começado ou acabado.
    this.musicas.conferir()
  }

  private enviarCena(ids = this.cenasNoAr) {
    for (const id of ids) this.aEnviar.delete(id)
    if (!this.aEnviar.size) {
      clearTimeout(this.enviarDepois)
      this.enviarDepois = undefined
    }
    if (this.pausada) return
    for (const id of ids) {
      const quem = this.jogadoresEm(id)
      if (!quem.length) continue
      const cena = fotografar(this.viva(id))
      const vistas = this.vistasDa(id)
      vistas.envios++
      vistas.observador.comecar()
      if (!cena.nevoa.ligada && !cena.visaoLigada) vistas.cortador.soltar()
      for (const j of quem) this.enviarCenaPara(j, cena)
    }
    this.conferirPresencas()
  }

  private jogadoresEm(id: string): Jogador[] {
    return [...this.jogadores.values()].filter((j) => j.nome && this.cenaDe(j.nome) === id)
  }

  // ---------- O que cada jogador pode ver ----------

  private vistas = new Map<string, VistasDaCena>()
  /** De onde olha cada token que um jogador está arrastando: não dá para espiar atrás da parede. */
  private parados = new Map<string, { x: number; y: number }>()
  private ultimaSerie = 0
  /** O que cada um já viu em cada cena, para quem cai e volta ou muda de cena. */
  private vistoPor = new Map<string, Recebido>()

  private vistasDa(id: string): VistasDaCena {
    let v = this.vistas.get(id)
    if (!v) this.vistas.set(id, (v = { observador: new Observador(), cortador: new Cortador(), andouDeNovo: false, envios: 0 }))
    return v
  }

  private soltarVistas(id: string) {
    const v = this.vistas.get(id)
    clearTimeout(v?.depois)
    v?.cortador.soltar()
    this.vistas.delete(id)
  }

  /** Cópias de uma cena têm os mesmos números de token. */
  private chaveParado = (cenaId: string, tokenId: string) => `${cenaId} ${tokenId}`

  /** Alguém andou nesta cena: manda o que passou a aparecer para cada um. */
  private conferirVistas(id: string) {
    if (!this.cenasNoAr.includes(id)) return
    const { nevoa, visaoLigada } = this.viva(id)
    if (!nevoa.ligada && !visaoLigada) return
    const v = this.vistasDa(id)
    if (v.depois !== undefined) return void (v.andouDeNovo = true)
    v.depois = setTimeout(async () => {
      // Um erro no meio não pode deixar as vistas paradas até o fim da sessão.
      try {
        const cena = fotografar(this.viva(id))
        const { envios } = v
        v.observador.comecar()
        for (const j of this.jogadoresEm(id)) {
          // A cena já foi para todos no meio da volta, ou ficou sem ninguém.
          if (this.pausada || envios !== v.envios || this.vistas.get(id) !== v) break
          const agora = new Map(this.viva(id).tokens.map((t) => [t.id, t]))
          for (const t of cena.tokens) Object.assign(t, { x: agora.get(t.id)?.x ?? t.x, y: agora.get(t.id)?.y ?? t.y })
          if (this.cenaDe(j.nome) === id) this.enviarCenaPara(j, cena, true)
          // Um jogador de cada vez: com muita gente, a conta toda de uma vez travaria o arrasto.
          await new Promise((ok) => setTimeout(ok))
        }
      } catch (e) {
        console.error('Falha ao conferir o que cada um vê', e)
      }
      if (this.vistas.get(id) !== v) return
      v.depois = undefined
      this.conferirPresencas()
      if (v.andouDeNovo) this.conferirVistas(id)
      v.andouDeNovo = false
    }, INTERVALO_VISTAS)
  }

  private moveu(jogador: Jogador, token: Token) {
    const chave = this.chaveParado(this.cenaDe(jogador.nome), token.id)
    if (!this.parados.has(chave)) this.parados.set(chave, { x: token.x, y: token.y })
    jogador.movendo.add(chave)
    clearTimeout(jogador.pararDepois)
    jogador.pararDepois = setTimeout(() => this.parou(jogador), ESPERA_PARAR)
  }

  private parou(jogador: Jogador, saiu = false) {
    const de = jogador.medindo
    const ids = [...jogador.movendo]
    // Token parado no meio do arrasto: a régua ainda sai do lugar dele.
    if (!saiu && de && ids.some((id) => Math.hypot(this.parados.get(id)!.x - de.x, this.parados.get(id)!.y - de.y) < 1)) return
    if (!ids.length) return
    jogador.movendo.clear()
    const onde = this.cenaDe(jogador.nome)
    const antes = new Map(this.viva(onde).tokens.flatMap((t) => { const p = this.parados.get(this.chaveParado(onde, t.id)); return p && ids.includes(this.chaveParado(onde, t.id)) ? [[t.id, { ...p }] as const] : [] }))
    for (const id of ids) this.parados.delete(id)
    this.segurarNaArea(onde, antes)
    this.conferirVistas(this.cenaDe(jogador.nome))
  }

  /** Quem está perto de cada pino que avisa, para avisar só na chegada. */
  private perto = new Set<string>()
  /** Um personagem chegou perto de um pino com aviso. */
  aoChegarNoPino: (texto: string, pino: Pino) => void = () => {}

  /** Só tokens de alguém contam: os do mestre passeiam sem aviso. */
  private conferirPinos(cenaId: string, ids: string[]) {
    const cena = this.viva(cenaId)
    const aqui = cenaId === this.cenaId
    for (const t of cena.tokens.filter((x) => ids.includes(x.id) && (x.dono || x.fichaId))) {
      for (const p of cena.pinos) {
        const chave = `${cenaId} ${p.id} ${t.id}`
        const alcance = p.avisar === null ? -1 : (p.avisar / cena.grade.metros + t.tamanho / 2) * cena.grade.tamanho
        if (noChao(cena.grade, p.x - t.x, p.y - t.y) > alcance) this.perto.delete(chave)
        else if (!this.perto.has(chave)) {
          this.perto.add(chave)
          if (aqui) this.mostrarSinal({ x: p.x, y: p.y, nome: t.nome })
          this.aoChegarNoPino(`${t.nome || 'Um token'} chegou perto de ${p.titulo || 'um pino'}${aqui ? '' : `, em ${this.salvas.get(cenaId)!.nome}`}`, $state.snapshot(p) as Pino)
        }
      }
    }
  }

  private mandarPedacos(jogador: Jogador, cena: Cena, cortador: Cortador) {
    const { recebido, ligacao } = jogador
    const { serie } = recebido
    const faltam = recebido.faltam()
    if (!faltam.length) return
    cortador.usar(mapasDa(cena), dimensoes(cena), async (hash) => (await guarda.obterImagem(hash))?.blob)
    for (const pedaco of faltam) {
      ligacao.enfileirar(async () => {
        const blob = recebido.serie === serie ? await cortador.cortar(pedaco) : null
        return blob && [{ serie, tipo: blob.type as 'image/webp', tamanho: blob.size, pedaco }, blob]
      })
    }
  }

  /** A mensagem como este jogador pode receber; null = não recebe. */
  private paraJogador(j: Jogador, m: MensagemMestre): MensagemMestre | null {
    if (m.t === 'mover') {
      const cena = this.viva(this.cenaDe(j.nome))
      const token = cena.tokens.find((t) => t.id === m.id)
      return token && j.recebido.recebeMovimento(token, cena.grade.tamanho) ? m : null
    }
    const { olhar } = j.recebido
    if (m.t === 'regua' && m.medida && olhar && !pontosDaMedida(m.medida).some((p) => olhar.ve(p))) return { ...m, medida: null }
    if (m.t === 'rolagem') {
      const tokens = m.rolagem.tokens.filter((id) => j.recebido.tokens.has(id))
      // Ataque de quem ele não vê: sem o nome nem a ação.
      const anonima = !tokens.length && this.viva(this.cenaDe(j.nome)).tokens.some((t) => m.rolagem.tokens.includes(t.id) && !t.fichaId)
      return { ...m, rolagem: { ...m.rolagem, tokens, ...(anonima ? { nome: 'Mestre', titulo: 'Rolagem', dados: undefined } : {}) } }
    }
    return m
  }

  /** Quem está do lado dele só o mestre sabe: o dono de cada token não vai para os jogadores. */
  private ajustesDe(jogador: Jogador, vista: Pick<Cena, 'iniciativa'>, cena: Cena): { perto: Ajuste[]; longe: Ajuste[] } {
    const token = this.vezDe(jogador, vista) && cena.tokens.find((t) => t.id === vista.iniciativa!.vez)
    if (!token) return { perto: [], longe: [] }
    const alvo = cena.tokens.find((t) => t.id === jogador.alvo)
    return { perto: ajustesDoAtaque(cena, token, alvo, true, this.perigosDe(token)), longe: ajustesDoAtaque(cena, token, alvo, false, this.perigosDe(token)) }
  }

  /** Um token dele joga logo depois, na ordem que ele vê: contar com quem ele não vê diria que há mais gente. */
  private proximoDe(jogador: Jogador, vista: Pick<Cena, 'iniciativa'>, cena: Cena): boolean {
    const ini = vista.iniciativa
    if (!ini || this.vezDe(jogador, vista)) return false
    const juntos = this.inimigosJuntos && ini.vez ? grupoDaVez(cena, ini.vez).map((t) => t.id) : []
    const vez = proximoDaVez(ini, (id) => juntos.includes(id) || cena.tokens.some((t) => t.id === id && foraDeCombate(t)))
    return this.vezDe(jogador, { iniciativa: { ...ini, vez } })
  }

  /** `vista`: a cena como ele a recebe. */
  private vezDe(jogador: Jogador, vista: Pick<Cena, 'iniciativa'>): boolean {
    const token = this.viva(this.cenaDe(jogador.nome)).tokens.find((t) => t.id === vista.iniciativa?.vez)
    return !this.pausada && !!token && !token.oculto && !!jogador.nome && ehDono(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined)
  }

  /** Tokens dele que ainda não rolaram a iniciativa pedida. */
  private faltaRolar(jogador: Jogador, cena: Cena): string[] {
    const { iniciativa } = cena
    if (this.pausada || !jogador.nome || !iniciativa?.pedida) return []
    return cena.tokens.filter((t) => !t.oculto && iniciativa.ordem.some((o) => o.id === t.id && o.valor === null) && ehDono(t, { nome: jogador.nome!, uid: jogador.uid }, this.fichaDo(t)?.dono ?? undefined)).map((t) => t.id)
  }

  /** As defesas especiais dos personagens dele, durante o combate. */
  private defesasDe(jogador: Jogador, cena: Cena) {
    if (this.pausada || !jogador.nome || !cena.iniciativa) return []
    return cena.tokens.flatMap((t) => {
      const ficha = this.fichaDo(t)
      if (!ficha || t.oculto || (ficha.bloqueio === null && ficha.esquiva === null) || !ehDono(t, { nome: jogador.nome!, uid: jogador.uid }, ficha.dono ?? undefined)) return []
      return [{ id: t.id, bloqueio: ficha.bloqueio, esquiva: ficha.esquiva, ...defesaEscolhida(cena.iniciativa, t.id) }]
    })
  }

  /** Os PV deste token são do jogador? Os de uma ficha, só pela conta de quem é dono dela: o nome qualquer um digita. */
  private pvDoJogador(jogador: Jogador, token: Token): boolean {
    if (!jogador.nome || !token.pv || token.oculto || !token.pvVisivel) return false
    const { uid } = jogador
    return token.fichaId ? !!uid && this.fichaDo(token)?.dono === uid : ehDono(token, { nome: jogador.nome })
  }

  /** Um jogador mexeu no quadro do caso. */
  private quadroDoJogador(jogador: Jogador, caso: string, mudanca: MudancaQuadro) {
    const vale = !!jogador.nome && this.jogo.quadroLivre && caso === this.jogo.casoAtual
    const espera = jogador.esperaImagem ?? []
    // O que ele escreve num documento que ainda está vindo espera junto.
    const citados = mudanca.como === 'ligar' ? [mudanca.de, mudanca.ate] : [mudanca.id]
    if (vale && espera.length < LIMITE_ESPERA_IMAGEM && (this.jogo.imagemDeFora(mudanca) || espera.some((e) => citados.includes(e.mudanca.id)))) {
      jogador.esperaImagem = [...espera, { caso, mudanca }]
      return
    }
    // Recusado: a tela dele volta ao que era.
    if (!vale || !this.jogo.mudarQuadro(mudanca, jogador.nome)) this.mandarCaso(jogador)
  }

  private mandarCaso(jogador: Jogador, recusada?: string) {
    jogador.ligacao.enviar({ t: 'caso', caso: this.jogo.casoParaJogadores(), recusada } satisfies MensagemMestre)
  }

  /** Tenta de novo o que esperava, com a imagem trocada; null = desiste dessa mudança. */
  private soltarEspera(jogador: Jogador, trocar: (m: MudancaQuadro) => MudancaQuadro | null) {
    const espera = jogador.esperaImagem ?? []
    jogador.esperaImagem = []
    for (const { caso, mudanca } of espera) {
      const m = trocar(mudanca)
      if (m) this.quadroDoJogador(jogador, caso, m)
    }
  }

  /** Um documento que o jogador adicionou ao quadro: entra na biblioteca do mestre, que é de onde todos recebem. */
  private async receberDocumento(jogador: Jogador, imagem: string, blob: Blob) {
    if (!jogador.nome || !this.jogo.quadroLivre || !this.jogo.caso || !blob.type.startsWith('image/')) return this.mandarCaso(jogador, imagem)
    try {
      // O nome da imagem é o que o navegador do mestre calcula, não o que o jogador mandou.
      const { hash } = await this.guardarNaBiblioteca(blob, `${this.jogo.caso.nome} (${jogador.nome})`, 'imagem', { sugerida: 'Quadro do caso' })
      this.jogo.liberarImagem(hash)
      if (hash === imagem) this.pedirMiniaturas([hash])
      this.soltarEspera(jogador, (m) => ('imagem' in m && m.imagem === imagem ? { ...m, imagem: hash } : m))
      if (hash !== imagem) this.mandarCaso(jogador, imagem)
    } catch (e) {
      console.warn('Documento de jogador recusado', e)
      this.soltarEspera(jogador, (m) => ('imagem' in m && m.imagem === imagem ? null : m))
      this.mandarCaso(jogador, imagem)
    }
  }

  private figuraDoJogador(jogador: Jogador, token: Token): boolean {
    return this.jogadoresTrocamFigura && !!jogador.nome && !token.oculto && ehDono(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined)
  }

  /** Troca a figura quando o pedido e a imagem do jogador já chegaram. */
  private async receberFigura(jogador: Jogador) {
    const { pedidoFigura: pedido, figura } = jogador
    if (!pedido || pedido.imagem !== figura?.imagem) return
    jogador.pedidoFigura = jogador.figura = undefined
    const onde = this.cenaDe(jogador.nome)
    const token = this.viva(onde).tokens.find((t) => t.id === pedido.id)
    if (!token || !this.figuraDoJogador(jogador, token)) return
    try {
      // O nome da imagem é o que o navegador do mestre calcula, não o que o jogador mandou.
      const { hash } = await this.guardarNaBiblioteca(figura.blob, `${token.nome || 'Token'} (${jogador.nome})`, 'token', { sugerida: pastaDoTipo('player') })
      await this.trocarFigura(token.id, hash, (mudar) => this.mudarEm(onde, mudar))
    } catch (e) {
      console.warn('Figura de jogador recusada', e)
    }
  }

  /** `seMudou`: a cena só vai se apareceu ou sumiu alguma coisa; os pedaços do mapa vão sempre. */
  private enviarCenaPara(jogador: Jogador, inteira?: Cena, seMudou = false) {
    const onde = this.cenaDe(jogador.nome)
    if (jogador.cenaId !== onde) this.passarParaCena(jogador, onde)
    const { observador, cortador } = this.vistasDa(onde)
    // Quem entra com a mesa pausada recebe um mapa vazio, para nada da surpresa vazar.
    const cena = this.pausada ? cenaVazia() : (inteira ?? fotografar(this.viva(onde)))
    const meus = cena.tokens.filter((t) => this.jogadorMove(jogador, t)).map((t) => t.id)
    // O que ele pode mover aparece sempre, também fora da vez dele.
    const move = cena.tokens.filter((t) => this.jogadorMoveria(jogador, t)).map((t) => t.id)
    const enviada = cenaParaJogador(cena, this.mostrarPv, this.mostrarMachucado)
    // Os próprios PV cada um sempre vê.
    const seus = cena.tokens.filter((t) => this.pvDoJogador(jogador, t))
    for (const t of seus) Object.assign(enviada.tokens.find((x) => x.id === t.id)!, { pv: t.pv, temporarios: t.temporarios })
    for (const t of cena.tokens) if (t.fonte && !t.oculto && this.luzDoJogador(jogador, t)) enviada.tokens.find((x) => x.id === t.id)!.fonte = { ...t.fonte, nome: t.fonte.nome || 'Luz' }
    const pvs = seus.filter((t) => this.podeMudarFicha(t)).map((t) => t.id)
    const olhos = this.olhosEm(cena, jogador)
    const mapa = imagemDoConjunto(cena, (hash) => this.biblioteca.find((b) => b.hash === hash), vaiInteiro)
    const olhar = observador.olhar(cena, olhos, mapa, (t) => this.parados.get(this.chaveParado(onde, t.id)) ?? t)
    const { recebido } = jogador
    const { resumo, serie } = recebido
    const seusTokens = cena.tokens.filter((t) => ehDono(t, { nome: jogador.nome!, uid: jogador.uid }, this.fichaDo(t)?.dono ?? undefined)).map((t) => t.id)
    const { cena: vista, luzes } = recebido.recortar(cena, enviada, onde, olhar, { seus: [...olhos, ...seusTokens], move, nome: jogador.nome! }, () => (this.ultimaSerie = Math.max(this.ultimaSerie + 1, Date.now())))
    if (vista.mapa) vista.mapa = { ...vista.mapa, recortado: recebido.serie || undefined }
    const tem = (ids: string[]) => ids.filter((id) => recebido.tokens.has(id))
    if (!seMudou || resumo !== recebido.resumo || serie !== recebido.serie)
      jogador.ligacao.enviar({ t: 'cena', cena: vista, luzes, meus: tem(meus), pvs: tem(pvs), figuras: tem(cena.tokens.filter((t) => this.figuraDoJogador(jogador, t)).map((t) => t.id)), olhos, seus: tem(seusTokens), suaVez: this.vezDe(jogador, vista), ajustes: this.ajustesDe(jogador, vista, cena), proximo: this.proximoDe(jogador, vista, cena), rolar: tem(this.faltaRolar(jogador, cena)), presencas: this.presencasDe(jogador, onde), defesas: this.defesasDe(jogador, cena).filter((d) => recebido.tokens.has(d.id)), desenhar: this.jogadoresDesenham, animacoes: this.animacoes, parados: this.movimento === 'parado', alvos: this.alvosEm(onde).filter((a) => recebido.tokens.has(a.id)), movido: jogador.movido ?? 0 } satisfies MensagemMestre)
    this.mandarPedacos(jogador, cena, cortador)
    this.mandarJogo(jogador)
  }

  /** O que ele estava fazendo na outra cena acaba; o que já viu desta volta. */
  private passarParaCena(jogador: Jogador, cenaId: string) {
    if (jogador.cenaId !== undefined) {
      this.vistoPor.set(`${jogador.cenaId} ${jogador.nome}`, jogador.recebido)
      clearTimeout(jogador.pararDepois)
      clearTimeout(jogador.corrigirDepois)
      for (const chave of jogador.movendo) this.parados.delete(chave)
      jogador.movendo.clear()
      // As réguas não passam de uma cena para outra: nem a dele, nem as que ele via.
      const apagar = (quem: string): MensagemMestre => ({ t: 'regua', quem, nome: '', medida: null })
      if (jogador.medindo) this.repassar(apagar(jogador.id), { menos: jogador, cena: jogador.cenaId })
      for (const quem of ['mestre', ...[...this.jogadores.values()].map((j) => j.id)]) {
        if (quem === jogador.id) continue
        jogador.ligacao.enviar(apagar(quem))
        jogador.ligacao.enviar({ t: 'rastro', quem, nome: '', pontos: [] } satisfies MensagemMestre)
      }
      jogador.medindo = null
      jogador.alvo = undefined
    }
    jogador.cenaId = cenaId
    jogador.recebido = new Recebido()
    const visto = this.vistoPor.get(`${cenaId} ${jogador.nome}`)
    if (visto) jogador.recebido.continuar(visto)
  }

  /** Quem mira em quem nesta cena. */
  private alvosEm(id: string): Alvo[] {
    return this.jogadoresEm(id).flatMap((j) => (j.alvo && j.cenaId === id ? [{ quem: j.nome!, id: j.alvo }] : []))
  }

  /** Só dá para mirar em quem o jogador vê. */
  private mudarAlvo(jogador: Jogador, id: string | null) {
    jogador.alvo = id && jogador.recebido.tokens.has(id) ? id : undefined
    this.alvos = this.alvosEm(this.cenaId)
    if (jogador.alvo === (id ?? undefined)) this.agendarEnvio(this.cenaDe(jogador.nome))
  }

  /** Em quem miram, na cena aberta aqui, os donos destes tokens (ou quem tem este nome). */
  private alvosDe(nome: string, ids: string[]): string[] {
    const tokens = this.cena.tokens
    const miram = this.jogadoresEm(this.cenaId).filter(
      (j) => j.nome && j.alvo && (j.nome === nome || tokens.some((t) => ids.includes(t.id) && ehDono(t, { nome: j.nome!, uid: j.uid }, this.fichaDo(t)?.dono ?? undefined))),
    )
    return miram.map((j) => j.alvo!).filter((id) => tokens.some((t) => t.id === id))
  }

  private jogadorMove(jogador: Jogador, token: Token): boolean {
    if (this.movimento === 'parado') return false
    const vez = this.movimento === 'vez' ? this.viva(this.cenaDe(jogador.nome)).iniciativa?.vez : null
    return (!vez || vez === token.id) && this.jogadorMoveria(jogador, token)
  }

  /** Fora da vez e com o token preso, a pessoa ainda acende, apaga e aponta a própria luz. */
  private luzDoJogador(jogador: Jogador, token: Token): boolean {
    return !!jogador.nome && (ehDono(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined) || this.jogadorMoveria(jogador, token))
  }

  /** Sem contar a vez nem a trava geral. */
  private jogadorMoveria(jogador: Jogador, token: Token): boolean {
    return !!jogador.nome && jogadorPodeMover(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined)
  }

  // ---------- Para todos ----------

  pausar(ligada: boolean) {
    this.pausada = ligada
    if (!ligada) this.enviarCena()
    this.repassar({ t: 'pausa', ligada })
    this.salvarOpcoes().catch((e) => console.error('Falha ao guardar a pausa', e))
  }

  rolar(pedido: PedidoRolagem, secreta = false) {
    this.rolarPor('Mestre', pedido, secreta)
  }

  /** Rola o teste ou o dano de uma ação, para quem está na cena. De quem os jogadores não veem, o resultado fica só com o mestre. */
  rolarAcao(token: Token, acao: Acao, parte: 'teste' | 'dano', secreta: boolean) {
    const pedido: PedidoRolagem = parte === 'teste' ? { tipo: 'teste', ...acao.teste! } : { tipo: 'soma', expressao: acao.dano }
    const rotulo = parte === 'dano' && acao.teste ? `${acao.nome || 'Ação'} (dano)` : acao.nome || 'Ação'
    this.rolarPor(token.nome || 'Token', pedido, secreta || token.oculto || this.preparando, rotulo, [token.id], parte === 'dano', this.cenaId, acao.alcance ? { tokens: [token.id], chave: acao.alcance } : undefined)
  }

  /** Bloqueio e esquiva que este token pode usar contra um ataque, nesta rodada; bloqueio só no corpo a corpo. */
  defesasContra(alvo: Token, corpoACorpo: boolean): { como: DefesaEspecial; valor: number }[] {
    const ficha = this.fichaDo(alvo)
    if (!ficha || !this.cena.iniciativa || defesaEscolhida(this.cena.iniciativa, alvo.id).usada || surpreso(this.cena.iniciativa, alvo.id)) return []
    const lista: { como: DefesaEspecial; valor: number }[] = []
    if (corpoACorpo && ficha.bloqueio !== null) lista.push({ como: 'bloqueio', valor: ficha.bloqueio })
    if (ficha.esquiva !== null) lista.push({ como: 'esquiva', valor: ficha.esquiva })
    return lista
  }

  /** Errou de perto e ele ainda não se defendeu nesta rodada. */
  podeContraAtacar(alvo: Token): boolean {
    return !!this.fichaDo(alvo)?.contraAtaca && !!this.cena.iniciativa && !defesaEscolhida(this.cena.iniciativa, alvo.id).usada && !surpreso(this.cena.iniciativa, alvo.id)
  }

  gastarDefesa(alvo: Token) {
    if (this.cena.iniciativa) this.mudarSemDesfazer(this.cenaId, (c) => gastarDefesa(c.iniciativa!, alvo.id))
  }

  /**
   * Ataques de um ou mais inimigos, cada um no seu alvo: testes e danos de uma vez, já comparados com a Defesa.
   * Um ataque só vai para o cartão de sempre (`danoRolado`); vários esperam juntos em `ataquesRolados`.
   */
  atacarCom(ataques: { token: Token; acao: Acao; alvo: Token; defesa?: { como: DefesaEspecial; valor: number } }[]) {
    const cena = this.cenaId
    const linhas: AtaqueRolado[] = []
    // A defesa especial é uma por rodada: vale só no primeiro ataque que cada um leva.
    const defendeu = new Set<string>()
    const rolagens = ataques.flatMap(({ token, acao, alvo, defesa }) => {
      const nome = token.nome || 'Token'
      const golpes = Array.from({ length: vezesDaAcao(acao) }, () => rolarGolpe(acao)).filter((g) => g.ataque !== null || g.dano !== null)
      if (!golpes.length) return []
      const minhas = golpes.map((g): AtaqueRolado => {
        const vale = g.ataque !== null && defesa && !defendeu.has(alvo.id) ? defesa : undefined
        if (vale) {
          defendeu.add(alvo.id)
          this.gastarDefesa(alvo)
        }
        return { id: 0, de: token.id, nome, alvo: alvo.id, critico: g.critico, dano: Math.min(9999, Math.max(0, g.dano ?? 0)), golpe: g.ataque === null ? undefined : { ataque: g.ataque, partes: g.partes, defesa: vale && { id: alvo.id, ...vale } }, corpoACorpo: acao.alcance ? acao.alcance === 'toque' : null }
      })
      for (const l of minhas) linhas.push({ ...l, id: linhas.length + 1 })
      const secreta = token.oculto || this.preparando
      const rolagem: RolagemMesa = {
        nome,
        titulo: `${nomeComVezes(acao)} em ${alvo.nome || 'alguém'}`.slice(0, 200),
        resultado: resultadosCurtos(golpes.map((g) => resultadoCurto({ total: 0, attack: g.ataque, damage: g.dano }))),
        critico: golpes.some((g) => g.critico),
        tokens: [token.id],
        dados: dadosDaMesa(golpes.flatMap((g) => g.dados).map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))),
        pele: $state.snapshot(dados3d.pele),
      }
      return [{ rolagem, secreta, acao, alvo }]
    })
    const [primeira, ...outras] = rolagens
    if (!primeira) return
    const mostrar = ({ rolagem, secreta }: (typeof rolagens)[number], extra: SoDoMestre, junto?: () => void) => {
      this.mostrarRolagem({ ...rolagem, ...extra, ...(secreta ? { nome: `${rolagem.nome} (só você vê)` } : {}) }, junto)
      if (!secreta) this.repassar({ t: 'rolagem', rolagem }, { cena })
    }
    if (linhas.length === 1) {
      const [{ dano, golpe }] = linhas
      const { acao, alvo, rolagem } = primeira
      const alcance = acao.alcance ? { tokens: rolagem.tokens, chave: acao.alcance } : undefined
      const separado = this.danoDe({ ...rolagem, alcance, golpe }, dano)
      return mostrar(primeira, { dano: dano || undefined, alcance, golpe }, () => separado && (this.danoRolado = { ...separado, alvos: [alvo.id] }))
    }
    const separados = linhas.some((l) => l.dano) ? { cena, linhas } : null
    // Com muitos dados na tela de uma vez ninguém lê: os do primeiro rolam, e os outros resultados saem quando eles param.
    mostrar(primeira, { ataques: separados ?? undefined }, () => {
      if (separados) this.ataquesRolados = separados
      for (const r of outras) mostrar({ ...r, rolagem: { ...r.rolagem, dados: undefined } }, {})
    })
  }

  /** Os inimigos iguais agem todos juntos; a escolha fica no aparelho. */
  inimigosJuntos = $state(localStorage.getItem(CHAVE_JUNTOS) !== 'nao')

  juntarInimigos(sim: boolean) {
    this.inimigosJuntos = sim
    localStorage.setItem(CHAVE_JUNTOS, sim ? 'sim' : 'nao')
  }

  /** Sangrando e Em chamas no começo da vez, à espera de o mestre confirmar. */
  comecos = $state.raw<LinhaDoComeco[]>([])
  private proximoComeco = 0

  /** Na mesa dos jogadores aparece só o que acontece com os personagens. */
  private async rolarComecos(cena: string, tokens: Token[], acabou: string[], agora: string[]) {
    const { tokens: todos } = this.viva(cena)
    const noFim = todos.filter((t) => acabou.includes(t.id) && !foraDeCombate(t) && this.perigosDe(t).some(voltaNoFim))
    const catalogo = [...tokens, ...noFim].some((t) => t.ameaca) ? await import('../catalogo/ameacas').then((m) => m.AMEACAS, () => null) : null
    for (const t of noFim) for (const p of this.perigosDe(t).filter(voltaNoFim)) this.rolarPerigo(p.key, [t.id], { cena, catalogo })
    await this.ecoar(cena, agora, catalogo)
    this.agirAreas(cena, tokens, acabou, agora, catalogo)
    for (const e of new Set(tokens.flatMap((t) => this.perigosDe(t).filter(voltaNaVez).map((p) => p.key)))) this.rolarPerigo(e, tokens.filter((t) => this.perigosDe(t).some((p) => p.key === e)).map((t) => t.id), { cena, catalogo })
    for (const t of tokens) {
      const efeitos = rolarComeco(t.condicoes, this.fichaDo(t)?.vigor ?? numerosDoToken(t, catalogo)?.atributos.VIG ?? 1)
      this.comecos = [...this.comecos, ...efeitos.map((e) => ({ ...e, id: ++this.proximoComeco, cena, token: t.id }))]
      if (!deJogador(t) || t.oculto) continue
      for (const e of efeitos) {
        const titulo = e.teste ? `Vigor ${e.teste.total} contra ${DT_SANGRANDO}, ${e.teste.passou ? 'parou de sangrar' : 'continua sangrando'}` : 'Dano de fogo'
        this.repassar({ t: 'rolagem', rolagem: { nome: `${t.nome || 'Token'}: ${nomeCondicao(e.condicao).toLowerCase()}`, titulo, resultado: e.dano ? `−${e.dano} PV` : 'Passou', critico: false, tokens: [t.id] } }, { cena })
      }
    }
  }

  /** As áreas de ritual agem em quem está dentro; as que têm prazo perdem uma rodada na vez de quem as conjurou. */
  private agirAreas(cena: string, tokens: Token[], acabou: string[], agora: string[], catalogo: AmeacaCatalogo[] | null) {
    const c = this.viva(cena)
    const agem = [...areasQueAgem(c, 'fimDoAutor', acabou), ...areasQueAgem(c, 'autor', agora), ...areasQueAgem(c, 'comeco', tokens.map((t) => t.id))]
    for (const { area, quem } of agem) this.agirArea(area, quem, catalogo, cena)
    if (c.efeitos.some((e) => e.ritual?.rodadas && agora.includes(e.ritual.autor))) this.mudarEm(cena, (x) => gastarAreas(x, agora))
  }

  /** `partes`: outra coisa que ela faz, no lugar da de sempre. */
  agirArea(area: Efeito, quem: Token[], catalogo: AmeacaCatalogo[] | null, cena = this.cenaId, partes?: { partes: string; lembrete?: string }) {
    const r = area.ritual!
    const regra = areaDoRitual(r.id, r.forma)
    const grupos: [string, Token[]][] = []
    if (partes) grupos.push([chaveDasPartes(r.id, partes.partes, r.dtDoRitual, partes.lembrete), quem])
    else if (regra?.noAgarrado) {
      // Uma rolagem só de quem conjurou, contra todos.
      const total = this.ocultismoDe(r.autor, cena)
      const [presos, soltos] = [quem.filter((t) => t.condicoes.includes('agarrado')), quem.filter((t) => !t.condicoes.includes('agarrado'))]
      grupos.push([chaveDasPartes(r.id, regra.noAgarrado, r.dtDoRitual, r.lembrete, total), presos], [chaveDasPartes(r.id, regra.partes!, r.dtDoRitual, r.lembrete, total), soltos])
    } else grupos.push([r.chave, quem])
    for (const [chave, deles] of grupos) if (deles.length) this.rolarPerigo(chave, deles.map((t) => t.id), { cena, catalogo, igual: true })
  }

  /** Teste de Ocultismo de quem conjurou, no lugar de Luta. */
  ocultismoDe(token: string, cena = this.cenaId): number {
    const t = this.viva(cena).tokens.find((x) => x.id === token)
    const teste = t && this.fichaDo(t)?.pericias.ocultismo
    return Math.max(1, rolarTeste(teste?.dados ?? 1, teste?.bonus ?? 0).total)
  }

  apagarArea(id: string) {
    if (this.cena.efeitos.some((e) => e.id === id)) this.alterar((c) => (c.efeitos = c.efeitos.filter((e) => e.id !== id)))
  }

  /** Apaga as luzes em volta de um ponto, em metros; diz quantas eram. */
  apagarLuzes(em: { x: number; y: number }, metros: number): number {
    const { grade } = this.cena
    const perto = (p: { x: number; y: number }) => (noChao(grade, p.x - em.x, p.y - em.y) / grade.tamanho) * grade.metros <= metros
    const tokens = this.cena.tokens.filter((t) => t.luz !== null && perto(t)).map((t) => t.id)
    const paradas = this.cena.luzes.filter(perto).map((l) => l.id)
    if (tokens.length + paradas.length)
      this.alterar((c) => {
        for (const t of c.tokens) if (tokens.includes(t.id)) acender(t, false)
        c.luzes = c.luzes.filter((l) => !paradas.includes(l.id))
      })
    return tokens.length + paradas.length
  }

  /** Vários ataques rolados de uma vez, à espera de o mestre confirmar. */
  ataquesRolados = $state.raw<AtaquesRolados | null>(null)

  /** O que este token desconta do dano: o da ficha, do catálogo ou da criatura do mestre. */
  descontosDe(token: Token, catalogo: AmeacaCatalogo[] | null): DefesasDano | undefined {
    const dele = this.fichaDo(token)?.defesasDano ?? numerosDoToken(token, catalogo)
    const daArea = vulneravelPelaArea(this.cena, token.id)
    return daArea.length ? { resistencias: dele?.resistencias ?? [], imunidades: dele?.imunidades ?? [], vulnerabilidades: [...(dele?.vulnerabilidades ?? []), ...daArea] } : dele
  }

  /**
   * Rola o dano de uma área e o teste de resistência de cada um. O dano aparece para todos na cena; dos testes,
   * só os dos personagens, para não contar quem mais está ali. Null = expressão ilegível.
   */
  rolarArea(quem: { token: Token; teste: TesteMesa }[], { expressao, tipo, teste }: AreaDeDano, pronto: (dano: number, testes: Map<string, number>) => void): boolean {
    const r = rolarNaMesa({ tipo: 'soma', expressao })
    if (!r) return false
    const testes = new Map(teste ? quem.map(({ token, teste: t }) => [token.id, rolarTeste(t.dados, t.bonus).total]) : [])
    const secreta = this.preparando
    const cena = this.cenaId
    const nome = `Dano em área${secreta ? ' (só você vê)' : ''}`
    const rolagem: RolagemMesa = { nome, ...r, titulo: `${tipo ? `${tipo}: ` : ''}${r.titulo}`.slice(0, 200), tokens: [], pele: $state.snapshot(dados3d.pele) }
    const personagens = quem.filter(({ token }) => deJogador(token) && !token.oculto).map(({ token }) => `${token.nome || 'Token'} ${testes.get(token.id)! >= (teste?.dt ?? 0) ? 'passou' : 'falhou'}`)
    this.mostrarRolagem(rolagem, () => {
      pronto(Number(r.resultado), testes)
      if (!teste || !personagens.length) return
      const resistencia: RolagemMesa = { nome: `Teste de ${nomePericia(teste.chave)}`, titulo: personagens.join(', ').slice(0, 200), resultado: `DT ${teste.dt}`, critico: false, tokens: [] }
      this.mostrarRolagem(resistencia)
      if (!secreta) this.repassar({ t: 'rolagem', rolagem: resistencia }, { cena })
    })
    if (!secreta) this.repassar({ t: 'rolagem', rolagem }, { cena })
    return true
  }

  /** O teste de resistência deste token: da ficha, do catálogo, da criatura do mestre ou, sem nada, 1d20. */
  testeDeResistencia(token: Token, chave: ChaveResistencia, catalogo: AmeacaCatalogo[] | null): TesteMesa {
    const texto = numerosDoToken(token, catalogo)?.[chave]
    return this.fichaDo(token)?.resistencias[chave] ?? (texto ? lerTesteAmeaca(texto) : { dados: 1, bonus: 0 })
  }

  private rolarPor(nome: string, pedido: PedidoRolagem, secreta = false, rotulo = '', tokens: string[] = [], ehDano = false, so?: string, alcance?: AlcanceDoDano, pele: Pele = $state.snapshot(dados3d.pele)) {
    const r = rolarNaMesa(pedido)
    if (!r) return
    const rolagem: RolagemMesa = { nome, ...r, titulo: (rotulo ? `${rotulo}: ${r.titulo}` : r.titulo).slice(0, 200), tokens, pele }
    const dano = pedido.tipo === 'soma' ? Number(r.resultado) : undefined
    const separado = ehDano ? this.danoDe({ ...rolagem, alcance }, dano) : null
    this.mostrarRolagem({ ...rolagem, dano, alcance, ...(secreta ? { nome: `${nome} (só você vê)` } : {}) }, () => separado && (this.danoRolado = separado))
    if (!secreta) this.repassar({ t: 'rolagem', rolagem }, { cena: so })
  }

  /** Dano rolado, à espera de o mestre escolher quem o leva. `de`: tokens de quem rolou; `alvos`: em quem mirava, na `cena`. */
  danoRolado = $state.raw<{ valor: number; titulo: string; de: string[]; alvos: string[]; cena: string; alcance?: AlcanceDoDano; golpe?: Golpe; ritual?: RitualNaMesa; veneno?: string; /** Do histórico, a pedido do mestre: não importa se acertou. */ escolhido?: boolean } | null>(null)

  // ---------- Venenos e outros perigos ----------

  /** Perigos já rolados, à espera de o mestre confirmar. */
  perigosRolados = $state.raw<PerigoRolado[]>([])

  perigosDe = (token: Token): PerigoNaFicha[] => this.fichaDo(token)?.perigos ?? token.perigos ?? []

  /**
   * Rola o teste de cada um contra um veneno, uma doença ou um lugar. `dano`: os dados da queda. Quem já está com
   * ele continua de onde parou. Os jogadores só veem os testes dos personagens.
   */
  rolarPerigo(chave: string, ids: string[], { cena = this.cenaId, dano, catalogo = null, igual = false, saida }: { saida?: PerigoRolado['saida']; cena?: string; dano?: string; catalogo?: AmeacaCatalogo[] | null; /** Uma rolagem de dano para todos. */ igual?: boolean } = {}) {
    const p = perigoDe(chave)
    if (!p) return
    const doDano = igual && p.falha[0].dano
    const rolado = doDano ? rolarExpressao(doDano).total : 0
    const secreta = !this.cenasNoAr.includes(cena)
    const linhas = this.viva(cena).tokens.filter((t) => ids.includes(t.id) && !t.objeto).map((t) => {
      const antes = $state.snapshot(this.perigosDe(t).find((e) => e.key === chave)) as PerigoNaFicha | undefined
      const pericia = periciaDoPerigo(p, antes)
      const teste = pericia && this.testeDoPerigo(t, pericia, chave, catalogo)
      const linha = linhaDoPerigo(t.id, chave, antes, teste ? rolarTeste(teste.dados, teste.bonus).total : null, (dados) => (dados === doDano ? rolado : rolarExpressao(dados).total), dano)
      if (linha.dt !== null && deJogador(t) && !t.oculto && !secreta) {
        const rolagem: RolagemMesa = { nome: t.nome || 'Token', titulo: `${p.nome}: ${nomePericia(pericia!)} DT ${linha.dt}, ${linha.passou ? 'passou' : 'falhou'}`, resultado: String(linha.total), critico: false, tokens: [t.id] }
        this.repassar({ t: 'rolagem', rolagem }, { cena })
      }
      return linha
    })
    if (linhas.length) this.perigosRolados = [...this.perigosRolados, { id: ++this.proximoComeco, chave, cena, linhas, saida }]
  }

  /** Quem está seguro na beirada de uma área até o mestre confirmar o teste, por cena e token. */
  private saindo = new Set<string>()

  protected override aoPararDeMover(antes: Map<string, { x: number; y: number }>) {
    this.segurarNaArea(this.cenaId, antes)
  }

  /** Quem tentou sair de uma área que segura volta para onde estava, e a mesa rola o teste. */
  private segurarNaArea(cenaId: string, antes: Map<string, { x: number; y: number }>) {
    const cena = this.viva(cenaId)
    for (const id of antes.keys()) if (this.saindo.has(`${cenaId} ${id}`)) antes.delete(id)
    for (const { area, quem } of saidasDeArea(cena, antes)) {
      const juntos = [...quem, ...acompanhantes(cena, quem)].filter((id) => antes.has(id))
      const saida = lugaresDe(cena.tokens.filter((t) => juntos.includes(t.id)))
      this.mudarSemDesfazer(cenaId, (c) => {
        for (const t of c.tokens) if (saida.has(t.id)) Object.assign(t, antes.get(t.id))
      })
      for (const id of quem) this.saindo.add(`${cenaId} ${id}`)
      void this.testarSaida(cenaId, $state.snapshot(area) as Efeito, quem, saida)
    }
  }

  private async testarSaida(cena: string, area: Efeito, quem: string[], saida: Map<string, { x: number; y: number }>) {
    const catalogo = this.viva(cena).tokens.some((t) => quem.includes(t.id) && t.ameaca) ? await import('../catalogo/ameacas').then((m) => m.AMEACAS, () => null) : null
    const r = area.ritual!
    const { partes, lembrete } = areaDoRitual(r.id, r.forma)!.aoSair!
    this.rolarPerigo(chaveDasPartes(r.id, partes, r.dtDoRitual, lembrete), quem, { cena, catalogo, saida })
  }

  /** O cartão do perigo saiu da tela. Quem tentava sair de uma área sai, menos os que falharam. */
  fecharPerigo(p: PerigoRolado, falharam: string[] = []) {
    this.perigosRolados = this.perigosRolados.filter((x) => x !== p)
    if (!p.saida) return
    for (const l of p.linhas) this.saindo.delete(`${p.cena} ${l.token}`)
    if (!this.salvas.has(p.cena)) return
    const presos = [...falharam, ...acompanhantes(this.viva(p.cena), falharam)]
    const saem = [...p.saida].filter(([id]) => !presos.includes(id))
    if (saem.length) this.mudarEm(p.cena, (c) => {
      for (const [id, lugar] of saem) {
        const t = c.tokens.find((x) => x.id === id)
        if (t) Object.assign(t, lugar)
      }
    })
  }

  /** Quem conjurou quis, ou não, que este token fosse afetado pela área. */
  escolherNaArea(id: string, token: string, afetado: boolean) {
    this.alterar((c) => {
      const r = c.efeitos.find((e) => e.id === id)?.ritual
      if (r) r.escolhas = { ...r.escolhas, [token]: afetado }
    }, `area-${id}`)
  }

  /** O teste contra um perigo: contra rituais, conta o elemento de quem resiste. */
  testeDoPerigo(token: Token, pericia: string, chave: string, catalogo: AmeacaCatalogo[] | null): TesteMesa {
    const ficha = this.fichaDo(token)
    const numeros = numerosDoToken(token, catalogo)
    const teste = pericia === 'luta' ? this.testeDoConfronto(token, 'luta', catalogo) : pericia !== 'atletismo' ? this.testeDeResistencia(token, pericia as ChaveResistencia, catalogo) : ficha ? ficha.pericias.atletismo : { dados: numeros?.atributos.FOR ?? 1, bonus: 0 }
    const elemento = ritualNoCatalogo({ catalogId: ritualDaChave(chave), name: '' })?.elemento
    return elemento ? { dados: teste.dados + this.dadosContra(token, elemento, catalogo), bonus: teste.bonus } : teste
  }

  /** d20 a mais ou a menos contra um ritual deste elemento: criaturas do mesmo ou do oprimido, e quem tem afinidade. */
  dadosContra(token: Token, elemento: string, catalogo: AmeacaCatalogo[] | null): number {
    const ficha = this.fichaDo(token)
    return dadosContraRitual(elemento, ficha ? [ficha.afinidade] : (numerosDoToken(token, catalogo)?.elementos ?? []))
  }

  /** Aplica o que o mestre confirmou, um token de cada vez. */
  async aplicarPerigo(chave: string, linhas: { linha: LinhaDoPerigo; valor: number; fisico: number; sanidade?: number }[]) {
    const autor = this.cena.tokens.find((t) => t.id === autorDaChave(chave))
    for (const { linha, valor, fisico, sanidade } of linhas) {
      const token = this.cena.tokens.find((t) => t.id === linha.token)
      if (!token || !this.podeMudarFicha(token)) continue
      const caso = casoDaLinha(linha)
      const { d, rodadas, perdeu } = caso
      // Alguém já rolou esta rodada pela ficha: não pode valer duas vezes.
      if (this.perigosDe(token).find((e) => e.key === chave)?.tests !== linha.antes?.tests) {
        this.aoAjudar(perigoDe(chave)!.nome, `${token.nome || 'O token'} já fez este teste pela ficha: nada mudou aqui.`)
        continue
      }
      const cai = d.golpe?.derruba && deJogador(token) ? ['morrendo', 'inconsciente'] : []
      const novas = [...(d.golpe?.condicoes ?? []), ...cai].filter((c) => !token.condicoes.includes(c))
      const fica = d.fica && { ...d.fica, lost: d.fica.lost + perdeu, conditions: [...d.fica.conditions.filter((c) => !d.saem.includes(c)), ...novas] }
      if (valor) await this.somarPv([token.id], -valor, () => fisico)
      // A metade que o Vínculo de Sangue passou para o alvo volta para quem conjurou.
      if (valor && autor && perigoDe(chave)!.vinculo) await this.somarPv([autor.id], caso.dano)
      if (sanidade) await this.somarRecurso([token.id], this.fichaDo(token)?.recursos.some((r) => r.chave === 'pd') ? 'pd' : 'san', -sanidade)
      for (const c of d.saem) await this.mudarCondicao([token.id], c, false)
      for (const c of novas) await this.mudarCondicao([token.id], c, true, rodadas)
      await this.gravarPerigo(token, chave, fica, perdeu)
    }
  }

  /** Um ritual que faz algo no alvo, à espera de o mestre dizer em quem. */
  ritualLancado = $state.raw<RitualLancado | null>(null)

  /** Habilidade de uma ameaça, à espera de o mestre dizer em quem. */
  especialUsado = $state.raw<EspecialUsado | null>(null)
  /** As usadas neste combate, para lembrar das que valem uma vez por rodada ou por cena: não é gravado. */
  private especiaisUsados = $state.raw<Record<string, number>>({})
  private marcaDoEspecial = (token: Token, nome: string) => `${this.cenaId}:${token.id}:${nome}`

  jaUsouEspecial(token: Token, e: Especial): boolean {
    const rodada = this.especiaisUsados[this.marcaDoEspecial(token, e.nome)]
    return !!e.limite && rodada !== undefined && (e.limite === 'cena' || rodada === (this.cena.iniciativa?.rodada ?? 0))
  }

  /** Só o mestre vê. A manobra rola na hora; o que atinge alguém espera a escolha dos alvos. */
  async usarEspecial(token: Token, e: Especial, alvo?: Token): Promise<string> {
    this.especiaisUsados = { ...this.especiaisUsados, [this.marcaDoEspecial(token, e.nome)]: this.cena.iniciativa?.rodada ?? 0 }
    if (e.chave) this.especialUsado = { id: ++this.proximoComeco, chave: e.chave, titulo: `${token.nome || 'Token'}: ${e.nome}`, token: token.id, cena: this.cenaId, alcance: e.alcance, todos: e.todos, alvo: alvo?.id }
    if (e.manobra && alvo) this.manobrar(token, e.manobra.chave, alvo, 0, e.manobra.bonus)
    if (e.rola) return `Deu ${rolarExpressao(e.rola).total}`
    if (!e.cura) return ''
    const cura = rolarExpressao(e.cura).total
    await this.somarPv([token.id], cura)
    return `Recuperou ${cura} PV`
  }

  private lancarRitual(r: Pick<RolagemMesa, 'nome' | 'titulo' | 'tokens'> & SoDoMestre, valor: number) {
    this.danoRolado = null
    const { especial } = r.ritual!
    if (especial) {
      const daqui = r.tokens.find((id) => this.cena.tokens.some((t) => t.id === id)) ?? ''
      this.especialUsado = { id: ++this.proximoComeco, chave: especial, titulo: `${r.nome}: ${r.titulo}`, token: daqui, cena: this.cenaId, alcance: r.alcance?.chave, todos: false, alvo: this.alvosDe(r.nome, r.tokens)[0], valor }
      return
    }
    this.ritualLancado = { id: ++this.proximoComeco, titulo: `${r.nome}: ${r.titulo.replace(/:.*/, '')}`, de: r.tokens, alvos: this.alvosDe(r.nome, r.tokens), cena: this.cenaId, alcance: r.alcance, ritual: { ...r.ritual!, dt: r.ritual!.dt + dtDasAreas(this.cena, r.tokens) }, valor }
  }

  /** Quem conjurou parou de sustentar: o ritual sai dos alvos e dos aliados. */
  private async largarSustentados(ficha: FichaMesa, rituais: string[]) {
    for (const f of this.fichas) {
      const saem = f.comRituais.filter((x) => rituais.includes(ritualDaChave(x)))
      // Pode ser o de outra pessoa que sustenta o mesmo ritual.
      if (f.id === ficha.id || !f.editavel || !saem.length || this.fichas.some((o) => o.sustenta.some((r) => saem.some((x) => ritualDaChave(x) === r)))) continue
      await this.mudarFicha(f, { comRituais: f.comRituais.filter((x) => !saem.includes(x)) }, (bruto) => {
        if (Array.isArray(bruto.scene?.effects)) bruto.scene.effects = bruto.scene.effects.filter((x: unknown) => !saem.includes(String(x)))
      })
    }
    for (const id of new Set([...this.cenasNoAr, this.cenaId])) {
      const { tokens } = this.viva(id)
      const autores = tokens.filter((t) => t.fichaId === ficha.id).map((t) => t.id)
      const acaba = (e: Efeito) => !!e.ritual && rituais.includes(e.ritual.id) && autores.includes(e.ritual.autor)
      if (this.viva(id).efeitos.some(acaba)) this.mudarEm(id, (c) => (c.efeitos = c.efeitos.filter((e) => !acaba(e))))
      for (const t of tokens) for (const e of [...this.perigosDe(t)]) if (rituais.includes(ritualDaChave(e.key)) && autores.includes(autorDaChave(e.key))) await this.sairDoPerigo(t, e.key)
    }
  }

  /** Eco Espiral no começo do turno de quem conjurou: concentra, guardando o dano que o alvo sofre, e depois explode. */
  private async ecoar(cena: string, autores: string[], catalogo: AmeacaCatalogo[] | null) {
    for (const t of [...this.viva(cena).tokens]) {
      for (const e of [...this.perigosDe(t)]) {
        const eco = perigoDe(e.key)?.eco
        if (!eco || !autores.includes(autorDaChave(e.key))) continue
        if (e.passes < eco) await this.gravarPerigo(t, e.key, { ...e, passes: e.passes + 1 })
        else if (e.stage) this.rolarPerigo(e.key, [t.id], { cena, catalogo, dano: String(e.stage) })
        else await this.gravarPerigo(t, e.key, null)
      }
    }
  }

  /** O dano que acabou de sair: vai para o eco de quem sofreu e para o vínculo de quem o conjurou. */
  private async rituaisNoDano(t: Token, dano: number) {
    if (dano <= 0) return
    for (const e of [...this.perigosDe(t)]) if (perigoDe(e.key)?.eco && e.passes) await this.gravarPerigo(t, e.key, { ...e, stage: e.stage + dano })
    const metade = Math.floor(dano / 2)
    if (metade) for (const x of this.cena.tokens) for (const e of this.perigosDe(x)) if (perigoDe(e.key)?.vinculo && autorDaChave(e.key) === t.id) this.rolarPerigo(e.key, [x.id], { dano: String(metade) })
  }

  // ---------- Dissipar Ritual ----------

  /** Alguém fez o teste, e o mestre escolhe o que acaba. */
  dissipando = $state.raw<{ id: number; nome: string; total: number } | null>(null)

  /** O que está ativo na cena, com a DT de cada um; null = a ficha não guarda a DT. */
  rituaisAtivos(tokens: string[]): { chave: string; nome: string; onde: string; dt: number | null; tirar: () => unknown }[] {
    const quais = this.cena.tokens.filter((t) => !tokens.length || tokens.includes(t.id))
    const nome = (t: Token) => t.nome || 'Token sem nome'
    return [
      ...quais.flatMap((t) => [
        ...this.perigosDe(t).flatMap((e) => {
          const p = perigoDe(e.key)
          return p?.grupo === 'ritual' ? [{ chave: `${t.id}:${e.key}`, nome: p!.nome, onde: nome(t), dt: Number(e.key.split(':')[4]) || null, tirar: () => this.sairDoPerigo(t, e.key) }] : []
        }),
        ...(this.fichaDo(t)?.comRituais ?? []).filter((x, i, todos) => todos.indexOf(x) === i).map((x) => ({ chave: `${t.id}:${x}`, nome: efeitoDoRitual(x)?.nome ?? 'Ritual', onde: nome(t), dt: null, tirar: () => this.tirarRitual(t, x) })),
      ]),
      ...this.cena.efeitos.flatMap((e) => (e.ritual && (!tokens.length || naArea(this.cena, e).some((t) => tokens.includes(t.id))) ? [{ chave: e.id, nome: e.nome || e.ritual.titulo, onde: 'no mapa', dt: e.ritual.dtDoRitual || null, tirar: () => this.apagarArea(e.id) }] : [])),
    ]
  }

  private async tirarRitual(token: Token, chave: string) {
    const f = this.fichaDo(token)
    if (!f?.editavel) return this.aoAjudar('Dissipar Ritual', `${token.nome}: a ficha não deixa o mestre editar. Tire à mão, em "Nesta cena".`)
    await this.mudarFicha(f, { comRituais: f.comRituais.filter((x) => x !== chave) }, (bruto) => {
      if (Array.isArray(bruto.scene?.effects)) bruto.scene.effects = bruto.scene.effects.filter((x: unknown) => x !== chave)
    })
  }

  /** O perigo acabou: sai ele e as condições que vieram dele. */
  async sairDoPerigo(token: Token, chave: string) {
    const e = this.perigosDe(token).find((x) => x.key === chave)
    if (!e) return
    for (const c of e.conditions) await this.mudarCondicao([token.id], c, false)
    await this.gravarPerigo(token, chave, null)
  }

  private async gravarPerigo(token: Token, chave: string, fica: PerigoNaFicha | null, perdeu = 0) {
    const troca = (lista: PerigoNaFicha[]) => trocarPerigo(lista, chave, fica)
    const antes = this.perigosDe(token)
    if (!fica && !antes.some((e) => e.key === chave)) return
    const ficha = this.fichaDo(token)
    if (ficha) {
      await this.mudarFicha(ficha, { perigos: troca(ficha.perigos) }, (bruto) => {
        bruto.hazards = troca(Array.isArray(bruto.hazards) ? bruto.hazards : [])
      })
      return
    }
    this.alterar((c) => {
      const t = c.tokens.find((t) => t.id === token.id)
      if (!t) return
      t.perigos = troca(t.perigos ?? [])
      if (perdeu && t.pv) {
        t.pv.max = Math.max(1, t.pv.max - perdeu)
        t.pv.atual = Math.min(t.pv.atual, t.pv.max)
      }
    })
  }

  /** O ataque acertou: o veneno sai da arma e quem foi atingido faz o teste. */
  envenenar(chave: string, atingidos: string[], autores: string[], catalogo: AmeacaCatalogo[] | null) {
    this.rolarPerigo(chave, atingidos, { catalogo })
    const ficha = this.fichas.find((f) => f.editavel && this.cena.tokens.some((t) => autores.includes(t.id) && t.fichaId === f.id))
    if (!ficha) return
    void this.mudarFicha(ficha, {}, (bruto) => {
      const lista = bruto.scene?.poisons
      const i = Array.isArray(lista) ? lista.findIndex((v: { key?: string }) => v?.key === chave) : -1
      if (i >= 0) lista.splice(i, 1)
    })
  }

  // ---------- Cobertura, camuflagem e dano massivo ----------

  /** Proteção que o mestre marcou em cada token; vale enquanto ele não sai do lugar. Não é gravada. */
  private protecoes = $state.raw<Record<string, { p: Protecao; x: number; y: number }>>({})

  /** Para quem ataca cego, todos têm camuflagem total. */
  protecaoDe(alvo: Token, de: string[]): Protecao {
    const marcada = this.protecoes[alvo.id]
    if (marcada && marcada.x === alvo.x && marcada.y === alvo.y) return marcada.p
    const cego = this.cena.tokens.some((t) => de.includes(t.id) && this.condicoesDe(t).includes('cego'))
    return cego ? { cobertura: false, camuflagem: 50 } : SEM_PROTECAO
  }

  proteger(alvo: Token, p: Protecao) {
    this.protecoes = { ...this.protecoes, [alvo.id]: { p, x: alvo.x, y: alvo.y } }
  }

  /** Testes de dano massivo já rolados, à espera de o mestre confirmar. */
  massivos = $state.raw<{ id: number; cena: string; token: string; dano: number; dt: number; total: number; passou: boolean }[]>([])

  private conferirMassivo(t: Token, dano: number, sobrou: number) {
    const dt = deJogador(t) && t.pv ? dtDoDanoMassivo(t.pv.max, dano, sobrou) : null
    if (dt === null) return
    const teste = this.testeDeResistencia(t, 'fortitude', null)
    const { total } = rolarTeste(teste.dados, teste.bonus)
    const passou = total >= dt
    this.massivos = [...this.massivos, { id: ++this.proximoComeco, cena: this.cenaId, token: t.id, dano, dt, total, passou }]
    if (t.oculto || this.preparando) return
    const rolagem: RolagemMesa = { nome: t.nome || 'Token', titulo: `Dano massivo: Fortitude DT ${dt}, ${passou ? 'passou' : 'falhou'}`, resultado: String(total), critico: false, tokens: [t.id] }
    this.repassar({ t: 'rolagem', rolagem }, { cena: this.cenaId })
  }

  fecharMassivo(id: number) {
    this.massivos = this.massivos.filter((m) => m.id !== id)
  }

  async cairDoMassivo({ id, token }: { id: number; token: string }) {
    this.fecharMassivo(id)
    await this.mudarPv(token, 0)
  }

  // ---------- Manobras, fintar e assustar ----------

  /** Teste de alguém contra o do alvo, à espera de o mestre dizer o que acontece. */
  confronto = $state.raw<{ chave: string; nome: string; total: number; de: string[]; alvos: string[]; cena: string } | null>(null)

  /** O teste de quem resiste: da ficha, do catálogo, da criatura ou, em Luta, o melhor ataque de perto do token. */
  testeDoConfronto(token: Token, contra: ConfrontoMesa['contra'], catalogo: AmeacaCatalogo[] | null): TesteMesa {
    if (contra !== 'luta') return this.testeDeResistencia(token, contra, catalogo)
    const daFicha = this.fichaDo(token)?.pericias.luta
    if (daFicha) return { dados: daFicha.dados, bonus: daFicha.bonus }
    const ataques = token.acoes.flatMap((a) => (a.teste ? [{ ...a.teste, perto: !a.alcance || a.alcance === 'toque' }] : []))
    const dePerto = ataques.filter((a) => a.perto)
    const [melhor] = (dePerto.length ? dePerto : ataques).sort((a, b) => b.bonus - a.bonus || b.dados - a.dados)
    return melhor ? { dados: melhor.dados, bonus: melhor.bonus } : { dados: 1, bonus: 0 }
  }

  /** Manobra de um token do mestre. */
  manobrar(token: Token, chave: string, alvo: Token, aMais = 0, soma = 0) {
    const c = confrontoPor(chave)
    if (!c) return
    const { dados, bonus } = this.testeDoConfronto(token, 'luta', null)
    const r = rolarTeste(dados + aMais, bonus + soma)
    const cena = this.cenaId
    const nome = token.nome || 'Token'
    const secreta = token.oculto || this.preparando
    const rolagem: RolagemMesa = { nome, titulo: `${c.nome} em ${alvo.nome || 'alguém'}`.slice(0, 200), resultado: String(r.total), critico: false, tokens: [token.id], dados: dadosDaMesa(r.dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))), pele: $state.snapshot(dados3d.pele) }
    this.mostrarRolagem({ ...rolagem, ...(secreta ? { nome: `${nome} (só você vê)` } : {}) }, () => (this.confronto = { chave, nome, total: r.total, de: [token.id], alvos: [alvo.id], cena }))
    if (!secreta) this.repassar({ t: 'rolagem', rolagem }, { cena })
  }

  /** O que a vitória faz: as condições entram no alvo, sai a de quem se soltou e o alvo é empurrado. */
  async vencerConfronto(r: ResultadoConfronto, alvo: Token, autor: Token | undefined) {
    this.confronto = null
    if (r.empurra && autor) this.empurrar(alvo, autor, r.empurra)
    if (r.sai && autor) await this.mudarCondicao([autor.id], r.sai, false)
    for (const { chave, rodadas } of r.entram ?? []) await this.mudarCondicao([alvo.id], chave, true, rodadas ?? null)
  }

  /** Afasta o alvo em linha reta, de casa em casa, até uma parede ou a beira do mapa. */
  private empurrar(alvo: Token, autor: Token, metros: number) {
    const { grade, mapa } = this.cena
    const { largura, altura } = dimensoes(this.cena)
    const casas = Math.max(1, Math.round(metros / grade.metros))
    const { i, j } = emCasas(grade, alvo.x - autor.x, alvo.y - autor.y)
    const maior = Math.max(Math.abs(i), Math.abs(j))
    if (!maior) return
    const paredes = bloqueios(this.cena)
    let onde = { x: alvo.x, y: alvo.y }
    for (let n = 1; n <= casas; n++) {
      const passo = deCasas(grade, Math.round((i / maior) * n), Math.round((j / maior) * n))
      const p = { x: alvo.x + passo.x, y: alvo.y + passo.y }
      if (atravessa(paredes, onde, p) || (mapa && (p.x < 0 || p.y < 0 || p.x > largura || p.y > altura))) break
      onde = p
    }
    this.alterar((c) => Object.assign(c.tokens.find((t) => t.id === alvo.id)!, onde))
  }

  /** Quem pode levar este dano: só quem está no alcance do ataque. Null = ataque sem alcance conhecido ou feito em outra cena. */
  get alcanceDoDano(): { token: Token; chave: ChaveAlcance; alvos: Token[] } | null {
    return this.alcanceDe((this.danoRolado ?? this.ritualLancado)?.alcance)
  }

  alcanceDe(alcance: AlcanceDoDano | undefined): { token: Token; chave: ChaveAlcance; alvos: Token[] } | null {
    const token = alcance && this.cena.tokens.find((t) => alcance.tokens.includes(t.id))
    return token ? { token, chave: alcance.chave, alvos: noAlcance(this.cena, token, alcance.chave) } : null
  }

  separarDano(r: Pick<RolagemMesa, 'nome' | 'titulo' | 'tokens'> & SoDoMestre, valor?: number) {
    if (r.ataques) return void (this.ataquesRolados = r.ataques)
    if (r.ritual?.noAlvo || r.ritual?.area || r.ritual?.especial) return this.lancarRitual(r, valor ?? 0)
    const dano = this.danoDe(r, valor)
    if (dano) this.danoRolado = { ...dano, escolhido: true }
  }

  /** O dano como está a mesa agora: com os dados ainda rolando, a cena aberta ou quem mira pode mudar. */
  private danoDe(r: Pick<RolagemMesa, 'nome' | 'titulo' | 'tokens'> & SoDoMestre, valor?: number): NonNullable<typeof this.danoRolado> | null {
    if (!valor || valor <= 0) return null
    return { valor: Math.min(9999, valor), titulo: `${r.nome}: ${r.titulo.replace(/:.*/, '')}`, de: r.tokens, alvos: this.alvosDe(r.nome, r.tokens), cena: this.cenaId, alcance: r.alcance, golpe: r.golpe, ritual: r.ritual && { ...r.ritual, dt: r.ritual.dt + dtDasAreas(this.cena, r.tokens) }, veneno: r.veneno }
  }

  /** Mostra uma imagem da biblioteca a todos, por cima do mapa; null para de mostrar. */
  async mostrarATodos(hash: string | null) {
    if (hash) await this.carregarImagens([hash])
    this.mostrada = hash
    this.mostradaVideo = !!this.biblioteca.find((b) => b.hash === hash)?.video
    this.repassar({ t: 'mostrar', imagem: hash, video: this.mostradaVideo })
    // Quem já viu pode rever; vídeo é pesado demais para ficar guardado com cada jogador.
    if (hash && !this.mostradaVideo && !this.pistas.includes(hash)) await this.mudarPistas([...this.pistas, hash])
  }

  private async mudarPistas(pistas: string[]) {
    this.pistas = pistas.slice(-LIMITE_PISTAS)
    this.repassar({ t: 'pistas', pistas: this.pistas })
    await this.salvarOpcoes()
  }

  mandarBilhete(nome: string, texto: string) {
    const quem = [...this.jogadores.values()].filter((j) => j.nome === nome)
    if (!quem.length) return this.aoErro('O bilhete não foi', new Error(`${nome} saiu da mesa.`))
    for (const j of quem) j.ligacao.enviar({ t: 'bilhete', texto } satisfies MensagemMestre)
  }

  tirarPista(hash: string) {
    this.mudarPistas(this.pistas.filter((h) => h !== hash)).catch((e) => this.aoErro('Não foi possível salvar as pistas neste aparelho', e))
  }

  /** Nunca repete, nem depois de recarregar a página: é por ele que cada aparelho sabe que o som é outro. */
  private ultimoSom = Date.now()
  /** Sons soltos, iguais para todos. */
  private efeitos: SomNoAr[] = []

  readonly musicas = new Musicas({
    cenas: () => ({ noAr: this.cenasNoAr, ouvida: this.preparando ? this.cenaNoArId : this.cenaId }),
    combate: (id) => !!this.viva(id).iniciativa,
    daCena: (id) => this.salvas.get(id)?.musica,
    duracao: (hash) => {
      const som = this.biblioteca.find((b) => b.hash === hash)
      return som && (som.duracao ?? 0)
    },
    numero: () => ++this.ultimoSom,
    carregar: (hash) => this.carregarImagens([hash]),
    mostrar: (hash, blob) => this.mostrarImagem(hash, blob),
    lerTema: (ficha) => this.lerTema(ficha),
    avisar: () => this.avisarSons(),
    salvar: () => void this.salvarOpcoes().catch((e) => this.aoErro('Não foi possível salvar a música neste aparelho', e)),
    salvarListas: (listas) => void guarda.salvarMusicas(listas).catch((e) => this.aoErro('Não foi possível salvar as listas neste aparelho', e)),
    falhou: (titulo, e) => this.aoErro(titulo, e),
  })
  /** Lista da cena aberta aqui. */
  musicaDaCena = $state('')

  async escolherMusicaDaCena(lista: string) {
    const salva = this.salvas.get(this.cenaId)
    if (!salva) return
    salva.musica = lista || undefined
    this.musicaDaCena = lista
    this.musicas.conferir()
    await guarda.salvarCena(salva)
  }

  /** A cena aberta ou a dos jogadores mudou: o que se ouve aqui também pode mudar. */
  private conferirMusica() {
    this.musicas.conferir()
    this.avisarSons()
  }

  private temasLidos = new Map<string, Blob>()

  private async lerTema(id: string): Promise<Blob | null> {
    const tema = this.fichas.find((f) => f.id === id)?.tema
    if (!tema) return null
    let blob = this.temasLidos.get(tema)
    if (!blob) {
      const dados = await comInternet(() => lerArquivoDaFicha(this.db, id, tema))
      blob = (dados && somDaFicha(dados)) || undefined
      if (blob) this.temasLidos.set(tema, blob)
    }
    return blob ?? null
  }

  private sonsDe = (cena: string): SomNoAr[] => [...this.efeitos, ...this.musicas.sons(cena)]

  /** Atualiza o que toca aqui e avisa cada jogador para quem alguma coisa mudou. */
  private avisarSons() {
    if (this.encerrada) return
    const daqui = this.sonsDe(this.preparando ? this.cenaNoArId : this.cenaId)
    const igual = (a: SomNoAr, b?: SomNoAr) => !!b && a.hash === b.hash && a.n === b.n && a.volume === b.volume && a.repetir === b.repetir
    if (daqui.length !== this.sons.length || !daqui.every((s, i) => igual(s, this.sons[i]))) this.sons = daqui
    const video = this.musicas.video(this.preparando ? this.cenaNoArId : this.cenaId)
    if (JSON.stringify(video) !== JSON.stringify(this.video)) this.video = video
    for (const j of this.jogadores.values()) if (j.nome) this.mandarSons(j)
  }

  private mandarSons(jogador: Jogador) {
    const cena = this.cenaDe(jogador.nome)
    const sons = this.sonsDe(cena)
    const proxima = this.musicas.proxima(cena)
    const video = this.musicas.video(cena)
    const chave = JSON.stringify([sons, proxima, video])
    if (jogador.sons === chave) return
    jogador.sons = chave
    jogador.ligacao.enviar({
      t: 'sons',
      sons: sons.map(({ hash, n, repetir, volume, comecou, papel }) => ({ imagem: hash, n, repetir, volume, ha: Math.max(0, Date.now() - comecou), ...(papel ? { papel } : {}) })),
      ...(proxima ? { proxima } : {}),
      ...(video ? { video: { video: video.video, lista: video.lista, n: video.n, indice: video.indice, segundos: video.segundos, tocando: video.tocando, volume: video.volume, ha: Math.max(0, Date.now() - video.comecou) } } : {}),
    } satisfies MensagemMestre)
  }

  private mudarSons(sons: SomNoAr[]) {
    this.efeitos = sons
    this.avisarSons()
  }

  /** Toca um som da biblioteca para todos, do começo. */
  async tocar(hash: string, repetir: boolean, volume = 0.7) {
    const outros = () => this.efeitos.filter((s) => s.hash !== hash)
    if (outros().length >= LIMITE_SONS) throw new Error('Já há sons demais tocando. Pare um deles antes.')
    await this.carregarImagens([hash])
    this.mudarSons([...outros(), { hash, n: ++this.ultimoSom, repetir, volume, comecou: Date.now() }])
  }

  mudarSom(hash: string, muda: Partial<Pick<SomNoAr, 'repetir' | 'volume'>>) {
    this.mudarSons(this.efeitos.map((s) => (s.hash === hash ? { ...s, ...muda } : s)))
  }

  /** Para um som solto. */
  pararSom(hash: string) {
    this.mudarSons(this.efeitos.filter((s) => s.hash !== hash))
  }

  /** Leva a vista de quem está nesta cena para esta parte do mapa. */
  levarCamera(camera: Camera) {
    if (!this.preparando) this.repassar({ t: 'camera', ...camera, ...dentroDoMapa(this.cena, camera.x, camera.y) }, { cena: this.cenaId })
  }

  // ---------- Biblioteca ----------

  /** `pasta` e `lado` (tamanho do token) valem também para uma imagem que já estava na biblioteca. */
  async guardarNaBiblioteca(arquivo: Blob, nome: string, tipo: guarda.ItemBiblioteca['tipo'], { pasta, sugerida, lado, abrir = true }: { pasta?: string; /** Só para o que ainda não está em nenhuma. */ sugerida?: string; lado?: number; /** Falso = só guardar: quem abre dezenas de uma vez não vai usar todas agora. */ abrir?: boolean } = {}): Promise<guarda.ItemBiblioteca> {
    const animado = arquivo.type.startsWith('video/')
    if (animado && tipo === 'token') throw new Error('Vídeo não serve como token.')
    const { hash, blob, largura, altura, video, animada, duracao } =
      tipo === 'som' ? await prepararSom(arquivo) : animado ? await prepararVideo(arquivo) : tipo === 'mapa' ? await prepararMapa(arquivo) : await prepararImagem(arquivo, { token: LADO_TOKEN, imagem: LADO_IMAGEM }[tipo])
    const jaTem = this.biblioteca.find((b) => b.hash === hash)
    if (jaTem) {
      if (jaTem.tipo !== tipo && !jaTem.tambem?.includes(tipo)) {
        const guardada = await guarda.obterImagem(hash)
        if (guardada) await guarda.salvarImagem({ ...guardada, tambem: [...(jaTem.tambem ?? []), tipo] })
        this.biblioteca = await guarda.listarBiblioteca()
      }
      // Guardada antes como token, ou por uma versão que ainda não reconhecia imagem animada.
      if (animada && !jaTem.animada) await this.mudarItens([hash], () => ({ animada }))
      const destino = pasta || (tipo !== 'som' && !jaTem.pastas?.[tipo] && sugerida)
      if (destino && tipo !== 'som') await this.porNaPasta(tipo, [hash], destino)
      if (lado) await this.mudarItens([hash], () => ({ lado }))
      if (abrir) await this.carregarImagens([hash])
      return this.biblioteca.find((b) => b.hash === hash) ?? jaTem
    }
    const item = { hash, nome: nome.trim().slice(0, 80) || 'Sem nome', tipo, largura, altura, ...(video ? { video } : {}), ...(animada ? { animada } : {}), ...(duracao ? { duracao } : {}), ...(pasta || sugerida ? { pastas: { [tipo]: pasta || sugerida } } : {}), ...(lado ? { lado } : {}) }
    await guarda.salvarImagem({ ...item, blob })
    guarda.pedirPersistencia()
    if (abrir) this.mostrarImagem(hash, blob)
    if (tipo === 'mapa' && vaiInteiro({ video: !!video, animada })) this.levePronto(hash)
    // Sem reler tudo do aparelho: com centenas guardadas, cada imagem nova demoraria mais que a anterior.
    this.biblioteca = guarda.comItem(this.biblioteca, item)
    return item
  }

  /**
   * Traz muitas imagens de fora, uma por vez. O que já está na biblioteca fica como o mestre deixou, então dá
   * para importar de novo. Uma imagem com defeito não impede as outras; sem espaço no aparelho, para ali.
   */
  async importarItens(itens: ItemDeFora[], aoAndar: (feitos: number) => void = () => {}, parou = () => false): Promise<ResultadoImportacao> {
    const r: ResultadoImportacao = { hashes: new Map(), novos: 0, repetidos: 0, falhas: [], semEspaco: false }
    const guardados = new Map(this.biblioteca.map((b) => [b.hash, { tipo: b.tipo, tambem: b.tambem }]))
    for (const [i, { id, nome, tipo, pasta, lado, abrir }] of itens.entries()) {
      if (parou() || this.encerrada) break
      aoAndar(i)
      try {
        const arquivo = await abrir()
        const video = arquivo.type.startsWith('video/')
        if (video && tipo === 'token') throw new Error('Vídeo não serve como token.')
        const pronta = video ? await prepararVideo(arquivo) : tipo === 'mapa' ? await prepararMapa(arquivo) : await prepararImagem(arquivo, tipo === 'token' ? LADO_TOKEN : LADO_IMAGEM)
        const { hash } = pronta
        const jaTem = guardados.get(hash)
        const outraLista = !!jaTem && jaTem.tipo !== tipo && !jaTem.tambem?.includes(tipo)
        if (!jaTem) await guarda.salvarImagem({ ...pronta, nome: nome.trim().slice(0, 80) || 'Sem nome', tipo, ...(pasta ? { pastas: { [tipo]: pasta } } : {}), ...(lado ? { lado } : {}) })
        else if (outraLista) {
          const guardada = await guarda.obterImagem(hash)
          if (guardada) await guarda.salvarImagem({ ...guardada, tambem: [...(guardada.tambem ?? []), tipo], pastas: { ...(pasta ? { [tipo]: pasta } : {}), ...guardada.pastas }, lado: guardada.lado ?? lado })
        }
        if (!jaTem || outraLista) {
          guardados.set(hash, jaTem ? { ...jaTem, tambem: [...(jaTem.tambem ?? []), tipo] } : { tipo, tambem: undefined })
          r.novos++
        } else r.repetidos++
        r.hashes.set(id, hash)
      } catch (e) {
        if ((e as DOMException).name === 'QuotaExceededError') {
          r.semEspaco = true
          break
        }
        r.falhas.push({ nome, motivo: e instanceof Error ? e.message : String(e) })
      }
    }
    guarda.pedirPersistencia()
    this.biblioteca = await guarda.listarBiblioteca()
    this.completarPastas()
    await guarda.salvarPastasDaBiblioteca(this.pastas)
    return r
  }

  /** Cria as cenas do Owlbear. A que já veio antes, pelo nome, não entra de novo. A cena aberta não muda. */
  async importarCenas(cenas: BibliotecaOwlbear['cenas'], hashes: Map<string, string>): Promise<{ novas: number; repetidas: number; incompletas: string[]; vazias: string[] }> {
    const r = { novas: 0, repetidas: 0, incompletas: [] as string[], vazias: [] as string[] }
    if (!cenas.length) return r
    const pasta = await this.criarPasta('cena', PASTA_OWLBEAR)
    const antes = new Set([...this.salvas.values()].filter((c) => c.pasta === pasta).map((c) => c.nome))
    for (const { nome, imagens, montar } of cenas) {
      const nova = this.cenaNova(nome)
      if (antes.has(nova.nome)) {
        r.repetidas++
        continue
      }
      const postas = new Map<string, ImagemPosta>()
      for (const id of imagens) {
        const item = this.biblioteca.find((b) => b.hash === hashes.get(id))
        if (item) postas.set(id, { hash: item.hash, video: item.video, animada: item.animada, transparente: !item.video && (await this.transparente(item.hash)) })
      }
      // Nenhuma imagem entrou: seria uma cena vazia.
      if (imagens.length && !postas.size) {
        r.vazias.push(nova.nome)
        continue
      }
      if (postas.size < imagens.length) r.incompletas.push(nova.nome)
      nova.cena = montar(postas, () => gerarCodigo(12))
      nova.pasta = pasta
      await guarda.salvarCena(nova)
      this.salvas.set(nova.id, nova)
      r.novas++
    }
    this.listarNomes()
    return r
  }

  private async mudarItens(hashes: string[], mudar: Parameters<typeof guarda.mudarItens>[1]) {
    await guarda.mudarItens(hashes, mudar)
    this.biblioteca = await guarda.listarBiblioteca()
  }

  /** Nome de um mapa, de uma figura ou de um modelo. Os que já estão no mapa não mudam. */
  async renomearItem(id: string, texto: string) {
    const nome = texto.trim().slice(0, 80)
    if (!nome) return
    if (!this.modelos.some((m) => m.id === id)) return this.mudarItens([id], () => ({ nome }))
    await this.trocarModelos(this.modelos.map((m) => (m.id === id ? { ...m, nome: nome.slice(0, 60) } : m)))
  }

  /** Tamanho com que os tokens entram no mapa, em quadrados. Os que já estão nele não mudam. */
  async mudarLado(ids: string[], lado: number) {
    if (this.modelos.some((m) => ids.includes(m.id))) {
      await this.trocarModelos(this.modelos.map((m) => (ids.includes(m.id) ? { ...m, tamanho: lado } : m)))
    }
    await this.mudarItens(ids, () => ({ lado }))
  }

  async apagarDaBiblioteca(hash: string) {
    this.gravar()
    await this.gravacao
    const cena = await guarda.quemUsa(hash)
    if (cena) throw new Error(`Esta imagem está em uso em "${cena}". Tire de lá antes de apagar.`)
    if (this.mostrada === hash) await this.mostrarATodos(null)
    this.pararSom(hash)
    if (this.pistas.includes(hash)) await this.mudarPistas(this.pistas.filter((h) => h !== hash))
    await guarda.apagarImagem(hash)
    this.leves.delete(hash)
    this.previasProntas.delete(hash)
    await apagarLeve(hash)
    await apagarMiniatura(hash)
    // Um passo antigo poderia pedir de volta a imagem apagada.
    this.historico.limpar()
    this.verHistorico()
    this.esquecerImagem(hash)
    this.biblioteca = await guarda.listarBiblioteca()
    this.musicas.tirarSom(hash)
  }

  /** A imagem de um mapa parado como ele aparece na cena, já girada. */
  private async mapaVirado(m: MapaNaCena): Promise<Blob | null> {
    const img = m.video ? null : await guarda.obterImagem(m.imagem)
    return img && (m.giro ? girarImagem(img.blob, m.giro) : img.blob)
  }

  private async acharGradeEm(m: MapaNaCena) {
    const blob = await this.mapaVirado(m)
    return blob && acharGrade(blob, m)
  }

  /** Procura a grade desenhada no mapa de baixo. Devolve se achou. */
  async acharGradeDoMapa(): Promise<boolean> {
    const antes = arrumacao(this.cena)
    const [mapa] = mapasDa(this.cena)
    const grade = mapa && (await this.acharGradeEm(mapa))
    if (!grade || arrumacao(this.cena) !== antes) return false
    const { tamanho } = grade
    this.alterar((c) => Object.assign(c.grade, { tamanho, x: (grade.x + mapa.x) % tamanho, y: (grade.y + mapa.y) % tamanho, visivel: true, tipo: 'quadrada' }))
    return true
  }

  /** Paredes propostas pela névoa automática, mostradas no mapa até o mestre usar ou desistir. */
  proposta = $state.raw<Risco[] | null>(null)

  /** Lê o desenho dos mapas que ainda não têm paredes ou, se todos têm, de todos. Nada muda na cena. */
  async lerParedesDosMapas(andamento?: (n: number) => void): Promise<Leitura> {
    const antes = arrumacao(this.cena)
    const mapas = $state.snapshot(mapasDa(this.cena)) as MapaNaCena[]
    if (!mapas.length) throw new Error('Escolha um mapa antes.')
    const sem = mapas.filter((m) => !this.cena.paredes.some((p) => mapaDaParede(mapas, p) === m))
    const lidos = sem.length ? sem : mapas
    const partes: ((sensibilidade: number) => Risco[])[] = []
    for (const [i, m] of lidos.entries()) {
      const img = await guarda.obterImagem(m.imagem)
      if (!img) throw new Error('A imagem de um dos mapas não está neste aparelho.')
      const riscos = await lerMapa(img.blob, m, this.cena.grade.tamanho, (n) => andamento?.((i + n) / lidos.length))
      // O que está debaixo de outro mapa não aparece na mesa.
      partes.push((s) => riscos(s).map((r) => ({ ...r, x1: r.x1 + m.x, y1: r.y1 + m.y, x2: r.x2 + m.x, y2: r.y2 + m.y })).filter((r) => mapaDaParede(mapas, r)?.id === m.id))
    }
    return { arrumacao: antes, mapas: lidos.map((m) => m.id), riscos: (s) => partes.flatMap((riscos) => riscos(s)) }
  }

  /** Paredes que já estão nos mapas lidos. */
  paredesNosMapas(leitura: Leitura): Parede[] {
    const mapas = mapasDa(this.cena)
    return this.cena.paredes.filter((p) => leitura.mapas.includes(mapaDaParede(mapas, p)?.id ?? ''))
  }

  /** Põe na cena as paredes propostas e liga a névoa do jeito escolhido. Diz se deu certo. */
  usarParedes(leitura: Leitura, riscos: Risco[], { passagens, trocar, jeito }: { passagens: Passagens; trocar: boolean; jeito: 'olhos' | 'salas' }): 'feito' | 'demais' | 'mudou' {
    if (arrumacao(this.cena) !== leitura.arrumacao) return 'mudou'
    const novas = paredesDosRiscos(riscos, passagens, () => gerarCodigo(12))
    const saem = new Set(trocar ? this.paredesNosMapas(leitura).map((p) => p.id) : [])
    if (novas.length + this.cena.paredes.length - saem.size > LIMITE_PAREDES) return 'demais'
    this.alterar((c) => {
      c.paredes = [...c.paredes.filter((p) => !saem.has(p.id)), ...novas]
      if (jeito === 'olhos') c.visaoLigada = true
      else {
        c.visaoLigada = false
        c.nevoa.ligada = true
      }
    })
    return 'feito'
  }

  /**
   * Põe mais um mapa na cena, à direita dos outros e com quadrados do mesmo tamanho. `pronto` = o arquivo de
   * onde ele veio, com paredes e luzes. Devolve o id.
   */
  async adicionarMapa(item: guarda.ItemBiblioteca, pronto?: MapaPronto): Promise<string> {
    if (!this.cena.mapa) {
      await this.usarMapa(item)
      if (pronto) this.alterar((c) => aplicarMapaPronto(c, pronto, () => gerarCodigo(12)))
      return 'mapa'
    }
    if (this.cena.mapas.length + 1 >= LIMITE_MAPAS) throw new Error(`Uma cena aceita até ${LIMITE_MAPAS} mapas.`)
    await this.carregarImagens([item.hash])
    const [baixo] = mapasDa(this.cena)
    const doBaixo = this.biblioteca.find((b) => b.hash === baixo.imagem)
    // Mapas da mesma coleção costumam ter quadrados com os mesmos pixels.
    let escala = doBaixo ? baixo.largura / (baixo.giro % 2 ? doBaixo.altura : doBaixo.largura) : 1
    let grade: { x: number; y: number } | undefined
    const { tamanho, tipo } = this.cena.grade
    if (pronto) [escala, grade] = [(pronto.colunas * tamanho) / item.largura, { x: 0, y: 0 }]
    else if (tipo === 'quadrada' && !item.video) {
      const inteiro = { ...baixo, id: 'novo', imagem: item.hash, largura: item.largura, altura: item.altura, x: 0, y: 0, giro: 0, video: false }
      const [doNovo, daCena] = [await this.acharGradeEm(inteiro), await this.acharGradeEm(baixo)]
      // A grade da cena que não casa com o próprio mapa não serve de medida para o outro.
      const casada = !daCena || Math.abs(daCena.tamanho / tamanho - 1) < 0.03
      if (doNovo && casada) [escala, grade] = [tamanho / doNovo.tamanho, doNovo]
    }
    const id = gerarCodigo(12)
    const lugar = lugarDoMapaNovo(this.cena, item, escala, grade)
    const lista = [...mapasDa(this.cena), { id, imagem: item.hash, ...lugar, video: !!item.video, ...(item.animada ? { animada: true } : {}) }]
    if (!cabem(lista)) throw new Error('Os mapas juntos ficariam grandes demais. Diminua um deles antes, ou use outra cena.')
    this.alterar((c) => {
      guardarMapas(c, lista)
      if (pronto) aplicarMapaPronto(c, pronto, () => gerarCodigo(12), mapasDa(c).find((m) => m.id === id)!)
    })
    return id
  }

  async usarMapa(item: guarda.ItemBiblioteca) {
    await this.carregarImagens([item.hash])
    this.alterar((c) => {
      if (c.mapa?.imagem === item.hash && !c.mapas.length) {
        if (item.animada) c.mapa.animada = true
        return
      }
      mapaNaCena(c, item)
      // Névoa, paredes e desenhos eram do mapa antigo; quem ficou fora do mapa novo volta para dentro.
      c.nevoa.areas = []
      c.desenhos = []
      c.efeitos = []
      c.paredes = []
      c.luzes = []
      for (const t of c.tokens) Object.assign(t, posicaoFinal(c, t, t.x, t.y))
      for (const p of c.pinos) Object.assign(p, dentroDoMapa(c, p.x, p.y))
    })
  }

  /** Arquivo de mapa com paredes, portas e luzes. */
  async usarMapaPronto(texto: string, nome: string, juntar = false): Promise<MapaPronto> {
    const pronto = lerMapaPronto(texto)
    const item = await this.guardarNaBiblioteca(pronto.imagem, nome, 'mapa')
    if (juntar) {
      await this.adicionarMapa(item, pronto)
      return pronto
    }
    await this.usarMapa(item)
    this.alterar((c) => aplicarMapaPronto(c, pronto, () => gerarCodigo(12)))
    return pronto
  }

  // ---------- Tokens ----------

  async adicionarToken(dados: { nome: string; imagem?: string; ficha?: FichaMesa; /** Troca o que um token novo costuma ter. */ mais?: Partial<Token> }, x: number, y: number): Promise<string> {
    if (this.cena.tokens.length >= LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
    const id = gerarCodigo(12)
    if (dados.imagem) await this.carregarImagens([dados.imagem])
    const livre = !!dados.imagem && (await this.transparente(dados.imagem))
    this.alterar((c) => {
      const base: Omit<Token, 'x' | 'y'> = {
        id,
        nome: dados.nome.trim().slice(0, 60),
        imagem: dados.imagem ?? null,
        cor: proximaCor(c),
        tamanho: this.biblioteca.find((b) => b.hash === dados.imagem)?.lado ?? 1,
        formato: livre ? 'livre' : 'circulo',
        formatoEscolhido: false,
        opacidade: 1,
        jogadorMove: true,
        soDono: true,
        dono: null,
        alcance: null,
        angulo: 0,
        viradoH: false,
        viradoV: false,
        luz: null,
        porCima: false,
        defesa: null,
        acoes: [],
        iniciativa: null,
        ameaca: null,
        oculto: false,
        fichaId: dados.ficha?.id ?? null,
        pv: dados.ficha ? { ...dados.ficha.pv } : null,
        temporarios: dados.ficha ? Math.min(9999, totalTemporaria(dados.ficha.temporaria)) : 0,
        condicoes: [...(dados.ficha?.condicoes ?? [])],
        prazos: [],
        pvVisivel: true,
        machucado: false,
        semPv: false,
        fixo: false,
        presoA: null,
        objeto: false,
        deitado: false,
        aura: null,
        ...dados.mais,
      }
      c.tokens.push({ ...base, ...lugarLivre(c, base, x, y) })
    })
    return id
  }

  /** Troca a figura do token; o formato acompanha o fundo dela, a não ser que o mestre já o tenha escolhido. */
  async trocarFigura(id: string, imagem: string, alterar = (mudar: (c: Cena) => void) => this.alterar(mudar)) {
    await this.carregarImagens([imagem])
    const livre = await this.transparente(imagem)
    alterar((c) => {
      const t = c.tokens.find((x) => x.id === id)
      if (t) Object.assign(t, { imagem }, t.formatoEscolhido ? {} : { formato: livre ? 'livre' : 'circulo' })
    })
  }

  /** Token de uma ficha da campanha, com a foto dela (se der para ler), os PV e as condições ao vivo. */
  async adicionarFicha(ficha: FichaMesa, x: number, y: number): Promise<string> {
    let imagem: string | undefined
    if (ficha.foto) {
      try {
        const blob = await (await fetch(ficha.foto)).blob()
        imagem = (await this.guardarNaBiblioteca(blob, ficha.nome, 'token', { sugerida: pastaDoTipo('player') })).hash
      } catch (e) {
        console.warn('Foto da ficha indisponível para o token', e)
      }
    }
    return this.adicionarToken({ nome: ficha.nome, imagem, ficha }, x, y)
  }

  /** Cópias ao lado, com o mesmo jeito. A ligação com a ficha não se repete: a cópia vira um token comum. */
  duplicarTokens(ids: string[]): string[] {
    const copias = this.copias($state.snapshot(this.cena.tokens).filter((t) => ids.includes(t.id)))
    this.alterar((c) => {
      for (const t of copias) c.tokens.push({ ...t, nome: nomeNumerado(c, t.nome), ...lugarLivre(c, t, t.x + c.grade.tamanho * Math.max(1, t.tamanho), t.y) })
    })
    return copias.map((t) => t.id)
  }

  /** Tokens novos iguais aos dados; quem acompanhava outro do mesmo grupo continua acompanhando. */
  private copias(originais: Token[]): Token[] {
    if (this.cena.tokens.length + originais.length > LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
    const novos = new Map(originais.map((t) => [t.id, gerarCodigo(12)]))
    return originais.map((t) => ({ ...t, id: novos.get(t.id)!, fichaId: null, presoA: novos.get(t.presoA ?? '') ?? null }))
  }

  /** A imagem pode ter sido apagada da biblioteca depois que o token foi copiado. */
  private semFiguraApagada(t: Token): Token {
    return t.imagem && !this.imagens[t.imagem] ? { ...t, imagem: null } : t
  }

  /** Criatura do catálogo, com os números prontos; `naOrdem`: já entra na iniciativa com o valor rolado. */
  async adicionarAmeaca(a: AmeacaCatalogo, x: number, y: number, { oculto = false, naOrdem = false } = {}) {
    const { nome, ...mais } = tokenDaAmeaca(a)
    const id = await this.adicionarToken({ nome: nomeNumerado(this.cena, nome), mais: { ...mais, oculto } }, x, y)
    if (!naOrdem) return
    this.porNaOrdem([id])
    this.rolarIniciativas([id])
  }

  async guardarModelo(id: string) {
    const token = $state.snapshot(this.cena.tokens).find((t) => t.id === id)
    if (!token) return
    if (this.modelos.filter((m) => !m.criatura).length >= LIMITE_MODELOS) throw new Error(`Dá para guardar até ${LIMITE_MODELOS} modelos.`)
    const figura = this.biblioteca.find((b) => b.hash === token.imagem)?.pastas?.token ?? ''
    const tipo = token.ameaca ? 'inimigo' : token.fichaId || token.dono ? 'player' : lerPasta(figura).tipo
    await this.trocarModelos([...this.modelos, { ...modeloDe(token), id: gerarCodigo(12), pasta: pastaDoTipo(tipo) }])
  }

  /** Grava os modelos na campanha e, à parte, só as criaturas que mudaram. */
  private async trocarModelos(lista: Modelo[]) {
    const antes = this.modelos
    const mudadas = lista.filter((m) => m.criatura && !antes.includes(m))
    const tiradas = antes.filter((m) => m.criatura && !lista.some((n) => n.id === m.id)).map((m) => m.id)
    // Primeiro no aparelho: se não couber, a lista continua dizendo a verdade.
    if (mudadas.length || tiradas.length) await guarda.mudarCriaturas(mudadas, tiradas)
    this.modelos = porNome([...lista])
    await this.salvarOpcoes()
  }

  /** Tokens desta cena que vieram desta criatura. */
  doModelo(id: string): Token[] {
    return this.cena.tokens.filter((t) => t.criatura?.modelo === id)
  }

  /** Salva a criatura (nova, se ainda não está na lista); `noMapa`: os tokens dela nesta cena mudam junto. */
  async salvarCriatura(rascunho: Modelo, { noMapa = false } = {}): Promise<Modelo> {
    const antes = this.modelos.find((m) => m.id === rascunho.id && m.criatura)
    if (!antes && this.modelos.filter((m) => m.criatura).length >= LIMITE_CRIATURAS) throw new Error(`Dá para salvar até ${LIMITE_CRIATURAS} criaturas.`)
    const livre = !!rascunho.imagem && (await this.transparente(rascunho.imagem))
    const pronta = modeloSchema.parse({
      ...rascunho,
      id: antes?.id ?? gerarCodigo(12),
      nome: rascunho.nome.trim() || 'Criatura',
      criatura: { ...rascunho.criatura, modelo: undefined },
      ...(rascunho.formatoEscolhido ? {} : { formato: livre ? 'livre' : 'circulo' }),
    })
    await this.trocarModelos([...this.modelos.filter((m) => m.id !== pronta.id), pronta])
    guarda.pedirPersistencia()
    if (noMapa && this.doModelo(pronta.id).length)
      this.alterar((c) => {
        for (const t of c.tokens) if (t.criatura?.modelo === pronta.id) atualizarToken(t, antes, pronta)
      })
    return pronta
  }

  async apagarModelo(id: string) {
    await this.trocarModelos(this.modelos.filter((t) => t.id !== id))
  }

  async usarModelo({ pasta: _, ...modelo }: Modelo, x: number, y: number, { oculto = modelo.oculto, naOrdem = false } = {}) {
    if (modelo.imagem) await this.carregarImagens([modelo.imagem])
    const [t] = this.copias([modelo])
    const criatura = modelo.criatura ? { criatura: { ...structuredClone(modelo.criatura), modelo: modelo.id } } : {}
    this.alterar((c) => c.tokens.push({ ...this.semFiguraApagada(t), ...criatura, acoes: structuredClone(t.acoes), oculto, nome: nomeNumerado(c, t.nome), ...lugarLivre(c, t, x, y) }))
    if (!naOrdem) return
    this.porNaOrdem([t.id])
    this.rolarIniciativas([t.id])
  }

  /** Guarda os tokens para colar depois, nesta cena ou em outra. */
  copiarTokens(ids: string[]) {
    this.copiados = $state.snapshot(this.cena.tokens).filter((t) => ids.includes(t.id))
  }

  /** Cola em volta do ponto, com as mesmas distâncias entre eles. O de uma ficha continua dela, se ela não estiver na cena. */
  async colarTokens(x: number, y: number): Promise<string[]> {
    const originais = this.copiados
    if (!originais.length) return []
    await this.carregarImagens(originais.flatMap((t) => t.imagem ?? []))
    const copias = this.copias(originais).map((t) => this.semFiguraApagada(t))
    originais.forEach((t, i) => {
      if (t.fichaId && this.fichaDo(t) && !this.cena.tokens.some((o) => o.fichaId === t.fichaId)) copias[i].fichaId = t.fichaId
    })
    const meio = (eixo: 'x' | 'y') => (Math.min(...originais.map((t) => t[eixo])) + Math.max(...originais.map((t) => t[eixo]))) / 2
    const [dx, dy] = [x - meio('x'), y - meio('y')]
    this.alterar((c) => {
      for (const t of copias) c.tokens.push({ ...t, nome: nomeNumerado(c, t.nome), ...lugarLivre(c, t, t.x + dx, t.y + dy) })
    })
    this.atualizarFichas()
    return copias.map((t) => t.id)
  }

  /** Personagens das outras cenas em que há jogadores. */
  private grupoDeFora(): Token[] {
    const todos = this.cenasNoAr.flatMap((id) => (id === this.cenaId ? [] : this.viva(id).tokens.filter(ehPersonagem)))
    return todos.filter((t, i) => todos.findIndex((o) => o === t || mesmoPersonagem(o, t)) === i)
  }

  /** Há personagens nas cenas dos jogadores para trazer? */
  get temGrupo(): boolean {
    return this.grupoDeFora().length > 0
  }

  /**
   * Traz para a cena aberta os personagens das cenas dos jogadores, em volta do ponto. Quem já está aqui fica
   * onde está (ou vem para o ponto, com `juntar`) e recebe os PV e as condições de agora. Devolve quantos chegaram.
   */
  async trazerGrupo(x: number, y: number, juntar = false): Promise<number> {
    const grupo = $state.snapshot(this.grupoDeFora()) as Token[]
    if (!grupo.length) return 0
    const aqui = (t: Token) => this.cena.tokens.find((o) => mesmoPersonagem(t, o))
    const faltam = grupo.filter((t) => !aqui(t))
    this.alterar(() => {
      for (const t of grupo) {
        const mesmo = aqui(t)
        if (!mesmo) continue
        Object.assign(mesmo, { pv: t.pv, temporarios: t.temporarios, condicoes: t.condicoes, prazos: [] })
        if (juntar) Object.assign(mesmo, lugarLivre({ ...this.cena, tokens: this.cena.tokens.filter((o) => o !== mesmo) }, mesmo, x, y))
      }
    }, 'grupo')
    const antes = this.copiados
    this.copiados = faltam.map((t) => ({ ...t, x, y, prazos: [] }))
    try {
      return (await this.colarTokens(x, y)).length
    } finally {
      this.copiados = antes
    }
  }

  /** Há personagens na cena aberta, e os jogadores estão nela? */
  get podeLevarGrupo(): boolean {
    return !this.preparando && this.cena.tokens.some(ehPersonagem)
  }

  /**
   * Escada, porta, elevador: leva os personagens e os jogadores para outra cena, até o pino de lá que traz de
   * volta para esta (ou o meio do mapa). Com o grupo dividido, vai só quem está aqui. Devolve onde chegaram.
   */
  async levarGrupo(destino: string): Promise<{ x: number; y: number } | null> {
    if (!this.podeLevarGrupo) return null
    const origem = this.cenaId
    if (this.dividido) {
      this.levarTokens(origem, destino, () => true)
      this.tirarRepetidos(destino)
      await this.mudarQuemVe(mudarTurma(this.lugares, this.cenaNoArId, origem, destino))
      await this.trocarCena(destino)
      return this.cenaId === destino ? chegada(this.cena, origem) : null
    }
    await this.trocarCena(destino)
    if (this.cenaId !== destino) return null
    const { x, y } = chegada(this.cena, origem)
    await this.trazerGrupo(x, y, true)
    await this.mostrarAosJogadores()
    return { x, y }
  }

  removerTokens(ids: string[]) {
    this.alterar((c) => tirarTokens(c, ids))
  }

  // ---------- Fichas ----------

  fichaDo(token: Token): FichaMesa | undefined {
    return token.fichaId ? this.fichas.find((f) => f.id === token.fichaId) : undefined
  }

  /** Condições que contam agora, com a surpresa da primeira rodada. */
  condicoesDe(token: Token): string[] {
    return surpreso(this.cena.iniciativa, token.id) ? [...token.condicoes, 'surpreendido'] : token.condicoes
  }

  /** As que contam na Defesa. */
  condicoesNaDefesa = (token: Token): string[] => (this.fichaDo(token)?.alerta ? this.condicoesDe(token).filter((c) => c !== 'desprevenido' && c !== 'surpreendido') : this.condicoesDe(token))

  defesaDe(token: Token): number | null {
    return this.fichaDo(token)?.defesa ?? token.defesa
  }

  /** SAN e PE (ou PD) da ficha do token. */
  recursosDe(token: Token): RecursoEscudo[] {
    return this.fichaDo(token)?.recursos ?? []
  }

  resumoDaFicha(token: Token): string | undefined {
    return this.fichaDo(token)?.resumo
  }

  /** Nome do dono da ficha a que o token pertence. */
  donoDaFicha(token: Token): string | undefined {
    return this.fichaDo(token)?.nomeDono
  }

  /** PV e condições do token podem ser mudados pela mesa? Os de uma ficha, só se o dono deixar. */
  podeMudarFicha(token: Token): boolean {
    return !token.fichaId || !!this.fichaDo(token)?.editavel
  }

  /** Muda a ficha na conta. A mesa mostra o valor novo já; se a gravação falhar, o antigo volta e a resposta é false. */
  private async mudarFicha(ficha: FichaMesa, novo: Partial<FichaMesa>, alterar: Parameters<typeof alterarFicha>[2]): Promise<boolean> {
    const mostrar = (f: FichaMesa) => {
      this.fichas = this.fichas.map((x) => (x.id === f.id ? f : x))
      this.atualizarFichas()
    }
    mostrar({ ...ficha, ...novo })
    // Sem internet, ou com outras mudanças na fila, esta entra nela.
    const guardar = async () => {
      if (!this.pendencias.mudar(ficha.id, alterar)) return false
      this.avisarFicha(ficha.id)
      await this.lerFichas(this.pendencias.lista)
      return true
    }
    if ((internet.fora || this.pendencias.tem(ficha.id)) && (await guardar())) {
      if (!internet.fora) await this.enviarPendencias()
      return true
    }
    let desistiu = false
    try {
      await comInternet(() =>
        alterarFicha(this.db, ficha.id, (bruto) => {
          // A mudança já foi para a fila: esta tentativa, atrasada, não pode valer de novo.
          if (desistiu) throw new ErroSemInternet()
          alterar(bruto)
        }),
      )
    } catch (e) {
      desistiu = true
      if (ehFaltaDeInternet(e) && (await guardar())) return true
      // Só o que esta mudança mexeu: o resto pode ter mudado enquanto gravava.
      const agora = this.fichas.find((x) => x.id === ficha.id)
      if (agora) mostrar({ ...agora, ...Object.fromEntries(Object.keys(novo).map((k) => [k, ficha[k as keyof FichaMesa]])) })
      this.aoErro(`Não foi possível alterar ${ficha.nome}`, e)
      return false
    }
    return true
  }

  /** Muda os PV atuais: na ficha, se o token for de uma. */
  async mudarPv(id: string, atual: number) {
    const token = this.cena.tokens.find((t) => t.id === id)
    if (token) await this.gravarPv(token, atual, (mudar) => this.alterar(mudar, `pv-${id}`))
  }

  /** A vida temporária: a da ficha fica na ficha, e o token só mostra o total. */
  async mudarTemporarios(id: string, total: number) {
    const token = this.cena.tokens.find((t) => t.id === id)
    if (!token) return
    const ficha = this.fichaDo(token)
    if (!ficha) return this.alterar(() => (token.temporarios = total), 'pv-extras')
    if (token.pv && this.podeMudarFicha(token)) await this.gravarPv(token, ficha.pv.atual, () => {}, comTotal(ficha.temporaria, total))
  }

  private async gravarPv(token: Token, atual: number, noToken: (mudar: () => void) => void, temporaria?: VidaTemporaria[]) {
    if (!token.pv || !this.podeMudarFicha(token)) return
    const ficha = this.fichaDo(token)
    if (!ficha) return noToken(() => this.trocarPv(token, atual))
    await this.mudarFicha(ficha, { pv: { ...ficha.pv, atual }, ...(temporaria && { temporaria }) }, (bruto) => {
      bruto.resources ??= {}
      bruto.resources.pv ??= { current: 0, maxOverride: null }
      bruto.resources.pv.current = atual
      if (temporaria) {
        bruto.scene ??= {}
        bruto.scene.tempPv = temporaria.map((v) => ({ ...v }))
      }
    })
  }

  /** PV de um token sem ficha; o personagem que chega a 0 no combate já fica morrendo. */
  private trocarPv(t: Token, atual: number) {
    const antes = t.pv!.atual
    t.pv!.atual = atual
    // O jogador pode estar numa cena que não é a aberta aqui.
    const cena = this.cena.tokens.some((x) => x.id === t.id) ? this.cena : this.cenasNoAr.map((id) => this.viva(id)).find((c) => c.tokens.some((x) => x.id === t.id))
    if (deJogador(t) && cena?.iniciativa) t.condicoes = condicoesAoMudarPv(t.condicoes, antes, atual) ?? t.condicoes
  }

  /** Fichas que caíram agora: entre a queda e a conta confirmar a condição, uma leitura de antes ainda vem sem ela. */
  private caindo = new Set<string>()

  /** O mesmo na ficha, de onde quer que a mudança tenha vindo: da mesa, do Escudo ou do próprio jogador. */
  private async marcarCaido(id: string, antes: number) {
    const ficha = this.fichas.find((f) => f.id === id)
    const condicoes = ficha?.editavel && condicoesAoMudarPv(ficha.condicoes, antes, ficha.pv.atual, ficha.jeitos.includes('apego angustiado'))
    if (!ficha || !condicoes) return
    const mudadas = [...new Set([...ficha.condicoes, ...condicoes])].filter((c) => ficha.condicoes.includes(c) !== condicoes.includes(c))
    const gravou = await this.mudarFicha(ficha, { condicoes }, (bruto) => {
      bruto.conditions ??= {}
      for (const c of mudadas) mudarCondicaoNaFicha(bruto.conditions, c, condicoes.includes(c))
    })
    if (!gravou) this.caindo.delete(id)
  }

  private async marcarTurnosMorrendo(ficha: FichaMesa, turnos: number) {
    if (!ficha.editavel || ficha.turnosMorrendo === turnos) return
    await this.mudarFicha(ficha, { turnosMorrendo: turnos }, (bruto) => {
      bruto.conditions ??= {}
      bruto.conditions.deathMarks = [0, 1, 2].map((i) => i < turnos)
    })
  }

  /**
   * Soma aos PV de vários tokens de uma vez (negativo = dano), entre 0 e o máximo; `soma` pode mudar de um para o outro.
   * `fisico`: quanto do dano é físico, para a vida temporária que só segura esse; sem ele, tudo.
   */
  async somarPv(ids: string[], soma: number | ((t: Token) => number), fisico?: (t: Token) => number) {
    const fichas = new Set<string>()
    // Dois tokens da mesma ficha têm os mesmos PV: contam uma vez.
    const alvos = this.cena.tokens.filter((t) => ids.includes(t.id) && t.pv && this.podeMudarFicha(t) && !(t.fichaId && (fichas.has(t.fichaId) || !fichas.add(t.fichaId))))
    const quanto = new Map(alvos.map((t) => [t.id, typeof soma === 'number' ? soma : soma(t)]))
    const novos = new Map(alvos.map((t) => [t.id, somarVida(t, quanto.get(t.id)!)]))
    if (alvos.some((t) => !this.fichaDo(t)))
      this.alterar(() => {
        for (const t of alvos) {
          if (this.fichaDo(t)) continue
          const { atual, temporarios } = novos.get(t.id)!
          t.temporarios = temporarios
          this.trocarPv(t, atual)
        }
      })
    for (const t of alvos) {
      const ficha = this.fichaDo(t)
      if (!ficha) continue
      const muda = quanto.get(t.id)!
      const novo = muda < 0 ? gastarVida(ficha.temporaria, t.pv!.atual, -muda, fisico?.(t)) : { atual: novos.get(t.id)!.atual, lista: undefined, segurou: 0 }
      if (novo.atual !== t.pv!.atual || novo.segurou) await this.gravarPv(t, novo.atual, () => {}, novo.segurou ? novo.lista : undefined)
    }
    for (const t of alvos) this.conferirMassivo(t, -quanto.get(t.id)!, t.pv?.atual ?? 0)
    for (const t of alvos) await this.rituaisNoDano(t, -quanto.get(t.id)!)
  }

  /** Soma à SAN, aos PE ou aos PD das fichas destes tokens (negativo = gasto), entre 0 e o máximo. */
  async somarRecurso(ids: string[], chave: ChaveRecurso, soma: number) {
    const daMesa = this.cena.tokens.filter((t) => ids.includes(t.id)).map((t) => t.fichaId)
    // Cada ficha é um documento: gravam todas ao mesmo tempo.
    await Promise.all(
      this.fichas.filter((f) => daMesa.includes(f.id)).map((f) => this.somarNaFicha(f, chave, soma)),
    )
  }

  /** Devolve false se a ficha não pôde ser mudada. `devolvidos`: temporários que voltam a ser temporários. */
  private async somarNaFicha(ficha: FichaMesa, chave: ChaveRecurso, soma: number, devolvidos = 0): Promise<boolean> {
    const recurso = ficha.recursos.find((r) => r.chave === chave)
    if (!recurso || !ficha.editavel) return false
    // PE e PD temporários saem antes.
    const gasta = soma < 0 && chave !== 'pv' && chave !== 'san' ? -soma : 0
    const daqui = Math.min(recurso.temporarios ?? 0, gasta)
    const recursos = ficha.recursos.map((r) => (r === recurso ? { ...r, atual: ajustarAtual(r.atual, soma + daqui, r.max), temporarios: (r.temporarios ?? 0) - daqui + devolvidos || undefined } : r))
    return this.mudarFicha(ficha, { recursos }, (bruto) => {
      bruto.resources ??= {}
      bruto.resources[chave] ??= { current: 0, maxOverride: null }
      const atual = Number(bruto.resources[chave].current) || 0
      const g = gastarPontos(bruto.scene, atual, gasta)
      if (g.daCena) bruto.scene.tempPe -= g.daCena
      if (g.dosQueFicam) bruto.scene.lastingPe -= g.dosQueFicam
      if (devolvidos) (bruto.scene ??= {}).tempPe = (bruto.scene.tempPe ?? 0) + devolvidos
      bruto.resources[chave].current = ajustarAtual(atual, soma + g.temporarios, recurso.max)
    })
  }

  // ---------- Testes, investigação, contadores e quadro ----------

  readonly jogo = new JogoMestre(this)
  /** Rolagens daqui que já apareceram: o log da campanha as devolve. */
  private jaMostradas = new Set<string>()
  private gravarJogoDepois: ReturnType<typeof setTimeout> | undefined

  /** A ficha é desta pessoa: pela conta ou, sem conta, pelo token que o mestre deu a ela. */
  jogaCom(jogador: { nome: string | null; uid?: string }, id: string): boolean {
    const ficha = this.fichas.find((f) => f.id === id)
    if (!ficha || !jogador.nome) return false
    if (jogador.uid && ficha.dono === jogador.uid) return true
    return this.cenasNoAr.some((c) => this.viva(c).tokens.some((t) => t.fichaId === id && ehDono(t, { nome: jogador.nome!, uid: jogador.uid }, ficha.dono ?? undefined)))
  }

  mudou(quadro: boolean) {
    for (const j of this.jogadores.values()) if (j.nome) this.mandarJogo(j)
    if (quadro) this.repassar({ t: 'caso', caso: this.jogo.casoParaJogadores() })
    clearTimeout(this.gravarJogoDepois)
    this.gravarJogoDepois = setTimeout(() => this.gravarJogo(), 400)
  }

  private gravarJogo() {
    if (this.gravarJogoDepois === undefined) return
    clearTimeout(this.gravarJogoDepois)
    this.gravarJogoDepois = undefined
    this.salvarOpcoes().catch((e) => this.aoErro('Não foi possível guardar o jogo neste aparelho', e))
  }

  /** Tira Vida ou o que faz as vezes da Sanidade. Devolve false se a ficha não deixa o mestre mudar. */
  async perder(id: string, oque: 'pv' | 'mental' | 'pe', n: number): Promise<boolean> {
    const ficha = this.fichas.find((f) => f.id === id)
    if (!ficha?.editavel) return false
    if (oque === 'pe') return this.somarNaFicha(ficha, usaPD(ficha) ? 'pd' : 'pe', -n)
    if (oque === 'mental') return this.somarNaFicha(ficha, usaPD(ficha) ? 'pd' : 'san', -n)
    const novo = gastarVida(ficha.temporaria, ficha.pv.atual, n)
    return this.mudarFicha(ficha, { pv: { ...ficha.pv, atual: novo.atual }, temporaria: novo.lista }, (bruto) => {
      bruto.resources ??= {}
      bruto.resources.pv ??= { current: 0, maxOverride: null }
      bruto.resources.pv.current = novo.atual
      if (novo.lista) (bruto.scene ??= {}).tempPv = novo.lista.map((v) => ({ ...v }))
    })
  }

  pontos(id: string): number {
    const r = this.fichas.find((f) => f.id === id)?.recursos.find((r) => r.chave === 'pd' || r.chave === 'pe')
    return r ? r.atual + (r.temporarios ?? 0) : 0
  }

  private mandarJogo(jogador: Jogador) {
    const m = this.jogo.paraJogador(jogador)
    // O tempo que falta muda sozinho: só conta como novidade o que o mestre mexeu.
    const chave = JSON.stringify({ ...m, contadores: this.jogo.contadores })
    if (jogador.jogo === chave) return
    jogador.jogo = chave
    jogador.ligacao.enviar(m satisfies MensagemMestre)
  }

  /** Um teste pela ficha, feito aqui: aparece para todos, com os dados de quem joga, e vai para o log da campanha. */
  rolarFicha({ ficha: id, pericia, dados, bonus, rotulo, secreta }: RolagemDoJogo, junto: (total: number, natural: number) => void) {
    if (!secreta) this.ultimoTeste.set(id, pericia)
    const ficha = this.fichas.find((f) => f.id === id)!
    const r = rolarTeste(dados, bonus)
    const jogados = r.dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))
    const tokens = this.cenasNoAr.flatMap((c) => this.viva(c).tokens).filter((t) => t.fichaId === id && !t.oculto).map((t) => t.id).slice(0, 20)
    const rolagem: RolagemMesa = { nome: ficha.nome.slice(0, 200), titulo: rotulo.slice(0, 200), resultado: String(r.total), critico: r.natural === 20, tokens, dados: dadosDaMesa(jogados), pele: this.peleDe(ficha.dono ?? undefined) }
    this.mostrarRolagem({ ...rolagem, ...(secreta ? { nome: `${rolagem.nome} (só você vê)`.slice(0, 200) } : {}) }, () => junto(r.total, r.natural))
    if (!secreta) this.repassar({ t: 'rolagem', rolagem })
    const registro: Rolagem = { sheetId: id, characterName: ficha.nome, createdAt: new Date().toISOString(), kind: 'skill', label: rotulo.slice(0, 200), detail: r.detalhe, dice: jogados, modifier: bonus, total: r.total, attack: null, damage: null, critical: r.natural === 20 }
    this.registrarRolagem(registro, { uid: this.mesa.gmUid, nome: 'Mestre' }, secreta, secreta ? undefined : (codigo) => this.jaMostradas.add(codigo)).catch((e) => console.error('Falha ao registrar o teste', e))
  }

  // ---------- Ajuda entre os personagens ----------

  /** O último teste de perícia de cada ficha, para Inspirar Confiança. */
  private ultimoTeste = new Map<string, string>()
  /** Alguém ajudou um aliado; `desfazer` tira o que entrou nas fichas. */
  aoAjudar: (titulo: string, texto: string, desfazer?: () => void) => void = () => {}

  /** A habilidade de `quem` nos personagens destes tokens: soma na ficha deles, ou só avisa os donos. */
  async ajudar(quem: string, ajuda: ChaveAjuda, forca: number, tokens: string[], onde = this.cenaId, chave?: string) {
    const autor = this.fichas.find((f) => f.id === quem)
    const doRitual = ajuda === 'ritual' ? ritualDaAjuda(autor?.fortalecem ?? [], chave) : null
    if (ajuda === 'ritual' && !doRitual) return
    const { faz, nome, efeito, um, tira, umaSo, revive }: Ajuda = doRitual ? { ...AJUDAS.ritual, nome: doRitual.nome, efeito: chave } : AJUDAS[ajuda]
    const alvos = [...new Set(this.viva(onde).tokens.filter((t) => tokens.includes(t.id) && t.fichaId !== quem && !t.oculto).map((t) => t.fichaId))].flatMap((id) => this.fichas.filter((f) => f.id === id)).slice(0, um ? 1 : 20)
    if (!autor?.ajudas.includes(ajuda) || !alvos.length) return
    const titulo = `${autor.nome}: ${nome}`.slice(0, 120)
    const texto = textoDaAjuda(ajuda, forca, doRitual ? chave : undefined)
    if (faz === 'denovo') {
      const pericia = this.ultimoTeste.get(alvos[0].id)
      const p = pericia && alvos[0].pericias[pericia]
      if (!p) return this.contarAjuda(alvos, titulo, 'Role de novo o último teste e fique com o segundo resultado', `${alvos[0].nome} pode rolar o último teste de novo.`)
      this.contarAjuda(alvos, titulo, `${nomePericia(pericia)} rolada de novo: vale este resultado`, `${alvos[0].nome} rola ${nomePericia(pericia)} de novo.`)
      return this.rolarFicha({ ficha: alvos[0].id, pericia, dados: p.dados, bonus: p.bonus, rotulo: `${nomePericia(pericia)}, de novo`, secreta: false }, () => {})
    }
    if (faz === 'aviso') return this.contarAjuda(alvos, titulo, `Você ganhou ${texto}`, `${alvos.map((f) => f.nome).join(', ')}: ${texto}.`)
    if (faz === 'iniciativa') return this.orientarNaOrdem(alvos[0], autor, titulo, texto, onde)
    if (faz === 'socorro' || faz === 'calma') return this.socorrer(alvos[0], faz, titulo, texto, revive)
    if (faz === 'cura') return this.curarAliado(alvos[0], titulo, forca)
    if (faz === 'limpa') return this.limparAliado(alvos[0], titulo, umaSo ? tira!.filter((c) => c === chave) : tira!)
    if (faz === 'poder' || faz === 'empresta') return this.emprestarAoAliado(alvos[0], titulo, faz, chave ?? '')
    if (faz === 'vasos') {
      if (!chave) return this.curarAliado(alvos[0], titulo, forca)
      return chave.startsWith('vamp:') && efeitoEmprestado(chave) ? this.somarNaCena(alvos[0], titulo, chave) : undefined
    }
    if (faz === 'treino') {
      const [, pericia = '', grau = ''] = (chave ?? '').split(':')
      if (!efeitoEmprestado(chaveDoTreino(pericia, Number(grau))) || (autor.pericias[pericia]?.treino ?? 0) < Number(grau)) return
      return this.somarNaCena(alvos[0], titulo, chaveDoTreino(pericia, Number(grau)))
    }
    const mudadas: FichaMesa[] = []
    await Promise.all(alvos.map(async (f) => {
      const foi = f.editavel && (await this.mudarFicha(f, {}, (bruto) => {
        if (faz === 'dado') {
          const b = (bruto.restBonuses ??= {})
          b.tactics = (b.tactics ?? 0) + 1
          b.tacticsDie = Math.max(6, Math.min(12, forca))
          return
        }
        bruto.scene ??= {}
        bruto.scene.effects = comAjuda(bruto.scene.effects ?? [], efeito!, forca)
      }))
      if (foi) mudadas.push(f)
      this.avisarDono(f, titulo, `${texto}${foi ? '. Já está somado na ficha' : '. Some à mão: o mestre não pode editar a sua ficha'}`)
    }))
    const aMao = alvos.filter((f) => !mudadas.includes(f))
    this.aoAjudar(titulo, `${alvos.map((f) => f.nome).join(', ')}: ${texto}.${aMao.length ? ` Para somar à mão: ${aMao.map((f) => f.nome).join(', ')}.` : ''}`, mudadas.length ? () => {
      for (const { id } of mudadas) {
        const f = this.fichas.find((x) => x.id === id)
        if (!f) continue
        void this.mudarFicha(f, {}, (bruto) => {
          if (faz === 'dado') bruto.restBonuses.tactics = Math.max(0, (bruto.restBonuses?.tactics ?? 0) - 1)
          else if (bruto.scene?.effects) bruto.scene.effects = bruto.scene.effects.filter((x: string) => x !== efeito)
        })
      }
    } : undefined)
  }

  /** Muda a ficha do aliado e conta aos dois; `volta` desfaz. */
  private async mudarAliado(f: FichaMesa, titulo: string, texto: string, muda: () => Promise<boolean>, volta: (agora: FichaMesa) => unknown) {
    const foi = f.editavel && (await muda())
    this.avisarDono(f, titulo, `${texto}${foi ? '. Já está na ficha' : '. Mude na sua ficha: o mestre não pode editar'}`)
    this.aoAjudar(titulo, `${f.nome}: ${texto}.${foi ? '' : ' Para mudar à mão: a ficha não deixa o mestre editar.'}`, foi ? () => {
      const agora = this.fichas.find((x) => x.id === f.id)
      if (agora) void volta(agora)
    } : undefined)
  }

  private somarNaCena(f: FichaMesa, titulo: string, chave: string) {
    const mexer = (ficha: FichaMesa, com: boolean) => this.mudarFicha(ficha, {}, (bruto) => {
      bruto.scene ??= {}
      bruto.scene.effects = [...(bruto.scene.effects ?? []).filter((x: string) => x !== chave), ...(com ? [chave] : [])]
    })
    return this.mudarAliado(f, titulo, efeitoEmprestado(chave)!.resumo, () => mexer(f, true), (agora) => mexer(agora, false))
  }

  private curarAliado(f: FichaMesa, titulo: string, quanto: number) {
    const veio = Math.max(0, Math.min(quanto, f.pv.max - f.pv.atual))
    const gravar = (ficha: FichaMesa, atual: number) => this.mudarFicha(ficha, { pv: { ...ficha.pv, atual } }, (bruto) => {
      bruto.resources ??= {}
      bruto.resources.pv ??= { current: 0, maxOverride: null }
      bruto.resources.pv.current = atual
    })
    return this.mudarAliado(f, titulo, `recuperou ${veio} de Vida`, () => gravar(f, f.pv.atual + veio), (agora) => gravar(agora, Math.max(0, agora.pv.atual - veio)))
  }

  private limparAliado(f: FichaMesa, titulo: string, tira: string[]) {
    const saem = f.condicoes.filter((c) => tira.includes(c))
    if (!saem.length) return this.aoAjudar(titulo, `${f.nome} não tem ${tira.length === 1 ? 'essa condição' : 'condições de medo nem mentais'}: nada mudou.`)
    // A doença e o veneno saem junto, senão voltariam no próximo teste.
    const grupos = saem.flatMap((c) => (c === 'doente' ? ['doenca'] : c === 'envenenado' ? ['veneno'] : []))
    const acabam = f.perigos.filter((p) => grupos.includes(perigoDe(p.key)?.grupo ?? ''))
    const gravar = (ficha: FichaMesa, com: boolean) => {
      const perigos = [...ficha.perigos.filter((p) => !acabam.some((a) => a.key === p.key)), ...(com ? acabam : [])]
      return this.mudarFicha(ficha, { condicoes: saem.reduce((lista, c) => comCondicao(lista, c, com), ficha.condicoes), perigos }, (bruto) => {
        bruto.conditions ??= {}
        for (const c of saem) mudarCondicaoNaFicha(bruto.conditions, c, com)
        if (acabam.length) bruto.hazards = perigos
      })
    }
    return this.mudarAliado(f, titulo, `saiu de ${saem.map((c) => nomeCondicao(c).toLowerCase()).join(', ')}`, () => gravar(f, false), (agora) => gravar(agora, true))
  }

  /** Reprogramação Mental e Canalizar o Medo: só o que está no catálogo entra, por um tempo. */
  private async emprestarAoAliado(f: FichaMesa, titulo: string, faz: 'poder' | 'empresta', catalogo: string) {
    const { PODERES, RITUAIS, habilidadeDoCatalogo, ritualDoCatalogo } = await import('../catalogo')
    const poder = faz === 'poder' ? PODERES.find((p) => p.id === catalogo && serveEmprestar('ensinado', p)) : undefined
    const ritual = faz === 'empresta' ? RITUAIS.find((r) => r.id === catalogo && r.circulo <= 3) : undefined
    const id = crypto.randomUUID()
    const nome = poder?.nome ?? ritual?.nome
    if (!nome) return
    return this.mudarAliado(f, titulo, `${nome}, ${NOMES_ATE[poder ? 'rest' : 'once']}`, () => this.mudarFicha(f, {}, (bruto) => {
      if (poder) bruto.abilities = [...(bruto.abilities ?? []), { ...habilidadeDoCatalogo(poder), id, temporary: 'rest' }]
      else {
        bruto.rituals ??= {}
        bruto.rituals.list = [...(bruto.rituals.list ?? []), { ...ritualDoCatalogo(ritual!), id, temporary: 'once' }]
      }
    }), (agora) => this.mudarFicha(agora, {}, (bruto) => {
      const sem = (lista?: { id: string }[]) => (lista ?? []).filter((x) => x.id !== id)
      if (poder) bruto.abilities = sem(bruto.abilities)
      else if (bruto.rituals) bruto.rituals.list = sem(bruto.rituals.list)
    }))
  }

  private orientarNaOrdem(f: FichaMesa, autor: FichaMesa, titulo: string, texto: string, onde: string) {
    const { iniciativa, tokens } = this.viva(onde)
    const naOrdem = (id: string) => tokens.find((t) => t.fichaId === id && iniciativa?.ordem.some((o) => o.id === t.id))?.id
    const id = naOrdem(f.id)
    const antes = iniciativa?.ordem.map((o) => ({ ...o }))
    let foi = false
    if (id) this.mudarSemDesfazer(onde, () => (foi = orientar(iniciativa!, id, naOrdem(autor.id))))
    this.avisarDono(f, titulo, `${texto}${foi ? '. A ordem já mudou' : ''}`)
    this.aoAjudar(titulo, `${f.nome}: ${texto}${foi ? '.' : ', mas ainda não está na ordem com valor: some à mão.'}`, foi ? () => {
      const agora = this.viva(onde).iniciativa
      // Quem entrou depois fica; os valores e a ordem voltam.
      if (agora) this.mudarSemDesfazer(onde, () => (agora.ordem = [...antes!.filter((o) => agora.ordem.some((x) => x.id === o.id)), ...agora.ordem.filter((o) => !antes!.some((x) => x.id === o.id))]))
    } : undefined)
  }

  /** Primeiros socorros e Acalmar: sai a condição, e a Vida ou a Sanidade fica em 1. */
  private async socorrer(f: FichaMesa, faz: 'socorro' | 'calma', titulo: string, texto: string, revive = false) {
    const saem = (faz === 'socorro' ? ['morrendo', 'inconsciente'] : ['enlouquecendo']).filter((c) => f.condicoes.includes(c))
    if (!(revive && !f.pv.atual) && !saem.includes(faz === 'socorro' ? 'morrendo' : 'enlouquecendo')) return this.aoAjudar(titulo, `${f.nome} não está ${faz === 'socorro' ? 'morrendo' : 'enlouquecendo'}: nada mudou.`)
    const chave = faz === 'socorro' ? 'pv' : usaPD(f) ? 'pd' : 'san'
    const antes = chave === 'pv' ? f.pv.atual : (f.recursos.find((r) => r.chave === chave)?.atual ?? 0)
    const gravar = (ficha: FichaMesa, atual: number, com: boolean) => {
      const condicoes = saem.reduce((lista, c) => comCondicao(lista, c, com), ficha.condicoes)
      return this.mudarFicha(ficha, { condicoes, ...(chave === 'pv' ? { pv: { ...ficha.pv, atual } } : { recursos: ficha.recursos.map((r) => (r.chave === chave ? { ...r, atual } : r)) }) }, (bruto) => {
        bruto.conditions ??= {}
        for (const c of saem) mudarCondicaoNaFicha(bruto.conditions, c, com)
        // Quem voltou da morte recomeça a contar.
        if (revive) bruto.conditions.deathMarks = [0, 1, 2].map((i) => com && i < f.turnosMorrendo)
        bruto.resources ??= {}
        bruto.resources[chave] ??= { current: 0, maxOverride: null }
        bruto.resources[chave].current = atual
      })
    }
    const foi = f.editavel && (await gravar(f, Math.max(1, antes), false))
    if (foi) this.caindo.delete(f.id)
    this.avisarDono(f, titulo, `Você ${texto}${foi ? '' : '. Mude na sua ficha: o mestre não pode editar'}`)
    this.aoAjudar(titulo, `${f.nome} ${texto}.${foi ? '' : ' Para mudar à mão: a ficha não deixa o mestre editar.'}`, foi ? () => {
      const agora = this.fichas.find((x) => x.id === f.id)
      if (agora) void gravar(agora, antes, true)
    } : undefined)
  }

  private contarAjuda(alvos: FichaMesa[], titulo: string, paraEles: string, paraOMestre: string) {
    for (const f of alvos) this.avisarDono(f, titulo, paraEles)
    this.aoAjudar(titulo, paraOMestre)
  }

  private avisarDono(ficha: FichaMesa, titulo: string, texto: string) {
    for (const j of this.jogadores.values()) if (this.jogaCom(j, ficha.id)) j.ligacao.enviar({ t: 'ajuda', titulo, texto: `${texto}.`.slice(0, 200) } satisfies MensagemMestre)
  }

  // ---------- Presença Perturbadora ----------

  /** Testes pedidos, do mais antigo ao mais novo. */
  presencas = $state<PedidoPresenca[]>([])
  /** Criaturas que os jogadores acabaram de ver, à espera de o mestre decidir se pede o teste. */
  presencaAPedir = $state.raw<{ cena: string; ids: string[] } | null>(null)
  /** Cena e token das criaturas para as quais o mestre já foi avisado. */
  private presencasVistas = new Set<string>()
  private catalogo = $state.raw<AmeacaCatalogo[]>([])

  private async lerCatalogo() {
    try {
      this.catalogo = (await import('../catalogo/ameacas')).AMEACAS
      this.conferirPresencas()
    } catch (e) {
      console.error('Falha ao ler as ameaças', e)
    }
  }

  presencaDe(token: Token): Presenca | null {
    return presencaDoToken(token, this.catalogo)
  }

  /** Algum jogador vê o token? Com névoa ou visão, só conta o que já chegou a alguém. */
  private aVista(cena: string, token: Token): boolean {
    if (token.oculto) return false
    return !temNevoa(this.viva(cena)) || this.jogadoresEm(cena).some((j) => j.recebido.tokens.has(token.id))
  }

  /** Apareceu criatura com presença para os jogadores: pergunta ao mestre se quer pedir o teste. */
  private conferirPresencas() {
    if (this.pausada || this.encerrada || !this.catalogo.length) return
    for (const cena of this.cenasNoAr) {
      const novas = this.viva(cena).tokens.filter((t) => !this.presencasVistas.has(this.chaveParado(cena, t.id)) && this.presencaDe(t) && this.aVista(cena, t))
      // Sem ninguém para testar, o aviso espera os personagens chegarem.
      if (!novas.length || !this.quemTesta(cena, novas.map((t) => t.id)).some((q) => !q.imune)) continue
      for (const t of novas) this.presencasVistas.add(this.chaveParado(cena, t.id))
      this.sugerirPresenca(cena, novas.map((t) => t.id))
      this.guardarPresencas()
    }
  }

  private guardarPresencas() {
    this.salvarOpcoes().catch((e) => console.error('Falha ao guardar os testes de presença', e))
  }

  private sugerirPresenca(cena: string, ids: string[]) {
    const antes = this.presencaAPedir
    this.presencaAPedir = antes?.cena === cena ? { cena, ids: [...new Set([...antes.ids, ...ids])] } : { cena, ids }
  }

  /** O mestre quer pedir o teste destas criaturas agora. */
  prepararPresenca(ids: string[]) {
    if (!this.preparando) this.presencaAPedir = { cena: this.cenaId, ids }
  }

  /** As criaturas do pedido que ainda estão na cena, com a regra de quando há mais de uma. */
  criaturasDaPresenca({ cena, ids }: { cena: string; ids: string[] }) {
    if (cena !== this.cenaId && !this.salvas.has(cena)) return null
    const criaturas = this.viva(cena).tokens.flatMap((t) => {
      const presenca = ids.includes(t.id) ? this.presencaDe(t) : null
      return presenca ? [{ id: t.id, nome: t.nome || 'Criatura', presenca }] : []
    })
    const conta = juntarPresencas(criaturas.map((c) => c.presenca))
    // A que vale vem na frente.
    return conta && { ...conta, criaturas: [criaturas[conta.qual], ...criaturas.filter((_, i) => i !== conta.qual)].map(({ id, nome }) => ({ id, nome })) }
  }

  /** Personagens com ficha nesta cena: quem é imune pelo NEX e quem ainda não vê nenhuma das criaturas. */
  quemTesta(cena: string, ids: string[]): { token: Token; ficha: FichaMesa; imune: boolean; naoVe: boolean }[] {
    const { tokens } = this.viva(cena)
    const nexImune = this.criaturasDaPresenca({ cena, ids })?.nexImune ?? 100
    const fichas = new Set<string>()
    return tokens.flatMap((token) => {
      const ficha = this.fichaDo(token)
      if (!ficha || token.oculto || fichas.has(ficha.id)) return []
      fichas.add(ficha.id)
      const donos = temNevoa(this.viva(cena)) ? this.jogadoresEm(cena).filter((j) => this.donoDoToken(j, token)) : []
      return [{ token, ficha, imune: ficha.nex >= nexImune, naoVe: donos.length > 0 && !donos.some((j) => ids.some((id) => j.recebido.tokens.has(id))) }]
    })
  }

  private donoDoToken(jogador: Jogador, token: Token): boolean {
    return !!jogador.nome && ehDono(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined)
  }

  /** Manda o botão do teste para o dono de cada personagem. Devolve false se o dano não valer. */
  pedirPresenca({ cena, ids, dt, dano, danoPD = danoParaPD(dano), tokens }: { cena: string; ids: string[]; dt: number; dano: string; /** Para quem joga com Determinação. */ danoPD?: string; tokens: string[] }): boolean {
    const criaturas = this.criaturasDaPresenca({ cena, ids })?.criaturas
    if (!criaturas || !expressaoValida(dano) || !expressaoValida(danoPD)) return false
    const quem = this.quemTesta(cena, ids).filter((q) => tokens.includes(q.token.id))
    if (!this.abrirPedido({ cena, criaturas, dt, dano, danoPD, quem })) return false
    this.presencaAPedir = null
    return true
  }

  private abrirPedido({ cena, criaturas, visao, dt, dano, danoPD, quem }: Pick<PedidoPresenca, 'cena' | 'criaturas' | 'visao' | 'dt'> & { dano: string; danoPD: string; quem: { token: Token; ficha: FichaMesa }[] }): boolean {
    const linhas = quem.map(({ token, ficha }): LinhaPresenca => ({ token: token.id, ficha: ficha.id, nome: token.nome || ficha.nome.slice(0, 60), total: null, passou: false, perda: 0, chave: usaPD(ficha) ? 'pd' : 'san', falta: 0, tirado: 0 }))
    if (!linhas.length) return false
    const rolar = (expressao: string) => Math.max(0, Math.min(9999, rolarExpressao(expressao).total))
    const comPD = linhas.some((l) => l.chave === 'pd') ? { expressao: danoPD, dano: rolar(danoPD) } : undefined
    this.presencas = [...this.presencas, { id: gerarCodigo(12), cena, criaturas, ...(visao && { visao }), dt, expressao: dano, dano: rolar(dano), ...(comPD && { comPD }), linhas }].slice(-LIMITE_PRESENCAS)
    this.agendarEnvio(cena)
    this.guardarPresencas()
    return true
  }

  /** Medo sem criatura: o mesmo pedido, para as fichas que têm token nesta cena. */
  pedirVisao({ nome, anula, dt, dano, fichas }: { nome: string; anula: boolean; dt: number; dano: string; fichas: string[] }): boolean {
    const cena = this.cenaId
    const danoPD = danoParaPD(dano)
    if (this.preparando || !expressaoValida(dano) || !expressaoValida(danoPD)) return false
    const quem = this.quemTesta(cena, []).filter((q) => fichas.includes(q.ficha.id))
    return !!quem.length && this.abrirPedido({ cena, criaturas: [], visao: { nome, anula }, dt, dano, danoPD, quem })
  }

  /** Tira o pedido: quem ainda não rolou perde o botão. */
  encerrarPresenca(id: string) {
    const pedido = this.presencas.find((p) => p.id === id)
    if (!pedido) return
    // O que ainda esperava os dados pararem não se perde.
    for (const l of pedido.linhas) void this.descontarPresenca(l)
    this.presencas = this.presencas.filter((p) => p !== pedido)
    this.agendarEnvio(pedido.cena)
    this.guardarPresencas()
  }

  /** Os testes que faltam aos personagens dele. */
  private presencasDe(jogador: Jogador, onde: string): PresencaPedida[] {
    if (this.pausada) return []
    const { tokens } = this.viva(onde)
    return this.presencas.flatMap((p) =>
      p.cena !== onde
        ? []
        : p.linhas.flatMap((l) => {
            const token = l.total === null && tokens.find((t) => t.id === l.token)
            if (!token || token.oculto || !this.donoDoToken(jogador, token)) return []
            return [{ pedido: p.id, id: l.token, nome: l.nome, criatura: p.visao?.nome ?? p.criaturas.find((c) => jogador.recebido.tokens.has(c.id))?.nome ?? '', dt: p.dt }]
          }),
    )
  }

  /** O teste de Vontade de um personagem, pela ficha: a pedido do dono dele ou, sem `jogador`, do mestre. */
  testarPresenca(pedidoId: string, tokenId: string, jogador?: Jogador) {
    const pedido = this.presencas.find((p) => p.id === pedidoId)
    const linha = pedido?.linhas.find((l) => l.token === tokenId)
    const ficha = this.fichas.find((f) => f.id === linha?.ficha)
    if (!pedido || !linha || linha.total !== null || !ficha) return
    if (jogador && !this.presencasDe(jogador, this.cenaDe(jogador.nome)).some((p) => p.pedido === pedidoId && p.id === tokenId)) return
    const r = rolarTeste(ficha.resistencias.vontade.dados + ficha.contraMedo, ficha.resistencias.vontade.bonus + ficha.contraPresenca)
    const dados = r.dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido }))
    const passou = r.total >= pedido.dt
    const perda = perdaDoPedido(pedido, danoDaLinha(pedido, linha), passou, ficha.mental)
    const resistiu = perdaDoPedido(pedido, danoDaLinha(pedido, linha), passou) - perda
    const pd = ficha.recursos.find((x) => x.chave === linha.chave && linha.chave === 'pd')
    Object.assign(linha, { total: r.total, passou, perda, resistiu, falta: ficha.editavel ? perda : 0, ...(pd && { abalo: abaloDaPerda(pd.atual, perda, pd.max) }) })
    if (jogador) {
      const pele = jogador.pele ?? peleDoTema('sangue')
      jogador.ligacao.enviar({ t: 'presenca', pedido: pedidoId, id: tokenId, nome: linha.nome, dt: pedido.dt, total: r.total, passou, perda, resistiu, sigla: SIGLA_PERDA[linha.chave], aMao: !ficha.editavel, vida: ficha.editavel && perda > 0 && ficha.jeitos.includes('estigmado'), dados: dadosDaMesa(dados), pele } satisfies MensagemMestre)
    } else dados3d.jogar(dadosDaMesa(dados), $state.snapshot(dados3d.pele), false, () => {})
    setTimeout(() => void this.descontarPresenca(linha), ESPERA_DOS_DADOS)
    this.agendarEnvio(pedido.cena)
    this.guardarPresencas()
    const rolagem: Rolagem = { sheetId: ficha.id, characterName: ficha.nome, createdAt: new Date().toISOString(), kind: 'skill', label: rotuloDaPresenca(pedido.dt, linha, !!pedido.visao), detail: r.detalhe, dice: dados, modifier: ficha.resistencias.vontade.bonus, total: r.total, attack: null, damage: null, critical: false }
    // O registro é do mestre e secreto: é dele que o Escudo mostra o resultado.
    this.registrarRolagem(rolagem, { uid: this.mesa.gmUid, nome: jogador?.nome ?? 'Mestre' }, true).catch((e) => console.error('Falha ao registrar o teste de presença', e))
  }

  /** Tira da ficha o que o personagem perdeu, uma vez só. */
  private async descontarPresenca(linha: LinhaPresenca) {
    const ficha = this.fichas.find((f) => f.id === linha.ficha)
    if (!linha.falta || !ficha) return
    const recurso = ficha.recursos.find((r) => r.chave === linha.chave)
    const tirado = Math.min(linha.falta, Math.max(0, recurso?.atual ?? 0) + (recurso?.temporarios ?? 0))
    linha.falta = 0
    linha.tirado = tirado
    linha.temporarios = Math.min(recurso?.temporarios ?? 0, tirado)
    if (tirado && !(await this.somarNaFicha(ficha, linha.chave, -tirado))) linha.tirado = 0
    this.guardarPresencas()
  }

  /** Estigmado: a perda de Sanidade vira perda de Vida. A pedido do dono ou do mestre. */
  async trocarPorVida(pedidoId: string, tokenId: string, jogador?: Jogador) {
    const linha = this.presencas.find((p) => p.id === pedidoId)?.linhas.find((l) => l.token === tokenId)
    const ficha = this.fichas.find((f) => f.id === linha?.ficha)
    if (!linha || !ficha || !this.podeTrocarPorVida(linha) || (jogador && !this.jogaCom(jogador, ficha.id))) return
    const n = linha.perda
    linha.emVida = true
    linha.falta = 0
    // O que a mente perdeu volta antes; se ainda não saiu, não sai mais.
    await this.devolverPresenca(linha)
    await this.perder(ficha.id, 'pv', n)
    this.guardarPresencas()
  }
  podeTrocarPorVida = (l: LinhaPresenca) => l.total !== null && !!l.perda && !l.emVida && (l.falta > 0 || l.tirado > 0) && !!this.fichas.find((f) => f.id === l.ficha)?.jeitos.includes('estigmado')

  /** O mestre volta atrás: a ficha recebe de novo o que perdeu neste teste. */
  async devolverPresenca(linha: LinhaPresenca) {
    const ficha = this.fichas.find((f) => f.id === linha.ficha)
    const { tirado, temporarios = 0 } = linha
    if (!tirado || !ficha) return
    linha.tirado = 0
    if (!(await this.somarNaFicha(ficha, linha.chave, tirado - temporarios, temporarios))) linha.tirado = tirado
    this.guardarPresencas()
  }

  /** Liga ou desliga uma condição: na ficha, se o token for de uma. */
  async mudarCondicao(ids: string[], chave: string, ligar: boolean, rodadas: number | null = null) {
    const tokens = this.cena.tokens.filter((t) => ids.includes(t.id) && this.podeMudarFicha(t))
    if (!tokens.length) return
    this.alterar((c) => {
      for (const t of tokens) {
        if (!t.fichaId) t.condicoes = comCondicao(t.condicoes, chave, ligar)
        t.prazos = t.prazos.filter((p) => p.chave !== chave)
        if (ligar && rodadas) t.prazos.push({ chave, fim: fimDoPrazo(c.iniciativa, t.id, rodadas) })
      }
    })
    for (const id of new Set(tokens.map((t) => t.fichaId))) {
      const ficha = this.fichas.find((f) => f.id === id)
      if (ficha && ficha.condicoes.includes(chave) !== ligar) await this.mudarCondicaoDaFicha(ficha, chave, ligar)
    }
  }

  private async mudarCondicaoDaFicha(ficha: FichaMesa, chave: string, ligar: boolean) {
    await this.mudarFicha(ficha, { condicoes: comCondicao(ficha.condicoes, chave, ligar) }, (bruto) => {
      bruto.conditions ??= {}
      mudarCondicaoNaFicha(bruto.conditions, chave, ligar)
    })
  }

  // ---------- Iniciativa ----------

  /** Iniciativas roladas na ficha antes de o token entrar na ordem. */
  private roladasAntes = new Map<string, { total: number; quando: number }>()

  /** Como os inimigos rolam, neste aparelho. */
  inimigosRolam = $state<ModoInimigos>(MODOS_INIMIGOS.find((m) => m === localStorage.getItem(CHAVE_INIMIGOS)) ?? 'iguais')
  mudarInimigosRolam(modo: ModoInimigos) {
    this.inimigosRolam = modo
    localStorage.setItem(CHAVE_INIMIGOS, modo)
  }

  /** Cada jogador recebe um botão para rolar; os inimigos rolam sozinhos. */
  pedirIniciativa(ids: string[]) {
    this.porNaOrdem(ids, true)
    this.rolarIniciativas(this.cena.tokens.filter((t) => !deJogador(t)).map((t) => t.id))
  }

  /** Põe na ordem; quem rolou a iniciativa na ficha há pouco já entra com o valor. */
  porNaOrdem(ids: string[], pedir = false) {
    this.alterar((c) => {
      porNaIniciativa(c, ids)
      if (pedir) c.iniciativa!.pedida = true
      for (const t of c.tokens) {
        const rolada = ids.includes(t.id) && t.fichaId && this.roladasAntes.get(t.fichaId)
        if (!rolada || Date.now() - rolada.quando > VALE_INICIATIVA || c.iniciativa!.ordem.some((o) => o.id === t.id && o.valor !== null)) continue
        definirIniciativa(c.iniciativa!, t.id, rolada.total, this.desempate(t))
        this.roladasAntes.delete(t.fichaId!)
      }
    })
  }

  /** Um jogador terminou a própria vez; `acabaram`: condições que saíram com ela. */
  aoTerminarVez: (nome: string, acabaram: { nome: string; chave: string }[], espera?: ModoEspera) => void = () => {}

  /** Quem esperava resolveu agir. */
  aoAgir: (nome: string, como: ModoEspera) => void = () => {}

  /** Começou a vez de um personagem morrendo; no terceiro turno ele morre. */
  aoComecarMorrendo: (nome: string, turnos: number) => void = () => {}
  /** Apego Angustiado: acabou a rodada morrendo e acordado. */
  aoSofrerAcordado: (nome: string, sigla: string, saiu: boolean) => void = () => {}

  private async sofrerAcordados(cenaId: string, ids: string[]) {
    for (const t of this.viva(cenaId).tokens.filter((t) => ids.includes(t.id))) {
      const ficha = this.fichaDo(t)
      if (!ficha?.jeitos.includes('apego angustiado') || !ficha.condicoes.includes('morrendo') || ficha.condicoes.includes('inconsciente')) continue
      this.aoSofrerAcordado(ficha.nome, usaPD(ficha) ? 'PD' : 'Sanidade', await this.perder(ficha.id, 'mental', 2))
    }
  }

  /** Acaba o combate: quem não está mais morrendo começa o próximo sem marcas. */
  encerrarCombate() {
    const fichas = this.fichas.filter((f) => f.turnosMorrendo && !f.condicoes.includes('morrendo') && this.cena.tokens.some((t) => t.fichaId === f.id))
    this.especiaisUsados = {}
    this.alterar(encerrarIniciativa)
    for (const f of fichas) void this.marcarTurnosMorrendo(f, 0)
  }

  /** Passa a vez (`quantas`, quando os iguais agiram juntos), pula os inimigos caídos e tira as condições que acabaram. Devolve as que saíram. */
  passarVez(sentido: 1 | -1, cenaId = this.cenaId, antes?: (ini: NonNullable<Cena['iniciativa']>) => void, quantas = 1): { nome: string; chave: string }[] {
    let vencidos: { id: string; chave: string }[] = []
    let saem: { token: Token; chave: string }[] = []
    let morrendo: Token | null = null
    let comecos: Token[] = []
    const { iniciativa: antesDela } = this.viva(cenaId)
    const daVez = (id: string | null | undefined) => (!id ? [] : this.inimigosJuntos ? [id, ...grupoDaVez(this.viva(cenaId), id).map((t) => t.id)] : [id])
    const acabou = sentido === 1 ? daVez(antesDela?.vez) : []
    this.mudarEm(cenaId, (c) => {
      antes?.(c.iniciativa!)
      const caido = (id: string) => c.tokens.some((t) => t.id === id && foraDeCombate(t))
      for (let i = 0; i < quantas; i++) passarVez(c.iniciativa!, sentido, caido)
      if (sentido === 1) morrendo = contarTurnoMorrendo(c, (t) => !!t.fichaId && this.caindo.has(t.fichaId))
      const { vez } = c.iniciativa!
      if (sentido === 1 && vez) comecos = comecam(c, this.inimigosJuntos ? [vez, ...grupoDaVez(c, vez).map((t) => t.id)] : [vez], (t) => this.perigosDe(t).some(voltaNaVez) || areasQueAgem(c, 'comeco', [t.id]).length > 0)
      vencidos = prazosVencidos(c)
      saem = vencidos.flatMap(({ id, chave }) => {
        const token = c.tokens.find((t) => t.id === id)!
        return token.condicoes.includes(chave) ? [{ token, chave }] : []
      })
      for (const t of c.tokens) {
        const chaves = vencidos.filter((v) => v.id === t.id).map((v) => v.chave)
        if (!chaves.length) continue
        t.prazos = t.prazos.filter((p) => !chaves.includes(p.chave))
        if (!t.fichaId) t.condicoes = t.condicoes.filter((x) => !chaves.includes(x))
      }
    })
    // Na ficha a gravação vai pela conta, uma de cada vez.
    void (async () => {
      for (const { token, chave } of saem) {
        const ficha = this.fichaDo(token)
        if (ficha && this.podeMudarFicha(token)) await this.mudarCondicaoDaFicha(ficha, chave, false)
      }
    })()
    if (comecos.length || acabou.length) void this.rolarComecos(cenaId, comecos, sentido === 1 ? acabou : [], sentido === 1 ? daVez(this.viva(cenaId).iniciativa?.vez) : [])
    void this.sofrerAcordados(cenaId, acabou)
    const quem = morrendo as Token | null
    if (quem) {
      const ficha = this.fichaDo(quem)
      if (ficha) void this.marcarTurnosMorrendo(ficha, quem.turnosMorrendo!)
      this.aoComecarMorrendo(quem.nome || 'Token', quem.turnosMorrendo!)
    }
    return saem.map(({ token, chave }) => ({ nome: token.nome || 'Token', chave }))
  }

  /** Na vez deste token, deixa para agir depois e passa a vez. */
  esperar(id: string, como: ModoEspera, cenaId = this.cenaId) {
    return this.passarVez(1, cenaId, (ini) => esperarParaAgir(ini, id, como))
  }

  /** Quem esperava age agora. */
  agir(id: string, cenaId = this.cenaId) {
    this.mudarEm(cenaId, (c) => c.iniciativa && agirAgora(c.iniciativa, id))
  }

  private testeDeIniciativa(token: Token): TesteMesa {
    const daFicha = this.fichaDo(token)?.iniciativa
    return daFicha ? { dados: daFicha.valorAtributo, bonus: daFicha.bonus } : (token.iniciativa ?? { dados: 1, bonus: 0 })
  }

  /** Empate rola de novo: a nova rolagem já fica guardada. */
  private desempate(token: Token): number {
    const { dados, bonus } = this.testeDeIniciativa(token)
    return rolarTeste(dados, bonus).total
  }

  /** Tokens com os dados da iniciativa ainda rolando. */
  private rolandoIniciativa = new Set<string>()

  /** O jogador tocou em "Rolar iniciativa": quem rola é o mestre, pela ficha ou pelo teste do token. */
  private rolarIniciativaDe(jogador: Jogador, id: string) {
    const onde = this.cenaDe(jogador.nome)
    const token = this.viva(onde).tokens.find((t) => t.id === id)
    if (!token || this.rolandoIniciativa.has(id) || !this.faltaRolar(jogador, this.viva(onde)).includes(id)) return
    const r = rolarNaMesa({ tipo: 'teste', ...this.testeDeIniciativa(token) })!
    const rolagem: RolagemMesa = { nome: token.nome || jogador.nome!, ...r, titulo: r.titulo.replace('Teste', 'Iniciativa'), tokens: [id], pele: jogador.pele }
    const desempate = this.desempate(token)
    this.rolandoIniciativa.add(id)
    this.mostrarRolagem(rolagem, () => {
      this.rolandoIniciativa.delete(id)
      if (onde !== this.cenaId && !this.salvas.has(onde)) return
      this.mudarEm(onde, ({ iniciativa }) => {
        if (iniciativa?.ordem.some((o) => o.id === id && o.valor === null)) definirIniciativa(iniciativa, id, Number(r.resultado), desempate)
      })
    })
    this.repassar({ t: 'rolagem', rolagem }, { cena: onde })
  }

  /** Rola para quem está sem valor (ou só para estes): pela perícia da ficha, pelo teste do token ou, sem os dois, 1d20. */
  rolarIniciativas(so?: string[]) {
    const { cena, cenaId } = this
    const quem = (cena.iniciativa?.ordem ?? []).flatMap(({ id, valor }) => {
      const token = cena.tokens.find((t) => t.id === id)
      return valor !== null || !token || (so && !so.includes(id)) ? [] : { token, teste: this.testeDeIniciativa(token) }
    })
    const testes = gruposDaIniciativa(quem, this.inimigosRolam).map(({ ids, teste }) => ({ ids, desempate: rolarTeste(teste.dados, teste.bonus).total, ...rolarTeste(teste.dados, teste.bonus) }))
    if (!testes.length) return
    // Os dados só aparecem para o mestre: a ordem dos escondidos não pode vazar. Enquanto rolam, ele pode
    // ter trocado de cena, acabado a contagem ou digitado um valor.
    const dados = testes.flatMap((t) => t.dados.map((d) => ({ value: d.valor, sides: d.lados, kept: d.mantido })))
    dados3d.jogar(dados, $state.snapshot(dados3d.pele), false, () => {
      if (cenaId !== this.cenaId && !this.salvas.has(cenaId)) return
      this.mudarEm(cenaId, ({ iniciativa }) => {
        for (const { ids, total, desempate } of testes) for (const id of ids) if (iniciativa?.ordem.some((o) => o.id === id && o.valor === null)) definirIniciativa(iniciativa, id, total, desempate)
      })
    })
  }

  /** Rolagem da ficha ao lado do mapa: para o log da campanha, agora ou quando a internet voltar. */
  async registrarRolagem(r: Rolagem, quem: QuemSou, secreta: boolean, aoNumerar?: (id: string) => void) {
    const id = gerarCodigo(20)
    aoNumerar?.(id)
    try {
      await comInternet(() => registrarNoLog(this.db, this.mesa.campaignId, r, quem, secreta, id))
    } catch (e) {
      if (!ehFaltaDeInternet(e)) throw e
      this.pendencias.guardarRolagem(r, quem, secreta, id)
    }
  }

  private ouvintesDaFicha = new Map<string, Set<() => void>>()

  private avisarFicha(id: string) {
    this.ouvintesDaFicha.get(id)?.forEach((o) => o())
  }

  /** De onde a ficha ao lado do mapa lê e onde grava: a conta ou, sem internet, este aparelho. */
  armazenamentoDaFicha(nuvem: ArmazenamentoAgentes): ArmazenamentoAgentes {
    const daqui = (id: string) => internet.fora || this.pendencias.tem(id)
    /** Imagens já baixadas da ficha aberta, para ela não perder as figuras quando a internet cai. */
    let imagens = new Map<string, string>()
    const lembrar = async (a?: Agente) => {
      if (a) imagens = (await agenteParaDocumento(a)).imagens
      return a
    }
    return {
      ...nuvem,
      obter: async (id) => {
        if (!daqui(id)) {
          try {
            return await lembrar(await comInternet(() => nuvem.obter(id)))
          } catch (e) {
            if (!ehFaltaDeInternet(e)) throw e
          }
        }
        return this.pendencias.agente(id)
      },
      observar: (id, aoMudar) => {
        const parar = nuvem.observar?.(id, (a) => {
          if (daqui(id)) return
          void lembrar(a)
          aoMudar(a)
        })
        const ouvinte = async () => {
          const a = daqui(id) ? await this.pendencias.agente(id, imagens) : await lembrar(await nuvem.obter(id)).catch(() => undefined)
          if (a) aoMudar(a)
        }
        const ouvintes = this.ouvintesDaFicha.get(id) ?? new Set()
        this.ouvintesDaFicha.set(id, ouvintes.add(ouvinte))
        return () => {
          parar?.()
          ouvintes.delete(ouvinte)
        }
      },
      salvar: async (agente) => {
        // Aberta sem internet, a ficha está sem as imagens: gravada inteira, elas sumiriam da conta.
        const faltamImagens = JSON.stringify(agente).includes(`"${PREFIXO_IMAGEM}`)
        if (!daqui(agente.id) && !faltamImagens) {
          try {
            return await comInternet(() => nuvem.salvar(agente))
          } catch (e) {
            if (!ehFaltaDeInternet(e)) throw e
          }
        }
        await this.pendencias.guardar(agente)
        await this.lerFichas(this.pendencias.lista)
        if (!internet.fora) await this.enviarPendencias()
      },
    }
  }

  private fichasLidas = false
  private leituras = 0

  private async receberFichas(lista: { id: string; doc: DocumentoFicha }[]) {
    await this.lerFichas(await this.pendencias.receber(lista))
  }

  private async lerFichas(lista: { id: string; doc: DocumentoFicha }[]) {
    const vez = ++this.leituras
    const fichas: FichaMesa[] = []
    for (const { id, doc } of lista) {
      try {
        const agente = await documentoParaAgente(doc, new Map())
        const calc = calcular(agente)
        const daFicha = defesasDaFicha(agente)
        const condicoes = condicoesDaFicha(agente.conditions)
        // Os testes que o mestre rola pela ficha já saem com o que as condições tiram.
        const dadosEm = (chave: string) => calc.pericias[chave].valorAtributo + somaDosDescontos(descontosDasCondicoes(condicoes, { atributo: calc.pericias[chave].atributo, pericia: chave }))
        const resistencia = (chave: ChaveResistencia): TesteMesa => ({ dados: dadosEm(chave), bonus: calc.pericias[chave].bonus })
        fichas.push({
          id,
          nome: agente.info.name || 'Agente sem nome',
          foto: imagemDaFicha(agente.info.photoUrl),
          tema: referenciaDoTema(doc.json),
          pv: { atual: Math.max(-9999, Math.min(9999, Math.trunc(agente.resources.pv.current))), max: Math.max(1, Math.min(9999, Math.trunc(calc.pv.max))) },
          temporaria: agente.scene.tempPv.filter((v) => v.amount > 0),
          condicoes: condicoes.filter((c) => c && c.length <= 40).slice(0, 60),
          perigos: agente.hazards.filter((e) => perigoDe(e.key)),
          sustenta: sustentadosPor(agente),
          comRituais: agente.scene.effects.filter((x) => x.startsWith('ritual:')),
          afinidade: ELEMENTOS.find((e) => e.toLowerCase() === agente.affinity) ?? '',
          iniciativa: { valorAtributo: dadosEm('iniciativa'), bonus: calc.pericias.iniciativa.bonus },
          resistencias: { fortitude: resistencia('fortitude'), reflexos: resistencia('reflexos'), vontade: resistencia('vontade') },
          vigor: agente.attributes.VIG,
          atributos: { ...agente.attributes },
          alerta: vezes(agente, 'instintos sanguinarios') > 1,
          jeitos: [...JEITOS.filter((n) => achar(agente, n)), ...(vezes(agente, 'causalidade fortuita') > 1 ? [CAUSALIDADE_SEMPRE] : []), ...jeitosDosRituais(agente.scene.effects)],
          pericias: Object.fromEntries(Object.entries(calc.pericias).map(([c, p]) => [c, { dados: dadosEm(c), bonus: p.bonus, atributo: p.atributo, treinada: (agente.skills[c]?.training ?? 0) > 0, treino: agente.skills[c]?.training ?? 0 }])),
          nex: agente.nex,
          mental: Math.max(resistenciaMental(agente), calc.mental),
          contraMedo: dadosContraMedo(agente),
          contraPresenca: agente.scene.effects.includes('ajuda:confianca') ? 5 : 0,
          ajudas: ajudasDaFicha(agente),
          fortalecem: rituaisParaAliados(agente),
          defesasDano: { ...daFicha, resistencias: [...daFicha.resistencias, ...calc.resistencias] },
          turnosMorrendo: agente.conditions.deathMarks.filter(Boolean).length,
          editavel: doc.gmCanEdit,
          ...resumir(agente),
          defesa: calc.defesa,
          alcances: alcancesDaFicha(agente.attacks),
          // O selo usado some da ficha antes de a rolagem dele chegar: os de antes continuam valendo.
          rituais: new Map([...(this.fichas.find((x) => x.id === id)?.rituais ?? []), ...rituaisDaFicha(agente, calc.dtRituais)]),
          dono: doc.ownerId,
          nomeDono: doc.ownerName,
        })
      } catch (e) {
        console.error(`Ficha ${id} ilegível`, e)
      }
    }
    if (this.encerrada || vez !== this.leituras) return
    const novas = this.fichasLidas ? fichas.filter((f) => !this.fichas.some((x) => x.id === f.id)) : []
    const primeira = !this.fichasLidas
    this.fichasLidas = true
    const largaram = this.fichas.flatMap((antes) => {
      const f = fichas.find((x) => x.id === antes.id)
      const rituais = f ? antes.sustenta.filter((r) => !f.sustenta.includes(r)) : []
      return f && rituais.length ? [{ f, rituais }] : []
    })
    for (const f of fichas) if (f.pv.atual > 0 || f.condicoes.includes('morrendo')) this.caindo.delete(f.id)
    this.fichas = fichas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    this.atualizarFichas()
    for (const { f, rituais } of largaram) void this.largarSustentados(f, rituais)
    // A página fechou antes de a perda sair da ficha.
    if (primeira) for (const l of this.presencas.flatMap((p) => p.linhas)) void this.descontarPresenca(l)
    this.conferirPresencas()
    for (const j of this.jogadores.values()) if (j.nome) this.mandarJogo(j)
    // Com os donos conhecidos, muda quem pode mover cada token.
    if (primeira || novas.length) this.enviarCena()
    novas.forEach((f) => this.aoEntrarFicha(f.nome))
  }

  private atualizarFichas() {
    if (this.aplicarFichas(this.cena)) this.publicar()
    for (const id of this.cenasNoAr) if (id !== this.cenaId && this.aplicarFichas(this.viva(id))) this.mudarSemDesfazer(id, () => {})
  }

  /** Atualiza PV e condições dos tokens das fichas. Devolve se algum mudou. */
  private aplicarFichas(cena: Cena): boolean {
    let mudou = false
    for (const t of cena.tokens) {
      const ficha = this.fichaDo(t)
      if (!ficha) continue
      const { pv, condicoes, turnosMorrendo } = ficha
      const temporarios = Math.min(9999, totalTemporaria(ficha.temporaria))
      if (t.pv?.atual === pv.atual && t.pv.max === pv.max && t.temporarios === temporarios && t.condicoes.join() === condicoes.join() && (t.turnosMorrendo ?? 0) === turnosMorrendo) continue
      // Depois desta volta: a marca também muda a ficha.
      const antes = t.pv?.atual
      if (cena.iniciativa && antes !== undefined && antes > 0 !== pv.atual > 0) {
        if (ficha.editavel && pv.atual <= 0 && !condicoes.includes('morrendo')) this.caindo.add(ficha.id)
        queueMicrotask(() => void this.marcarCaido(ficha.id, antes))
      }
      Object.assign(t, { turnosMorrendo, temporarios, pv: { ...pv }, condicoes: [...condicoes], prazos: t.prazos.filter((p) => condicoes.includes(p.chave)) })
      mudou = true
    }
    return mudou
  }

  /** Rolagem de uma ficha: do log da campanha ou, `secreta` ou não, da ficha aberta nesta janela. */
  receberRolagem(r: Rolagem, secreta = false) {
    const rolagem: RolagemMesa = {
      nome: r.characterName.slice(0, 200),
      titulo: r.label.slice(0, 200),
      resultado: resultadoCurto(r).slice(0, 80),
      critico: r.critical,
      tokens: r.sheetId ? this.cenasNoAr.flatMap((id) => this.viva(id).tokens).filter((t) => t.fichaId === r.sheetId && !t.oculto).map((t) => t.id).slice(0, 20) : [],
      dados: dadosDaMesa(r.dice),
      pele: this.peleDe(r.uid),
    }
    const ficha = this.fichas.find((f) => f.id === r.sheetId)
    const daFicha = r.kind === 'ritual' || r.kind === 'free' ? ficha?.rituais.get(r.label) : undefined
    const ritual = daFicha && { ...daFicha, dt: daFicha.dt + lerDt(r.detail) }
    const chave = r.kind === 'attack' ? ficha?.alcances.get(r.label) : ritual?.alcance
    const cenas = [...new Set([...this.cenasNoAr, this.cenaId])]
    const alcance = chave ? { tokens: cenas.flatMap((id) => this.viva(id).tokens).filter((t) => t.fichaId === r.sheetId).map((t) => t.id), chave } : undefined
    const golpe = r.attack === null && (r.kind !== 'attack' || r.damage === null) ? undefined : { ataque: r.attack, partes: lerDanos(r.detail) }
    const veneno = r.kind === 'attack' ? lerVeneno(r.detail) : undefined
    const separado = r.damage !== null ? this.danoDe({ ...rolagem, alcance, golpe, ritual, veneno }, r.damage) : null
    this.mostrarRolagem({ ...rolagem, dano: r.damage ?? undefined, alcance, golpe, ritual, veneno, ...(secreta ? { nome: `${rolagem.nome} (só você vê)`.slice(0, 200) } : {}) }, () => {
      if ((ritual?.noAlvo || ritual?.area || ritual?.especial) && this.fichas.some((f) => f.id === r.sheetId)) this.lancarRitual({ ...rolagem, alcance, ritual }, r.damage ?? 0)
      else if (separado) this.danoRolado = separado
      const c = r.kind === 'skill' && confrontoDoRotulo(r.label)
      if (c) this.confronto = { chave: c.chave, nome: r.characterName, total: r.total, de: rolagem.tokens, alvos: this.alvosDe(rolagem.nome, rolagem.tokens), cena: this.cenaId }
      if (r.kind === 'skill' && r.label.startsWith(ROTULO_DISSIPAR)) this.dissipando = { id: ++this.proximoComeco, nome: r.characterName, total: r.total }
      this.jogo.receberRolagem(r)
      if (r.critical && !secreta && r.sheetId && ficha?.tema && this.musicas.temaNoCritico) void this.musicas.tocarTema(r.sheetId, true)
    })
    if (!secreta) this.repassar({ t: 'rolagem', rolagem })
    const pericia = r.kind === 'skill' && r.sheetId && PERICIAS.find((p) => r.label === p.nome)
    if (pericia) this.ultimoTeste.set(r.sheetId!, pericia.chave)
    if (r.kind === 'skill' && r.label === nomePericia('iniciativa')) this.receberIniciativa(r.sheetId, r.total)
  }

  /** Aparência dos dados de quem rolou pela ficha: a do jogador com essa conta ou, sem conta, a do mestre. */
  private peleDe(uid?: string): Pele | undefined {
    if (!uid || uid === this.mesa.gmUid) return $state.snapshot(dados3d.pele)
    return [...this.jogadores.values()].find((j) => j.uid === uid && j.pele)?.pele
  }

  /** Aparências com som ou imagem próprios que já estão inteiras aqui, para os outros pedirem os arquivos. */
  private pelesDosDados() {
    const peles = [$state.snapshot(dados3d.pele), ...[...this.jogadores.values()].map((j) => j.pele)].filter((p) => p && arquivosDaPele(p).length && arquivosDaPele(p).every(dados3d.arquivo)) as Pele[]
    return { t: 'pelesDosDados', peles: peles.slice(0, 50) } satisfies MensagemMestre
  }

  private pelesAvisadas = ''

  /** Conta aos jogadores que arquivos há, se mudaram. */
  avisarPelesDosDados() {
    const m = this.pelesDosDados()
    const ids = m.peles.flatMap(arquivosDaPele).join()
    if (this.pelesAvisadas === ids) return
    this.pelesAvisadas = ids
    this.repassar(m)
  }

  private async receberArquivoDado(jogador: Jogador, id: string, bytes: ArrayBuffer[]) {
    if (++jogador.arquivosDoDado > LIMITE_ARQUIVOS_DADO) return
    if (await dados3d.receberArquivo(id, await new Blob(bytes).arrayBuffer())) this.avisarPelesDosDados()
  }

  /** Iniciativa rolada na ficha com a contagem aberta: entra sozinha na ordem. */
  private receberIniciativa(fichaId: string | null, total: number) {
    const valor = Math.max(-9999, Math.min(9999, total))
    const daFicha = (cena: Cena) => cena.tokens.filter((t) => fichaId && t.fichaId === fichaId).map((t) => t.id)
    const contando = this.cenasNoAr.filter((id) => this.viva(id).iniciativa && daFicha(this.viva(id)).length)
    if (!contando.length && fichaId) this.roladasAntes.set(fichaId, { total: valor, quando: Date.now() })
    for (const id of contando)
      this.mudarEm(id, (c) => {
        const ids = daFicha(c)
        porNaIniciativa(c, ids)
        for (const t of c.tokens) if (ids.includes(t.id)) definirIniciativa(c.iniciativa!, t.id, valor, this.desempate(t))
      })
  }

  apontar(x: number, y: number) {
    const sinal = { x, y, nome: 'Mestre' }
    this.mostrarSinal(sinal)
    if (!this.preparando) this.repassar({ t: 'apontar', ...sinal }, { cena: this.cenaId })
  }

  protected nomeDaqui = () => 'Mestre'

  protected avisarRastro(pontos: number[]) {
    const m = { t: 'rastro', quem: 'mestre', nome: 'Mestre', pontos } satisfies MensagemMestre
    if (!pontos.length) this.repassar(m)
    else if (!this.preparando) this.repassar(m, { cena: this.cenaId })
  }

  protected avisarMedida(medida: Medida | null) {
    // O fim da régua vai para todas: a cena aberta aqui pode ter acabado de mudar.
    if (!medida) this.repassar({ t: 'regua', quem: 'mestre', nome: 'Mestre', medida })
    else if (!this.preparando) this.repassar({ t: 'regua', quem: 'mestre', nome: 'Mestre', medida }, { cena: this.cenaId })
  }

  protected avisarMovimento(token: Token) {
    if (!token.oculto && !this.preparando) this.repassar({ t: 'mover', id: token.id, x: token.x, y: token.y }, { cena: this.cenaId })
    this.conferirVistas(this.cenaId)
    if (!this.preparando && !this.arrastando.length) this.conferirPinos(this.cenaId, [token.id])
    this.agendarGravacao()
  }

  // ---------- Cópia de segurança ----------

  private copia: Pick<guarda.OpcoesMesa, 'copiaEm' | 'copiaAdiadaEm'> = {}
  /** Faz tempo que o mestre não guarda uma cópia, e não há ninguém jogando agora. */
  lembrarCopia = $state(false)

  private conferirCopia() {
    const desde = [...this.salvas.values()].map((c) => c.criadaEm).sort()[0]
    const temAlgo = this.biblioteca.length > 0 || [...this.salvas.values()].some((c) => c.cena.tokens.length)
    this.lembrarCopia = temAlgo && !this.pessoas.length && precisaDeCopia({ desde, copiaEm: this.copia.copiaEm, adiadaEm: this.copia.copiaAdiadaEm })
  }

  /** A cópia foi baixada (ou ficou para depois): o lembrete some por uns dias. */
  async anotarCopia(feita: boolean) {
    const agora = new Date().toISOString()
    this.copia = feita ? { copiaEm: agora } : { ...this.copia, copiaAdiadaEm: agora }
    this.lembrarCopia = false
    await this.salvarOpcoes()
  }

  /** Arquivo com todas as cenas desta campanha e a biblioteca inteira. */
  async copiaDeSeguranca(): Promise<Blob> {
    this.gravar()
    await this.gravacao
    const imagens: guarda.ImagemSalva[] = []
    for (const item of this.biblioteca) {
      const img = await guarda.obterImagem(item.hash)
      if (img) imagens.push(img)
    }
    return montarCopia({ diario: this.diario, notas: this.notas, pistas: this.pistas, modelos: this.modelos, casos: this.jogo.casos, tiposDeLuz: this.mudouTipos ? this.tiposDeLuz : undefined, pastas: this.pastas, listas: this.musicas.listas, musicaCombate: this.musicas.doCombate, cenas: [...this.salvas.values()].map(({ id, nome, pasta, musica, cena }) => ({ id, nome, pasta, musica, cena })), imagens })
  }

  /** Acrescenta o que está na cópia; nada do que já existe é trocado. */
  async abrirCopia(arquivo: Blob): Promise<number> {
    const { cenas, imagens, diario, notas, pistas = [], modelos = [], casos = [], tiposDeLuz, pastas, listas = [], musicaCombate } = await lerCopia(arquivo)
    for (const img of imagens) {
      if (!this.biblioteca.some((b) => b.hash === img.hash)) await guarda.salvarImagem(img)
      // A imagem já está aqui: da cópia, só a pasta e o tamanho que ainda não foram escolhidos.
      else if (img.pastas || img.lado) await guarda.mudarItens([img.hash], (b) => ({ pastas: { ...img.pastas, ...b.pastas }, lado: b.lado ?? img.lado }))
    }
    guarda.pedirPersistencia()
    const novas = cenas.map(({ id, nome, pasta, musica, cena }) => ({ antigo: id, nova: { ...this.cenaNova(nome, cena), pasta, musica } }))
    for (const { nova } of novas) {
      // Os pinos levavam às cenas pelos números antigos.
      for (const p of nova.cena.pinos) p.cena = novas.find((n) => n.antigo && n.antigo === p.cena)?.nova.id ?? null
      await guarda.salvarCena(nova)
      this.salvas.set(nova.id, nova)
    }
    // Texto que já existe aqui não se perde: o da cópia entra depois dele.
    const juntar = (meu: string, novo = '') => (!novo.trim() || meu.includes(novo) ? meu : [meu, novo].filter((t) => t.trim()).join('\n\n'))
    this.mudarDiario(juntar(this.diario, diario))
    this.mudarNotas(juntar(this.notas, notas))
    this.jogo.juntarCasos(casos)
    if (tiposDeLuz) await this.mudarTiposDeLuz(juntarTipos(this.tiposDeLuz, tiposDeLuz))
    const igual = (a: Modelo, b: Modelo) => JSON.stringify({ ...a, id: '', pasta: '' }) === JSON.stringify({ ...b, id: '', pasta: '' })
    // A criatura fica com o próprio id, se estiver livre: é por ele que os tokens das cenas a acham.
    const novos = modelos.filter((t) => !this.modelos.some((m) => igual(m, t))).map((t) => ({ ...t, id: t.criatura && !this.modelos.some((m) => m.id === t.id) ? t.id : gerarCodigo(12) }))
    const todos = [...this.modelos, ...novos]
    await this.trocarModelos([...todos.filter((m) => !m.criatura).slice(0, LIMITE_MODELOS), ...todos.filter((m) => m.criatura).slice(0, LIMITE_CRIATURAS)])
    this.biblioteca = await guarda.listarBiblioteca()
    if (listas.length) this.musicas.mudarListas(juntarListas(this.musicas.listas, listas))
    if (musicaCombate && !this.musicas.doCombate) this.musicas.escolherDoCombate(musicaCombate)
    this.completarPastas(pastas)
    await guarda.salvarPastasDaBiblioteca(this.pastas)
    await this.salvarOpcoes()
    await this.mudarPistas([...pistas.filter((h) => !this.pistas.includes(h) && this.biblioteca.some((b) => b.hash === h)), ...this.pistas])
    this.listarNomes()
    return cenas.length
  }

  // ---------- Gravação ----------

  private gravacao: Promise<void> = Promise.resolve()

  private agendarGravacao() {
    if (this.substituida) return
    clearTimeout(this.salvarDepois)
    this.salvarDepois = setTimeout(() => this.gravar(), 400)
  }

  /** Grava já o que estiver pendente (ao trocar de cena ou sair da página). */
  gravar() {
    this.gravarDiario()
    this.gravarJogo()
    this.gravarOutras()
    if (this.salvarDepois === undefined) return
    clearTimeout(this.salvarDepois)
    this.salvarDepois = undefined
    const salva = this.salvas.get(this.cenaId)
    if (!salva) return
    salva.cena = fotografar(this.cena)
    this.guardarCena(salva)
  }

  private falhouAoGravar = false

  /** Avisa da falha uma vez só, até voltar a dar certo: arrastar um token grava várias vezes. */
  private guardarCena(salva: guarda.CenaSalva) {
    this.gravacao = guarda.salvarCena(salva).then(
      () => void (this.falhouAoGravar = false),
      (e) => {
        if (!this.falhouAoGravar) this.aoErro('Não foi possível salvar a mesa neste aparelho', e)
        this.falhouAoGravar = true
      },
    )
  }

  // ---------- Jogadores ----------

  private async receberJogador(entradaId: string, oferta: string, uid?: string) {
    if (this.jogadores.size >= LIMITE_PESSOAS) return sinal.apagarEntrada(this.db, this.mesa.id, entradaId).catch(() => {})
    const jogador: Jogador = {
      id: gerarCodigo(8),
      nome: null,
      uid,
      ultimoSinal: 0,
      ultimaFigura: 0,
      arquivosDoDado: 0,
      envios: new Map(),
      ultimaRolagem: 0,
      ultimoTrecho: 0,
      recebido: new Recebido(),
      movendo: new Set(),
      medindo: null,
      ligacao: new Ligacao({
        limiteMensagem: LETRAS_DO_JOGADOR,
        aoAbrir: () => clearTimeout(desistir),
        aoFechar: () => {
          clearTimeout(desistir)
          if (!this.jogadores.delete(entradaId)) return
          clearTimeout(jogador.pararDepois)
          clearTimeout(jogador.corrigirDepois)
          this.parou(jogador, true)
          if (jogador.alvo) this.mudarAlvo(jogador, null)
          if (jogador.nome) this.vistoPor.set(`${jogador.cenaId} ${jogador.nome}`, jogador.recebido)
          this.receberMedida(jogador.id, '', null)
          this.repassar({ t: 'regua', quem: jogador.id, nome: '', medida: null })
          this.atualizarPessoas()
        },
        aoMudarSinal: () => {
          // Caiu e já tinha voltado por outra página: a ligação antiga não faz falta.
          if (jogador.ligacao.sumida && this.comMesmoNome(jogador).length) jogador.ligacao.fechar()
          else this.atualizarSinal()
        },
        aoMensagem: (dado) => this.receber(jogador, lerDoJogador(dado)),
        aoPedacoImagem: (dado) => receptor.receber(dado),
      }),
    }
    const receptor = new ReceptorImagens((c, bytes) => {
      if (c.doDado) return void this.receberArquivoDado(jogador, c.imagem, bytes)
      if (c.doQuadro) return void this.receberDocumento(jogador, c.imagem, new Blob(bytes, { type: c.tipo }))
      if (!this.jogadoresTrocamFigura || !c.tipo.startsWith('image/') || c.tamanho > LIMITE_FIGURA) return
      jogador.figura = { imagem: c.imagem, blob: new Blob(bytes, { type: c.tipo }) }
      this.receberFigura(jogador)
    }, LIMITE_DOCUMENTO)
    const desistir = setTimeout(() => jogador.ligacao.fechar(), ESPERA_CONEXAO)
    this.jogadores.set(entradaId, jogador)
    try {
      await sinal.responderEntrada(this.db, this.mesa.id, entradaId, await jogador.ligacao.responder(oferta))
    } catch (e) {
      console.error('Falha ao receber um jogador', e)
      jogador.ligacao.fechar()
    } finally {
      // Dá tempo de o jogador ler a resposta antes de apagar o pedido.
      setTimeout(() => sinal.apagarEntrada(this.db, this.mesa.id, entradaId).catch(() => {}), ESPERA_CONEXAO)
    }
  }

  private async receber(jogador: Jogador, m: MensagemJogador | null) {
    if (!m) return
    if (m.t === 'ola') {
      if ((m.janela && this.tirados.has(m.janela)) || (jogador.uid && this.tirados.has(jogador.uid))) return this.despedir(jogador)
      jogador.nome = m.nome
      jogador.janela = m.janela
      // A mesma janela voltou: a ligação antiga pode levar meio minuto para cair sozinha.
      if (m.janela) for (const j of [...this.jogadores.values()]) if (j !== jogador && j.janela === m.janela) j.ligacao.fechar()
      for (const j of this.comMesmoNome(jogador)) if (j.ligacao.sumida) j.ligacao.fechar()
      this.conhecidos.set(m.nome, jogador.uid)
      setTimeout(() => this.conferirNomeRepetido(jogador), ESPERA_NOME_REPETIDO)
      this.enviarCenaPara(jogador)
      if (this.diario) jogador.ligacao.enviar({ t: 'diario', texto: this.diario } satisfies MensagemMestre)
      if (this.pausada) jogador.ligacao.enviar({ t: 'pausa', ligada: true } satisfies MensagemMestre)
      if (this.mostrada) jogador.ligacao.enviar({ t: 'mostrar', imagem: this.mostrada, video: this.mostradaVideo } satisfies MensagemMestre)
      jogador.sons = undefined
      this.mandarSons(jogador)
      jogador.ligacao.enviar(this.pelesDosDados())
      jogador.ligacao.enviar({ t: 'pistas', pistas: this.pistas } satisfies MensagemMestre)
      jogador.ligacao.enviar({ t: 'caso', caso: this.jogo.casoParaJogadores() } satisfies MensagemMestre)
      // Página aberta desde antes dos mapas em pedaços: não sabe montar mapas com névoa.
      if (!m.janela) {
        jogador.ligacao.enviar({ t: 'rolagem', rolagem: { nome: 'Aviso', titulo: 'a mesa mudou.', resultado: 'Recarregue a página', critico: false, tokens: [] } } satisfies MensagemMestre)
        this.aoErro(`${m.nome} está com a página antiga`, new Error('Peça para recarregar a página, ou o mapa pode não aparecer.'))
      }
      this.atualizarPessoas()
    } else if (m.t === 'tchau') {
      jogador.ligacao.fechar()
    } else if (m.t === 'pedir') {
      const doDado = this.pelesDosDados().peles.some((p) => arquivosDaPele(p).includes(m.imagem)) && dados3d.arquivo(m.imagem)
      if (doDado) return jogador.ligacao.enviarImagem(m.imagem, new Blob([doDado], { type: tipoDoArquivo(doDado)! }), { doDado: true })
      const precisa = () => m.imagem === this.mostrada || this.pistas.includes(m.imagem) || this.jogo.temImagem(m.imagem) || this.efeitos.some((s) => s.hash === m.imagem) || this.musicas.usa(m.imagem) || jogador.recebido.imagens.has(m.imagem)
      if (!precisa()) return
      const animado = m.arquivo !== undefined && !!jogador.nome && mapasDa(this.viva(this.cenaDe(jogador.nome))).some((x) => x.imagem === m.imagem && vaiInteiro(x))
      if (animado) return this.mandarMapaAnimado(jogador, m, precisa)
      const tema = this.musicas.arquivoDoTema(m.imagem)
      const img = tema ? { blob: tema } : await guarda.obterImagem(m.imagem)
      // Um mapa animado leva minutos numa internet lenta: se a cena mudar no meio, o resto dele não vai.
      if (img) jogador.ligacao.enviarImagem(m.imagem, img.blob, {}, precisa)
    } else if (m.t === 'largar') {
      if (jogador.envios.has(m.imagem)) jogador.envios.set(m.imagem, jogador.envios.get(m.imagem)! + 1)
    } else if (m.t === 'rolar') {
      if (!jogador.nome || Date.now() - jogador.ultimaRolagem < INTERVALO_SINAL) return
      jogador.ultimaRolagem = Date.now()
      this.rolarPor(jogador.nome, m.pedido, false, '', [], false, undefined, undefined, jogador.pele ?? peleDoTema('sangue'))
    } else if (m.t === 'pele') {
      jogador.pele = m.pele
      this.avisarPelesDosDados()
    } else if (m.t === 'escrever') {
      if (!jogador.nome || Date.now() - jogador.ultimoTrecho < INTERVALO_SINAL) return
      jogador.ultimoTrecho = Date.now()
      this.anotar('diario', `${jogador.nome}: ${m.texto}`)
    } else if (m.t === 'bilhete') {
      if (!jogador.nome || Date.now() - jogador.ultimoTrecho < INTERVALO_SINAL) return
      jogador.ultimoTrecho = Date.now()
      this.receberBilhete(jogador.nome, m.texto)
    } else if (m.t === 'teste') {
      if (this.jogaCom(jogador, m.ficha)) this.jogo.jogarTeste(m.id, m.ficha, m.pericia)
    } else if (m.t === 'investigar') {
      const { t: _, ...acao } = m
      if (this.jogaCom(jogador, m.ficha)) this.jogo.pedirAcao(acao)
    } else if (m.t === 'correr') {
      const { t: _, ficha, ...escolha } = m
      if (this.jogaCom(jogador, ficha)) this.jogo.tensao.correr(ficha, escolha)
    } else if (m.t === 'furtivo') {
      if (this.jogaCom(jogador, m.ficha)) void this.jogo.tensao.agir(m.ficha, m.acao, m.alvo, m.poder)
    } else if (m.t === 'poder') {
      if (this.jogaCom(jogador, m.ficha)) (m.cena === 'tensao' ? this.jogo.tensao : this.jogo).usarPoder(m.ficha, m.chave)
    } else if (m.t === 'desistir') {
      if (this.jogo.investigacao?.pedidos.some((p) => p.id === m.id && this.jogaCom(jogador, p.ficha))) this.jogo.devolverAcao(m.id)
    } else if (m.t === 'quadro') {
      this.quadroDoJogador(jogador, m.caso, m.mudanca)
    } else if (this.pausada) {
      if (m.t === 'mover') jogador.movido = m.n
      // Nada do mapa anda com a mesa pausada; ao voltar, a cena vai inteira para todos.
    } else if (m.t === 'desenho' || m.t === 'apagarDesenhos') {
      const { nome } = jogador
      const onde = this.cenaDe(nome)
      if (!nome || !this.jogadoresDesenham) return
      if (m.t === 'apagarDesenhos') this.mudarEm(onde, (c) => (c.desenhos = c.desenhos.filter((d) => d.autor !== nome)))
      else if (this.viva(onde).desenhos.length < LIMITE_DESENHOS) {
        this.mudarEm(onde, (c) => c.desenhos.push({ id: gerarCodigo(12), cor: m.cor, largura: m.largura, pontos: m.pontos, autor: nome }))
      }
    } else if (m.t === 'figura') {
      if (Date.now() - jogador.ultimaFigura < INTERVALO_FIGURA) return
      jogador.ultimaFigura = Date.now()
      jogador.pedidoFigura = { id: m.id, imagem: m.imagem }
      await this.receberFigura(jogador)
    } else if (m.t === 'pv') {
      const onde = this.cenaDe(jogador.nome)
      const token = this.viva(onde).tokens.find((t) => t.id === m.id)
      if (token && this.pvDoJogador(jogador, token) && this.podeMudarFicha(token)) {
        const { temporarios } = m
        const ficha = this.fichaDo(token)
        const mudouTemporaria = temporarios !== undefined && temporarios !== token.temporarios
        if (mudouTemporaria && !ficha) this.mudarEm(onde, () => (token.temporarios = temporarios))
        const temporaria = mudouTemporaria && ficha ? comTotal(ficha.temporaria, temporarios) : undefined
        if (token.pv!.atual !== m.atual || temporaria) await this.gravarPv(token, m.atual, (mudar) => this.mudarEm(onde, mudar), temporaria)
      }
      // Recusado: a tela dele volta ao valor certo.
      else this.enviarCenaPara(jogador)
    } else if (m.t === 'iniciativa') {
      this.rolarIniciativaDe(jogador, m.id)
    } else if (m.t === 'presenca') {
      if (m.vida) void this.trocarPorVida(m.pedido, m.id, jogador)
      else this.testarPresenca(m.pedido, m.id, jogador)
    } else if (m.t === 'passar') {
      const onde = this.cenaDe(jogador.nome)
      const { iniciativa } = this.viva(onde)
      // Tocou duas vezes, ou o mestre já tinha passado: não pula o seguinte.
      if (iniciativa?.vez === m.id && this.vezDe(jogador, { iniciativa })) this.aoTerminarVez(jogador.nome!, this.passarVez(1, onde))
    } else if (m.t === 'esperar') {
      const onde = this.cenaDe(jogador.nome)
      const { iniciativa } = this.viva(onde)
      if (iniciativa?.vez === m.id && this.vezDe(jogador, { iniciativa })) this.aoTerminarVez(jogador.nome!, this.esperar(m.id, m.como, onde), m.como)
    } else if (m.t === 'ajudar') {
      if (!jogador.nome || Date.now() - jogador.ultimoSinal < INTERVALO_SINAL || !this.jogaCom(jogador, m.ficha)) return
      jogador.ultimoSinal = Date.now()
      await this.ajudar(m.ficha, m.ajuda, m.forca, m.alvos.filter((id) => jogador.recebido.tokens.has(id)), this.cenaDe(jogador.nome), m.efeito)
    } else if (m.t === 'agir' || m.t === 'defesa') {
      const onde = this.cenaDe(jogador.nome)
      const { iniciativa, tokens } = this.viva(onde)
      const token = tokens.find((t) => t.id === m.id)
      if (this.pausada || !jogador.nome || !iniciativa || !token || token.oculto || !ehDono(token, { nome: jogador.nome, uid: jogador.uid }, this.fichaDo(token)?.dono ?? undefined)) return
      if (m.t === 'defesa') this.mudarSemDesfazer(onde, () => escolherDefesa(iniciativa, m.id, m.como))
      else if (iniciativa.esperando?.some((e) => e.id === m.id)) {
        this.aoAgir(token.nome || jogador.nome, iniciativa.esperando.find((e) => e.id === m.id)!.como)
        this.agir(m.id, onde)
      }
    } else if (m.t === 'alvo') {
      if (jogador.nome) this.mudarAlvo(jogador, m.id)
    } else if (m.t === 'apontar') {
      if (!jogador.nome || Date.now() - jogador.ultimoSinal < INTERVALO_SINAL) return
      jogador.ultimoSinal = Date.now()
      const sinal = { x: m.x, y: m.y, nome: jogador.nome }
      const cena = this.cenaDe(jogador.nome)
      if (cena === this.cenaId) this.mostrarSinal(sinal)
      this.repassar({ t: 'apontar', ...sinal }, { menos: jogador, cena })
    } else if (m.t === 'rastro') {
      if (!jogador.nome) return
      const cena = this.cenaDe(jogador.nome)
      if (cena === this.cenaId || !m.pontos.length) this.receberRastro(jogador.id, jogador.nome, m.pontos)
      this.repassar({ t: 'rastro', quem: jogador.id, nome: jogador.nome, pontos: m.pontos }, { menos: jogador, cena })
    } else if (m.t === 'virar') {
      const onde = this.cenaDe(jogador.nome)
      const token = this.viva(onde).tokens.find((t) => t.id === m.id)
      if (token && !token.oculto && this.jogadorMove(jogador, token)) this.mudarEm(onde, () => virarImagem(token, m.eixo))
      // Recusado: a tela dele volta ao que era.
      else this.enviarCenaPara(jogador)
    } else if (m.t === 'luz') {
      const onde = this.cenaDe(jogador.nome)
      const token = this.viva(onde).tokens.find((t) => t.id === m.id)
      if (!token || token.oculto || !token.fonte || !this.luzDoJogador(jogador, token)) return this.enviarCenaPara(jogador)
      this.mudarSemDesfazer(onde, () => {
        if (m.acesa !== undefined) acender(token, m.acesa)
        if (m.rumo !== undefined) token.fonte!.rumo = m.rumo
      })
    } else if (m.t === 'regua') {
      if (!jogador.nome) return
      jogador.medindo = m.medida?.de ?? null
      if (!m.medida) this.parou(jogador)
      const cena = this.cenaDe(jogador.nome)
      if (cena === this.cenaId || !m.medida) this.receberMedida(jogador.id, jogador.nome, m.medida)
      this.repassar({ t: 'regua', quem: jogador.id, nome: jogador.nome, medida: m.medida }, { menos: jogador, cena })
    } else {
      const onde = this.cenaDe(jogador.nome)
      const cena = this.viva(onde)
      const aberta = onde === this.cenaId
      // Uma cópia da cena tem os mesmos números de token: o que o mestre arrasta nela não conta aqui.
      const naMao = (id: string) => aberta && this.arrastando.includes(id)
      jogador.movido = m.n
      const token = cena.tokens.find((t) => t.id === m.id)
      if (!token || token.oculto) return
      if (!this.jogadorMove(jogador, token) || naMao(token.id) || this.saindo.has(`${onde} ${token.id}`)) {
        jogador.ligacao.enviar({ t: 'mover', id: token.id, x: token.x, y: token.y } satisfies MensagemMestre)
        return
      }
      const p = dentroDoMapa(cena, m.x, m.y)
      if (cena.paredesSeguram && atravessa(bloqueios(cena), token, p)) {
        // Parede que o jogador ainda não viu: quando ele parar, o token volta para onde estava.
        clearTimeout(jogador.corrigirDepois)
        jogador.corrigirDepois = setTimeout(() => {
          const agora = this.viva(onde)
          const parado = agora.tokens.find((t) => t.id === token.id)
          if (!parado || !jogador.nome) return
          const final = posicaoFinal(agora, parado, parado.x, parado.y)
          if (!atravessa(bloqueios(agora), parado, final)) this.mudarEm(onde, () => Object.assign(parado, final), `jogador-${parado.id}`)
          this.enviarCenaPara(jogador)
        }, 250)
        return
      }
      if (aberta) this.registrar(`jogador-${token.id}`)
      const [dx, dy] = [p.x - token.x, p.y - token.y]
      this.moveu(jogador, token)
      Object.assign(token, p)
      // Quem ele também está arrastando manda a própria posição.
      const juntos = (m.junto ?? []).filter((id) => cena.tokens.some((t) => t.id === id && this.jogadorMove(jogador, t)))
      const levados = acompanhantes(cena, [token.id]).filter((id) => !juntos.includes(id))
      for (const t of cena.tokens) {
        if (!levados.includes(t.id) || naMao(t.id)) continue
        this.moveu(jogador, t)
        Object.assign(t, dentroDoMapa(cena, t.x + dx, t.y + dy))
        if (!t.oculto) this.repassar({ t: 'mover', id: t.id, x: t.x, y: t.y }, { cena: onde })
      }
      this.conferirPinos(onde, [token.id, ...levados])
      this.repassar({ t: 'mover', id: token.id, x: token.x, y: token.y }, { menos: jogador, cena: onde })
      // A área que anda com quem conjurou vai junto.
      if (levarAreas(cena)) for (const j of this.jogadores.values()) if (this.cenaDe(j.nome) === onde) this.enviarCenaPara(j)
      if (aberta) this.agendarGravacao()
      else this.gravarOutraDepois(onde)
    }
  }

  /** Com `cena`, só para quem está nela: o que é do mapa não sai para as outras. */
  private repassar(m: MensagemMestre, { menos, cena }: { menos?: Jogador; cena?: string } = {}) {
    if (this.pausada && (m.t === 'mover' || m.t === 'apontar' || m.t === 'camera' || (m.t === 'regua' && m.medida) || (m.t === 'rastro' && m.pontos.length))) return
    for (const j of this.jogadores.values()) {
      const dele = j !== menos && j.nome && (!cena || this.cenaDe(j.nome) === cena) && this.paraJogador(j, m)
      if (dele) j.ligacao.enviar(dele)
    }
  }

  /** Outras ligações de quem usa o mesmo nome. */
  private comMesmoNome(jogador: Jogador) {
    return [...this.jogadores.values()].filter((j) => j !== jogador && j.nome && j.nome === jogador.nome)
  }

  /** Dois com o mesmo nome dividem os tokens e os bilhetes: o mestre precisa saber. */
  private conferirNomeRepetido(jogador: Jogador) {
    const ligado = (j: Jogador) => [...this.jogadores.values()].includes(j) && !j.ligacao.sumida
    // A mesma conta em dois aparelhos é a mesma pessoa.
    if (!ligado(jogador) || !this.comMesmoNome(jogador).some((j) => ligado(j) && (!j.uid || j.uid !== jogador.uid))) return
    this.aoErro(`Há duas pessoas com o nome ${jogador.nome}`, new Error('As duas controlam os mesmos tokens. Se não for a mesma pessoa em dois aparelhos, tire quem não devia estar em "Quem está na mesa".'))
  }

  /** Janelas e contas que o mestre tirou nesta sessão: não voltam sozinhas. */
  private tirados = new Set<string>()

  /** Tira da mesa todos com este nome. Quem ainda tem o link pode abrir a página de novo: só um link novo impede. */
  tirarDaMesa(nome: string) {
    for (const j of [...this.jogadores.values()]) {
      if (j.nome !== nome) continue
      if (j.janela) this.tirados.add(j.janela)
      if (j.uid) this.tirados.add(j.uid)
      this.despedir(j)
    }
  }

  private despedir(jogador: Jogador) {
    jogador.ligacao.enviar({ t: 'tchau', tirado: true } satisfies MensagemMestre)
    // Sem nome, nada mais do que ele mandar vale; o recado ainda precisa de um instante para chegar.
    jogador.nome = null
    this.atualizarPessoas()
    setTimeout(() => jogador.ligacao.fechar(), 500)
  }

  private atualizarSinal() {
    this.semSinal = [...this.jogadores.values()].flatMap((j) => (j.nome && j.ligacao.sumida ? [j.nome] : []))
  }

  private atualizarPessoas() {
    this.atualizarSinal()
    this.pessoas = [...this.jogadores.values()].flatMap((j) => (j.nome ? [j.nome] : []))
    this.repassar({ t: 'pessoas', nomes: $state.snapshot(this.pessoas) })
    this.conferirCopia()
  }

  private desligar() {
    this.paradas.forEach((p) => p())
    this.paradas = []
    clearTimeout(this.tentarAbrir)
    clearTimeout(this.enviarDeNovo)
    clearTimeout(this.enviarDepois)
    for (const id of [...this.vistas.keys()]) this.soltarVistas(id)
    for (const j of [...this.jogadores.values()]) j.ligacao.fechar()
  }

  /** A página está fechando: grava e avisa os jogadores na hora. */
  sair() {
    this.gravar()
    for (const j of this.jogadores.values()) j.ligacao.enviar({ t: 'tchau' } satisfies MensagemMestre)
    this.desligar()
  }

  /** A promessa termina quando a cena está gravada e a mesa, marcada como fechada. */
  async encerrar() {
    if (this.encerrada) return
    this.encerrada = true
    this.musicas.fechar()
    this.gravar()
    this.desligar()
    this.soltarImagens()
    for (const url of Object.values(this.miniaturas)) URL.revokeObjectURL(url)
    const fechada = this.substituida ? undefined : sinal.marcarAberta(this.db, this.mesa.id, null).catch(() => {})
    await Promise.all([this.gravacao, fechada])
  }
}

// ---------- Jogador ----------

export type SituacaoJogador = 'tirado' | 'conectando' | 'aguardando' | 'conectado' | 'falhou' | 'inexistente'

export class SalaJogador extends Sala {
  readonly mestre = false
  pedacos = new MapaEmPedacos()
  situacao = $state<SituacaoJogador>('conectando')
  /** Já viu o mapa nesta sessão: se a conexão cai, ele continua na tela enquanto ela não volta. */
  private jaViu = $state(false)
  readonly reconectando = $derived(this.jaViu && (this.situacao === 'conectando' || this.situacao === 'falhou'))
  /** O sinal do mestre sumiu, mas a ligação ainda pode voltar sozinha. */
  semSinal = $state(false)
  /** O mestre fechou ou recarregou a página: a volta vem com a próxima sessão dele. */
  mestreSaiu = $state(false)
  /** Arquivo que está chegando e quanto dele já veio, de 0 a 1. */
  recebendo = $state<Record<string, number>>({})
  /** O jogador ainda não fechou a imagem mostrada pelo mestre. */
  vendoImagem = $state(false)
  private viuPistas = false
  /** Última parte do mapa para onde o mestre levou todos. */
  camera = $state.raw<Camera | null>(null)
  private meus = $state.raw<string[]>([])
  olhos = $state.raw<string[]>([])
  private seus = $state.raw<string[]>([])
  readonly personagens = $derived(this.cena.tokens.filter((t) => this.seus.includes(t.id)))
  /** Tokens cuja figura este jogador pode trocar. */
  figuras = $state.raw<string[]>([])
  /** Tokens cujos PV este jogador pode mudar. */
  pvs = $state.raw<string[]>([])
  /** Na iniciativa, é a vez de um token deste jogador. */
  suaVez = $state(false)
  proximo = $state(false)
  ajustes = $state.raw<{ perto: Ajuste[]; longe: Ajuste[] }>({ perto: [], longe: [] })
  /** Tokens deste jogador à espera da iniciativa. */
  rolarIniciativa = $state.raw<string[]>([])
  /** Bloqueio e esquiva dos personagens deste jogador, no combate. */
  defesas = $state.raw<Extract<MensagemMestre, { t: 'cena' }>['defesas']>([])
  /** O mestre segurou os tokens de todos os jogadores. */
  parados = $state(false)
  /** Testes de Presença Perturbadora que o mestre pediu e os que já saíram, até a pessoa fechar. */
  presencas = $state.raw<PresencaPedida[]>([])
  resultadosPresenca = $state.raw<ResultadoPresenca[]>([])
  /** Resultado que já chegou, com os dados ainda rolando. */
  presencaRolando = $state.raw<string[]>([])
  /** Muda a cada falha: mostra a animação. */
  falhaPresenca = $state.raw<(ResultadoPresenca & { vez: number }) | null>(null)
  /** Testes pedidos, investigação e contadores, na parte deste jogador. */
  jogo = $state.raw<JogoDoJogador>({ testes: [], investigacao: null, tensao: null, fichas: [], poderes: [], contadores: [], quadroLivre: false })
  /** O quadro do caso. */
  caso = $state.raw<Caso | null>(null)
  private viuQuadro = false

  private ligacao: Ligacao | null = null
  private sessao: string | null = null
  private pedidas = new Set<string>()
  private parar: Unsubscribe | undefined
  private pararResposta: (() => void) | undefined
  private prazo: ReturnType<typeof setTimeout> | undefined
  /** Cada tentativa tem um número; o que chega de uma tentativa antiga é ignorado. */
  private tentativa = 0
  private falhas = 0
  private encerrada = false
  private janela = gerarCodigo(16)
  private movimentos = 0
  /** Último movimento daqui para cada token, até o mestre mandar uma cena que já conte com ele. */
  private movidos = new Map<string, number>()

  constructor(
    private db: Firestore,
    private mesaId: string,
    readonly nome: string,
    /** Conta aberta agora neste navegador, para o banco conferir. */
    private uid: () => string | undefined = () => undefined,
  ) {
    super()
  }

  podeMover(token: Token): boolean {
    return this.situacao === 'conectado' && !this.semSinal && this.meus.includes(token.id)
  }

  /** Onde o mestre sabe que cada token está, durante o arrasto. */
  private enviados = new Map<string, { x: number; y: number }>()

  protected barrado(tokens: Token[], dx: number, dy: number): boolean {
    if (!this.cena.paredesSeguram) return false
    const paredes = bloqueios(this.cena)
    const ate = (t: Token) => ({ x: t.x + dx, y: t.y + dy })
    for (const t of tokens) if (!this.enviados.has(t.id)) this.enviados.set(t.id, { x: t.x, y: t.y })
    if (tokens.some((t) => atravessa(paredes, t, ate(t)))) return true
    // O mestre só recebe algumas posições: numa esquina, precisa saber por onde o token passou.
    if (tokens.some((t) => atravessa(paredes, this.enviados.get(t.id)!, ate(t)))) tokens.forEach((t) => this.avisarMovimento(t, tokens))
    return false
  }

  protected antesDeMover() {
    this.enviados.clear()
  }

  /** A internet voltou ou a página voltou à frente: não espera a próxima tentativa. */
  private readonly voltou = () => {
    if (document.visibilityState === 'hidden' || this.mestreSaiu) return
    if (this.situacao === 'falhou' || (this.situacao === 'conectando' && !this.ligacao)) this.tentarDeNovo()
  }

  /** A página está fechando: o mestre fica sabendo na hora. */
  sair() {
    this.ligacao?.enviar({ t: 'tchau' } satisfies MensagemJogador)
    this.cancelar()
    if (this.sessao) this.situacao = 'conectando'
  }

  private pararInternet: (() => void) | undefined

  iniciar() {
    // `online` é só a rede do aparelho; este outro sabe que a internet responde.
    this.pararInternet = aoMudarInternet((fora) => {
      if (fora) return
      sinal.religar(this.db).catch((e) => console.error('Falha ao religar a conta', e))
      if (this.situacao !== 'conectado' && !this.mestreSaiu) this.tentarDeNovo()
    })
    addEventListener('online', this.voltou)
    document.addEventListener('visibilitychange', this.voltou)
    this.observar()
  }

  private observar() {
    this.parar = sinal.observarMesa(
      this.db,
      this.mesaId,
      (m) => {
        const nova = m?.aberta ?? null
        const mudou = nova !== this.sessao
        // A internet do mestre voltou, mas a ligação direta com ele nunca caiu.
        const continua = sinal.mesmaSessao(nova, this.sessao) && this.situacao === 'conectado' && !this.semSinal
        this.sessao = nova
        if (!m || !nova) {
          this.cancelar()
          this.jaViu = false
          this.sons = []
          this.situacao = m ? 'aguardando' : 'inexistente'
        } else if (mudou && !continua) {
          this.falhas = 0
          this.conectar()
        }
      },
      (e) => {
        console.error('Falha ao abrir a mesa', e)
        if (this.situacao !== 'conectado') this.situacao = 'falhou'
      },
    )
  }

  tentarDeNovo() {
    this.falhas = 0
    if (!this.sessao) {
      this.parar?.()
      this.situacao = 'conectando'
      this.observar()
    } else this.conectar()
  }

  private cancelar() {
    this.tentativa++
    clearTimeout(this.prazo)
    this.pararResposta?.()
    this.pararResposta = undefined
    const antiga = this.ligacao
    this.ligacao = null
    antiga?.fechar()
    this.semSinal = false
    this.mestreSaiu = false
    this.recebendo = {}
    this.pedidas.clear()
    this.previasPedidas.clear()
    this.pessoas = []
    this.reguas = []
    this.rastros = []
    this.mostrada = null
    this.camera = null
    this.movidos.clear()
    this.arrastando = []
    this.arrasto = null
  }

  private async conectar() {
    this.cancelar()
    const minha = this.tentativa
    const vale = () => minha === this.tentativa && !this.encerrada
    this.situacao = 'conectando'
    const caiu = () => {
      if (!vale()) return
      this.cancelar()
      if (++this.falhas >= TENTATIVAS) {
        this.situacao = 'falhou'
        this.prazo = setTimeout(() => {
          // Página escondida não gasta tentativa: ao voltar à frente, tenta na hora.
          if (document.visibilityState === 'visible') this.conectar()
        }, ESPERA_LONGA[Math.min(this.falhas - TENTATIVAS, ESPERA_LONGA.length - 1)])
        return
      }
      this.situacao = 'conectando'
      this.prazo = setTimeout(() => this.conectar(), 1500 * this.falhas)
    }
    const receber = () => new ReceptorImagens((c, bytes) => {
      if (!vale()) return
      if (c.versao) return this.completar(c.imagem)
      const blob = new Blob(bytes, { type: c.tipo })
      if (c.previa) this.mostrarPrevia(c.imagem, blob)
      else if (c.doDado) blob.arrayBuffer().then((b) => dados3d.receberArquivo(c.imagem, b)).catch((e) => console.warn('Arquivo dos dados recusado', e))
      else {
        this.mostrarImagem(c.imagem, blob)
        void guardarRecebido(this.chaveDe(c.imagem), blob)
      }
    }, LIMITE_VIDEO, (c, parte) => {
      if (vale() && !c.doDado && !c.previa) {
        if (parte < 1) this.recebendo[c.imagem] = parte
        else delete this.recebendo[c.imagem]
      }
    }, (c, bytes, inicio) => vale() && this.receberParte(c, bytes, inicio))
    const comPedacos = new ReceptorPedacos((c, blob) => vale() && this.pedacos.receber(c, blob), receber())
    const mapas = receber()
    const ligacao = new Ligacao({
      limiteMensagem: 8_000_000,
      aoAbrir: () => {
        if (!vale()) return
        clearTimeout(this.prazo)
        this.pararResposta?.()
        this.pararResposta = undefined
        this.pedacos.limpar()
        this.arquivosPedidos.clear()
        this.noCaminho = []
        ligacao.enviar({ t: 'ola', nome: this.nome, janela: this.janela } satisfies MensagemJogador)
        this.avisarPele(ligacao)
      },
      aoFechar: caiu,
      aoMudarSinal: () => vale() && (this.semSinal = ligacao.sumida),
      aoMensagem: (dado) => vale() && this.receber(lerDoMestre(dado)),
      aoPedacoImagem: (dado) => comPedacos.receber(dado),
      aoPedacoMapa: (dado) => mapas.receber(dado),
    })
    this.ligacao = ligacao
    this.prazo = setTimeout(caiu, ESPERA_CONEXAO)
    try {
      const oferta = await ligacao.criarOferta()
      if (!vale() || !this.sessao) return
      const parar = await sinal.pedirEntrada(this.db, this.mesaId, this.sessao, oferta, this.uid(), (resposta) => {
        if (vale()) ligacao.aceitar(resposta).catch(caiu)
      })
      if (vale()) this.pararResposta = parar
      else parar()
    } catch (e) {
      console.error('Falha ao pedir entrada na mesa', e)
      caiu()
    }
  }

  private receber(m: MensagemMestre | null) {
    if (!m) return
    if (m.t === 'tchau') {
      this.cancelar()
      this.sons = []
      if (m.tirado) {
        this.parar?.()
        this.jaViu = false
        this.situacao = 'tirado'
        return
      }
      this.mestreSaiu = true
      this.situacao = 'conectando'
    } else if (m.t === 'cena') {
      for (const meu of this.cena.tokens) {
        // Esta cena saiu do mestre antes de ele receber o último movimento daqui?
        const adiantado = m.movido !== undefined && (this.movidos.get(meu.id) ?? 0) > m.movido
        if (!adiantado) this.movidos.delete(meu.id)
        const novo = (adiantado || this.arrastando.includes(meu.id)) && m.cena.tokens.find((t) => t.id === meu.id)
        if (novo) Object.assign(novo, { x: meu.x, y: meu.y })
        // Virando a lanterna agora, ou o lado novo ainda não chegou ao mestre.
        const lado = (novo || this.virando === meu.id) && m.cena.tokens.find((t) => t.id === meu.id)?.fonte
        if (lado && meu.fonte) lado.rumo = meu.fonte.rumo
      }
      // Quem reconecta com a mesa pausada recebe a pausa logo depois da cena.
      this.pausada = false
      this.jaViu = true
      this.cena = m.cena
      this.luzes = m.luzes
      this.pedacos.usar(m.cena.mapa?.recortado ?? 0)
      this.meus = m.meus
      this.olhos = m.olhos
      this.seus = m.seus
      this.suaVez = m.suaVez
      this.proximo = m.proximo
      this.ajustes = m.ajustes
      this.rolarIniciativa = m.rolar
      this.defesas = m.defesas
      this.presencas = m.presencas
      this.parados = m.parados
      this.animacoes = m.animacoes
      this.alvos = m.alvos
      this.pvs = m.pvs
      this.figuras = m.figuras
      this.jogadoresDesenham = m.desenhar
      this.situacao = 'conectado'
      this.falhas = 0
      this.buscarImagens()
    } else if (m.t === 'mostrar') {
      this.mostrada = m.imagem
      this.mostradaVideo = m.video
      this.vendoImagem = !!m.imagem
      this.buscarImagens()
    } else if (m.t === 'sons') {
      // A que saiu ainda some aos poucos: o arquivo dela fica mais um instante.
      this.sonsDeAntes = this.sons.map((s) => s.hash)
      clearTimeout(this.soltarSons)
      this.soltarSons = setTimeout(() => ((this.sonsDeAntes = []), this.buscarImagens()), (SEGUNDOS_SUAVE + 2) * 1000)
      this.sons = m.sons.map(({ imagem, ha, ...s }) => ({ ...s, hash: imagem, comecou: Date.now() - ha }))
      this.proximaMusica = m.proxima ?? null
      if (m.video) {
        const { ha, ...video } = m.video
        this.video = { ...video, comecou: Date.now() - ha }
      } else this.video = null
      this.buscarImagens()
    } else if (m.t === 'presenca') {
      this.receberPresenca(m)
    } else if (m.t === 'jogo') {
      const { t: _, ...jogo } = m
      this.jogo = { ...jogo, contadores: comRelogioDaqui(jogo.contadores, Date.now()) }
    } else if (m.t === 'caso') {
      const { caso } = m
      this.noCaminho = this.noCaminho.filter((x) => x.caso === caso?.id && x.imagem !== m.recusada && !caso.cartoes.some((k) => k.id === x.mudanca.id && k.imagem === x.imagem))
      // O documento que ainda está indo continua à vista de quem o adicionou.
      this.caso = caso && this.noCaminho.reduce((c, x) => mudarCaso(c, x.mudanca, this.nome) ?? c, caso)
      if (this.viuQuadro) this.buscarImagens()
    } else if (m.t === 'bilhete') {
      this.receberBilhete('Mestre', m.texto)
    } else if (m.t === 'ajuda') {
      this.aoAjuda(m.titulo, m.texto)
    } else if (m.t === 'pistas') {
      this.pistas = m.pistas
      this.buscarImagens()
    } else if (m.t === 'camera') {
      this.camera = m
    } else if (m.t === 'diario') {
      this.diario = m.texto
    } else if (m.t === 'pausa') {
      this.pausada = m.ligada
    } else if (m.t === 'mover') {
      const token = this.cena.tokens.find((t) => t.id === m.id)
      if (token && !this.arrastando.includes(m.id)) Object.assign(token, { x: m.x, y: m.y })
    } else if (m.t === 'pelesDosDados') {
      m.peles.forEach((p) => this.pedirArquivos(p))
    } else if (m.t === 'rolagem') {
      if (m.rolagem.pele) this.pedirArquivos(m.rolagem.pele)
      this.mostrarRolagem(m.rolagem)
    } else if (m.t === 'apontar') {
      this.mostrarSinal(m)
    } else if (m.t === 'rastro') {
      this.receberRastro(m.quem, m.nome, m.pontos)
    } else if (m.t === 'regua') {
      this.receberMedida(m.quem, m.nome, m.medida)
    } else {
      this.pessoas = m.nomes
    }
  }

  /** As pistas só vêm quando o jogador abre a lista; depois ficam até ele sair. */
  abrirPistas() {
    if (this.viuPistas) return
    this.viuPistas = true
    this.buscarImagens()
  }

  /** As fotos do quadro, como as pistas, só vêm quando ele é aberto. */
  abrirQuadro() {
    if (this.viuQuadro) return
    this.viuQuadro = true
    this.buscarImagens()
  }

  /** Mexe no quadro daqui e avisa o mestre, que pode recusar. */
  mudarQuadro(mudanca: MudancaQuadro) {
    const novo = this.caso && mudarCaso(this.caso, mudanca, this.nome)
    if (!novo) return
    if ('imagem' in mudanca && mudanca.imagem && !this.caso!.cartoes.some((k) => k.imagem === mudanca.imagem)) this.noCaminho = [...this.noCaminho, { caso: novo.id, imagem: mudanca.imagem, mudanca }]
    // O que foi apagado ou trocado antes de chegar não volta.
    else if (mudanca.como === 'apagar' || mudanca.como === 'imagem') this.noCaminho = this.noCaminho.filter((x) => x.mudanca.id !== mudanca.id)
    this.caso = novo
    this.ligacao?.enviar({ t: 'quadro', caso: novo.id, mudanca } satisfies MensagemJogador)
    if (this.viuQuadro && 'imagem' in mudanca) this.buscarImagens()
  }

  /** Mudanças com imagem que o mestre ainda não confirmou. */
  noCaminho = $state.raw<{ caso: string; imagem: string; mudanca: MudancaQuadro }[]>([])

  /** Ficam aqui mesmo antes de entrar no quadro, para não voltar pela internet. */
  private meusDocumentos = new Set<string>()

  /** Manda um documento ao mestre e devolve o nome dele, para usar num cartão. */
  async mandarDocumento(arquivo: Blob): Promise<{ hash: string; largura: number; altura: number }> {
    let { hash, blob, largura, altura } = await prepararImagem(arquivo, LADO_DOCUMENTO)
    if (blob.size > LIMITE_DOCUMENTO) ({ hash, blob, largura, altura } = await prepararImagem(arquivo, LADO_DOCUMENTO / 2))
    if (blob.size > LIMITE_DOCUMENTO) throw new Error('A imagem é grande demais. Use uma de até 6 MB.')
    if (!this.ligacao) throw new Error('A ligação com o mestre caiu. Tente de novo quando ela voltar.')
    this.meusDocumentos.add(hash)
    this.mostrarImagem(hash, blob)
    this.ligacao.enviarImagem(hash, blob, { doQuadro: true })
    return { hash, largura, altura }
  }

  rolarTeste(id: string, ficha: string, pericia: string) {
    this.ligacao?.enviar({ t: 'teste', id, ficha, pericia } satisfies MensagemJogador)
  }

  usarPoder(ficha: string, cena: 'investigacao' | 'tensao', chave: string) {
    this.ligacao?.enviar({ t: 'poder', ficha, cena, chave } satisfies MensagemJogador)
  }

  investigar(acao: { ficha: string; tipo: TipoAcao; pericia: string; como: string; alvo: string | null; poder?: boolean }) {
    this.ligacao?.enviar({ t: 'investigar', ...acao } satisfies MensagemJogador)
  }

  correr(ficha: string, escolha: EscolhaCorrida) {
    this.ligacao?.enviar({ t: 'correr', ficha, ...escolha } satisfies MensagemJogador)
  }

  agirFurtivo(ficha: string, acao: AcaoFurtiva, alvo: string | null, poder = false) {
    this.ligacao?.enviar({ t: 'furtivo', ficha, acao, alvo, poder } satisfies MensagemJogador)
  }

  desistirDaAcao(id: string) {
    this.ligacao?.enviar({ t: 'desistir', id } satisfies MensagemJogador)
  }

  private sonsDeAntes: string[] = []
  private soltarSons: ReturnType<typeof setTimeout> | undefined
  private proximaMusica: string | null = null

  /** Pede as imagens em uso que faltam e solta as que saíram de uso. */
  private buscarImagens() {
    const cena = this.cena.mapa?.recortado ? soInteiros(this.cena) : this.cena
    // Os mapas animados, por último: na frente, segurariam por minutos as figuras dos tokens.
    const animados = mapasDa(cena).filter(vaiInteiro).map((m) => m.imagem)
    const daCena = imagensDaCena(cena)
    const usadas = [...daCena.filter((h) => !animados.includes(h)), ...(this.mostrada ? [this.mostrada] : []), ...this.sons.map((s) => s.hash), ...this.sonsDeAntes.filter((h) => this.imagens[h]), ...(this.proximaMusica ? [this.proximaMusica] : []), ...(this.viuQuadro ? (this.caso?.cartoes.flatMap((k) => k.imagem ?? []) ?? []) : []), ...(this.viuPistas ? [...this.pistas].reverse() : []), ...daCena.filter((h) => animados.includes(h))]
    this.soltarImagens([...usadas, ...this.meusDocumentos])
    this.soltarPrevias(animados)
    // Com as animações desligadas, o mapa animado que ainda não chegou não vem: basta a imagem parada.
    const vem = usadas.filter((h) => !this.semAnimacoes || !animados.includes(h))
    for (const h of this.pedidas) {
      if (vem.includes(h)) continue
      this.pedidas.delete(h)
      if (!this.imagens[h]) this.ligacao?.enviar({ t: 'largar', imagem: h } satisfies MensagemJogador)
    }
    for (const h of Object.keys(this.recebendo)) if (!vem.includes(h)) delete this.recebendo[h]
    for (const imagem of vem) {
      if (this.imagens[imagem] || this.pedidas.has(imagem)) continue
      this.pedidas.add(imagem)
      void this.buscar(imagem, animados.includes(imagem))
    }
    for (const imagem of this.semAnimacoes ? animados : []) if (!this.previas[imagem]) void this.buscarPrevia(imagem)
  }

  /** Este jogador desligou as animações só no aparelho dele. */
  animacoesDaqui = $state(true)
  readonly semAnimacoes = $derived(!this.animacoes || !this.animacoesDaqui)

  mudarAnimacoesDaqui(ligadas: boolean) {
    if (this.animacoesDaqui === ligadas) return
    this.animacoesDaqui = ligadas
    this.buscarImagens()
  }

  private chaveDe = (imagem: string, previa = false) => `${this.mesaId}/${imagem}${previa ? '/previa' : ''}`

  /** Primeiro no aparelho; só o que falta passa pela internet, e de onde parou. */
  private async buscar(imagem: string, animado: boolean) {
    const { ligacao } = this
    const guardada = await lerRecebido(this.chaveDe(imagem))
    const vale = () => ligacao === this.ligacao && this.pedidas.has(imagem) && !this.imagens[imagem]
    if (!vale()) return
    if (guardada) return this.mostrarImagem(imagem, guardada)
    if (!animado) return ligacao?.enviar({ t: 'pedir', imagem } satisfies MensagemJogador)
    const previa = !this.previas[imagem] && !(await this.abrirPrevia(imagem))
    const metade = this.metades.get(imagem) ?? (await lerMetade(this.chaveDe(imagem)))
    if (!vale()) return
    if (metade) this.metades.set(imagem, { n: metade.blobs.length, ...metade })
    const semWebm = !document.createElement('video').canPlayType('video/webm; codecs="vp9"')
    ligacao?.enviar({ t: 'pedir', imagem, previa, arquivo: true, ...(metade ? { tem: { versao: metade.versao, bytes: metade.bytes } } : {}), ...(semWebm ? { semWebm } : {}) } satisfies MensagemJogador)
  }

  private previasPedidas = new Set<string>()

  /** Só a imagem parada. */
  private async buscarPrevia(imagem: string) {
    if (this.previasPedidas.has(imagem)) return
    this.previasPedidas.add(imagem)
    const { ligacao } = this
    if (!(await this.abrirPrevia(imagem)) && ligacao === this.ligacao) ligacao?.enviar({ t: 'pedir', imagem, previa: true, arquivo: false } satisfies MensagemJogador)
  }

  private async abrirPrevia(imagem: string): Promise<boolean> {
    const guardada = await lerRecebido(this.chaveDe(imagem, true))
    if (guardada) this.usarPrevia(imagem, guardada)
    return !!guardada
  }

  private usarPrevia(imagem: string, blob: Blob) {
    if (!this.previas[imagem] && !this.encerrada) this.previas[imagem] = URL.createObjectURL(blob)
  }

  private mostrarPrevia(imagem: string, blob: Blob) {
    this.usarPrevia(imagem, blob)
    void guardarRecebido(this.chaveDe(imagem, true), blob)
  }

  private soltarPrevias(manter: string[] = []) {
    for (const [h, url] of Object.entries(this.previas)) {
      if (manter.includes(h)) continue
      URL.revokeObjectURL(url)
      delete this.previas[h]
      this.previasPedidas.delete(h)
    }
  }

  /** O que já chegou de cada mapa animado: se a ligação cair, ou a página recarregar, o resto continua daí. */
  private metades = new Map<string, Metade & { n: number }>()

  private receberParte({ imagem, tipo, tamanho, versao }: Cabecalho, bytes: ArrayBuffer[], inicio: number) {
    const blob = new Blob(bytes, { type: tipo })
    let metade = inicio ? this.metades.get(imagem) : { versao: versao!, tipo, tamanho, blobs: [], bytes: 0, n: 0 }
    if (!metade || metade.bytes !== inicio || metade.versao !== versao) metade = undefined
    if (!metade) return this.metades.delete(imagem)
    metade.blobs.push(blob)
    metade.bytes += blob.size
    this.metades.set(imagem, metade)
    void guardarParte({ chave: this.chaveDe(imagem), n: metade.n++, versao: metade.versao, tipo, tamanho, blob })
  }

  private completar(imagem: string) {
    const metade = this.metades.get(imagem)
    this.metades.delete(imagem)
    if (!metade || metade.bytes !== metade.tamanho) return
    const blob = new Blob(metade.blobs, { type: metade.tipo })
    this.mostrarImagem(imagem, blob)
    void guardarRecebido(this.chaveDe(imagem), blob)
  }

  /** Sons e imagens dos dados já pedidos ao mestre nesta ligação. */
  private arquivosPedidos = new Set<string>()

  private pedirArquivos(pele: Pele) {
    for (const imagem of dados3d.faltam(pele)) {
      if (this.arquivosPedidos.has(imagem)) continue
      this.arquivosPedidos.add(imagem)
      this.ligacao?.enviar({ t: 'pedir', imagem } satisfies MensagemJogador)
    }
  }

  apontar(x: number, y: number) {
    this.mostrarSinal({ x, y, nome: this.nome })
    this.ligacao?.enviar({ t: 'apontar', x, y } satisfies MensagemJogador)
  }

  podeMudarLuz(token: Token) {
    // O nome da luz só vem para quem pode mexer nela.
    return this.situacao === 'conectado' && !this.semSinal && !!token.fonte?.nome
  }

  acenderLuz(token: Token, sim: boolean) {
    if (!this.podeMudarLuz(token)) return
    acender(token, sim)
    this.ligacao?.enviar({ t: 'luz', id: token.id, acesa: sim } satisfies MensagemJogador)
  }

  protected virarAoAndar(token: Token, rumo: number) {
    this.apontarLuz(token, rumo)
  }

  /** Token cuja luz está sendo virada agora. */
  private virando: string | null = null
  private ultimoRumo = 0

  apontarLuz(token: Token, rumo: number, parou = true) {
    if (!this.podeMudarLuz(token)) return
    token.fonte!.rumo = rumo
    this.virando = parou ? null : token.id
    if (!parou && Date.now() - this.ultimoRumo < 150) return
    this.ultimoRumo = Date.now()
    this.ligacao?.enviar({ t: 'luz', id: token.id, rumo } satisfies MensagemJogador)
  }

  virar(token: Token, eixo: Eixo) {
    if (!token.imagem || !this.podeMover(token)) return
    virarImagem(token, eixo)
    this.ligacao?.enviar({ t: 'virar', id: token.id, eixo } satisfies MensagemJogador)
  }

  /** Mira neste token, ou deixa de mirar. */
  pedirMinhaIniciativa(id: string) {
    this.ligacao?.enviar({ t: 'iniciativa', id } satisfies MensagemJogador)
  }

  testarPresenca({ pedido, id }: PresencaPedida) {
    this.ligacao?.enviar({ t: 'presenca', pedido, id } satisfies MensagemJogador)
  }

  /** Estigmado: perde Vida no lugar da Sanidade. */
  sofrerNoCorpo(r: ResultadoPresenca) {
    this.resultadosPresenca = this.resultadosPresenca.map((x) => (x.pedido === r.pedido && x.id === r.id ? { ...x, vida: false, emVida: true } : x))
    this.ligacao?.enviar({ t: 'presenca', pedido: r.pedido, id: r.id, vida: true } satisfies MensagemJogador)
  }

  /** Os dados do próprio teste, só nesta tela; o resultado aparece quando eles param. */
  private receberPresenca({ t: _, ...r }: Extract<MensagemMestre, { t: 'presenca' }>) {
    const chave = `${r.pedido} ${r.id}`
    this.presencaRolando = [...this.presencaRolando, chave]
    dados3d.jogar(r.dados, r.pele ?? peleDoTema('sangue'), false, () => {
      this.presencaRolando = this.presencaRolando.filter((c) => c !== chave)
      this.resultadosPresenca = [...this.resultadosPresenca, r].slice(-6)
      if (r.passou) return
      // Com um 1 no d20, a falha crítica dos dados 3D passa antes.
      const espera = dados3d.ligado && lanceDe(r.dados, false) === 'falha' ? DURACAO_FALHA_CRITICA : 0
      setTimeout(() => (this.falhaPresenca = { ...r, vez: Date.now() }), espera)
    })
  }

  esperar(id: string, como: ModoEspera) {
    this.ligacao?.enviar({ t: 'esperar', id, como } satisfies MensagemJogador)
  }

  agir(id: string) {
    this.ligacao?.enviar({ t: 'agir', id } satisfies MensagemJogador)
  }

  escolherDefesa(id: string, como: DefesaEspecial | null) {
    this.defesas = this.defesas.map((d) => (d.id === id ? { ...d, como } : d))
    this.ligacao?.enviar({ t: 'defesa', id, como } satisfies MensagemJogador)
  }

  /** Terminou a vez deste token. */
  terminarVez(id: string) {
    this.ligacao?.enviar({ t: 'passar', id } satisfies MensagemJogador)
  }

  mirar(id: string) {
    const tirar = this.alvos.some((a) => a.quem === this.nome && a.id === id)
    this.ligacao?.enviar({ t: 'alvo', id: tirar ? null : id } satisfies MensagemJogador)
  }

  desenhar(pontos: number[], largura: number, cor: string) {
    this.ligacao?.enviar({ t: 'desenho', cor, largura, pontos } satisfies MensagemJogador)
  }

  apagarMeusDesenhos() {
    this.ligacao?.enviar({ t: 'apagarDesenhos' } satisfies MensagemJogador)
  }

  mudarPv(token: Token, atual: number, temporarios = token.temporarios) {
    if (!token.pv) return
    token.pv.atual = atual
    token.temporarios = temporarios
    this.ligacao?.enviar({ t: 'pv', id: token.id, atual, temporarios } satisfies MensagemJogador)
  }

  async mandarFigura(id: string, arquivo: Blob) {
    const { hash, blob } = await prepararImagem(arquivo, LADO_TOKEN)
    if (blob.size > LIMITE_FIGURA) throw new Error('A imagem é grande demais.')
    this.ligacao?.enviarImagem(hash, blob)
    this.ligacao?.enviar({ t: 'figura', id, imagem: hash } satisfies MensagemJogador)
  }

  /** Um aliado usou uma habilidade no personagem daqui. */
  aoAjuda: (titulo: string, texto: string) => void = () => {}

  ajudar(ficha: string, ajuda: ChaveAjuda, forca: number, alvos: string[], efeito?: string) {
    this.ligacao?.enviar({ t: 'ajudar', ficha, ajuda, forca, alvos, efeito } satisfies MensagemJogador)
  }

  mandarBilhete(texto: string) {
    this.ligacao?.enviar({ t: 'bilhete', texto } satisfies MensagemJogador)
  }

  escreverNoDiario(texto: string) {
    this.ligacao?.enviar({ t: 'escrever', texto } satisfies MensagemJogador)
  }

  /** Sons e imagens próprios já mandados, por ligação. */
  private mandados = new WeakMap<Ligacao, Set<string>>()

  /** Conta ao mestre a aparência dos dados daqui, para todos os verem assim; cada arquivo vai uma vez só. */
  avisarPele(ligacao = this.ligacao) {
    if (!ligacao) return
    const pele = $state.snapshot(dados3d.pele)
    ligacao.enviar({ t: 'pele', pele } satisfies MensagemJogador)
    const mandados = this.mandados.get(ligacao) ?? new Set()
    this.mandados.set(ligacao, mandados)
    dados3d.lerMeus().then(() => {
      for (const id of arquivosDaPele(pele)) {
        const bytes = dados3d.arquivo(id)
        if (!bytes || mandados.has(id)) continue
        mandados.add(id)
        ligacao.enviarImagem(id, new Blob([bytes], { type: tipoDoArquivo(bytes)! }), { doDado: true })
      }
    })
  }

  rolar(pedido: PedidoRolagem) {
    this.ligacao?.enviar({ t: 'rolar', pedido } satisfies MensagemJogador)
  }

  protected nomeDaqui = () => this.nome

  protected avisarRastro(pontos: number[]) {
    this.ligacao?.enviar({ t: 'rastro', pontos } satisfies MensagemJogador)
  }

  protected avisarMedida(medida: Medida | null) {
    this.ligacao?.enviar({ t: 'regua', medida } satisfies MensagemJogador)
  }

  protected avisarMovimento(token: Token, grupo: Token[]) {
    this.enviados.set(token.id, { x: token.x, y: token.y })
    const n = ++this.movimentos
    this.movidos.set(token.id, n)
    const junto = grupo.length > 1 ? grupo.flatMap((t) => (t === token ? [] : t.id)) : undefined
    this.ligacao?.enviar({ t: 'mover', id: token.id, x: token.x, y: token.y, junto, n } satisfies MensagemJogador)
  }

  encerrar() {
    if (this.encerrada) return
    this.encerrada = true
    this.pararInternet?.()
    removeEventListener('online', this.voltou)
    document.removeEventListener('visibilitychange', this.voltou)
    this.parar?.()
    this.cancelar()
    this.soltarImagens()
    this.soltarPrevias()
  }
}
