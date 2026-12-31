<script lang="ts">
  import { tema } from '../lib/tema.svelte'
  // A tela da mesa: o mapa ocupa tudo e os botões flutuam por cima. No celular, as ferramentas do
  // mestre ficam guardadas num botão só, para o mapa aparecer limpo.
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { somarVida, type Efeito, type Retangulo, type Token } from '../lib/mesa/cena'
  import { noAlcance, nomeDoAlcance, raioDoAlcance, type AlcanceVisto } from '../lib/mesa/alcance'
  import { deJogador, rodadasRestantes } from '../lib/mesa/iniciativa'
  import { dados3d } from '../lib/dados3d.svelte'
  import type { Sala, SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'
  import type { ChaveAba, PedidoAba } from '../ficha/secoes'
  import type { Movimento } from '../lib/mesa/armazenamentoMesa'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { untrack } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import { conta, minhasFichasNaConta } from '../lib/conta.svelte'
  import AlcanceToken from './AlcanceToken.svelte'
  import AbasToken from './AbasToken.svelte'
  import CondicoesDoToken from './CondicoesDoToken.svelte'
  import Icone from '../componentes/Icone.svelte'
  import FaixaIniciativa from './FaixaIniciativa.svelte'
  import type { FormaNevoa, PontaNevoa } from './nevoa'
  import PainelMestre, { type Painel } from './PainelMestre.svelte'
  import type { ModoParede } from './PainelParedes.svelte'
  import Cores from './Cores.svelte'
  import DanoCura from './DanoCura.svelte'
  import BarraDaVez from './BarraDaVez.svelte'
  import PedidoIniciativa from './PedidoIniciativa.svelte'
  import RitualDeArea from './RitualDeArea.svelte'
  import EspecialNoAlvo from './EspecialNoAlvo.svelte'
  import VezDoInimigo from './VezDoInimigo.svelte'
  import PedirPresenca from './PedirPresenca.svelte'
  import ResultadoPresenca from './ResultadoPresenca.svelte'
  import TestePresenca from './TestePresenca.svelte'
  import FalhaPresenca from './FalhaPresenca.svelte'
  import ComecoDaVez from './ComecoDaVez.svelte'
  import AtaquesJuntos from './AtaquesJuntos.svelte'
  import Confronto from './Confronto.svelte'
  import Dissipar from './Dissipar.svelte'
  import RitualNoAlvo from './RitualNoAlvo.svelte'
  import PerigoRolado from './PerigoRolado.svelte'
  import DanoMassivo from './DanoMassivo.svelte'
  import DanoRolado from './DanoRolado.svelte'
  import EscolherDefesa from './EscolherDefesa.svelte'
  import Esperando from './Esperando.svelte'
  import GrupoDividido from './GrupoDividido.svelte'
  import PainelDiario from './PainelDiario.svelte'
  import PainelDados from './PainelDados.svelte'
  import type { ChaveAjuda } from '../lib/ajudas'
  import FichaAoLado from './FichaAoLado.svelte'
  import FichaPronta from './FichaPronta.svelte'
  import Anotacao from './Anotacao.svelte'
  import Atalhos from './Atalhos.svelte'
  import PainelSom from './PainelSom.svelte'
  import TopoCartao from './TopoCartao.svelte'
  import SemInternet from './SemInternet.svelte'
  import { internet } from '../lib/internet.svelte'
  import { temLado } from '../lib/mesa/luzes'
  import VirarImagem from './VirarImagem.svelte'
  import VerComo from './VerComo.svelte'
  import Sons from './Sons.svelte'
  import Bilhete from './Bilhete.svelte'
  import Tabuleiro from './Tabuleiro.svelte'
  import Contadores from './jogo/Contadores.svelte'
  import QuadroDoCaso from './jogo/QuadroDoCaso.svelte'
  import MeuTeste from './jogo/MeuTeste.svelte'
  import MinhaInvestigacao from './jogo/MinhaInvestigacao.svelte'
  import MinhaTensao from './jogo/MinhaTensao.svelte'
  import { preencher } from './jogo/PedirTeste.svelte'
  import PainelTestes, { type AbaTestes } from './jogo/PainelTestes.svelte'
  import type { TestePreparado } from '../lib/mesa/testesPreparados'
  import { fimDoTeste } from '../lib/mesa/testes'

  let {
    sala,
    voltar,
    sair,
    mestre = null,
    jogador = null,
    trocarLink,
    campanha,
  }: { sala: Sala; voltar: string; sair: (e: MouseEvent) => void; mestre?: SalaMestre | null; jogador?: SalaJogador | null; trocarLink?: () => Promise<void>; /** Id da campanha desta mesa. */ campanha: string } = $props()

  let tabuleiro = $state<Tabuleiro>()
  let controles = $state<PainelMestre>()
  let quadro = $state<QuadroDoCaso>()
  let faixa = $state<FaixaIniciativa>()
  let selecionados = $state<string[]>([])
  let painel = $state<Painel | 'pessoas' | 'dados' | 'diario' | 'regua' | 'apontar' | 'selecao' | 'som' | 'testes' | 'caso' | null>(null)
  let tipoEfeito = $state<Efeito['tipo']>('circulo')
  let formaNevoa = $state<FormaNevoa>('retangulo')
  let pincel = $state(1)
  let ponta = $state<PontaNevoa>('redonda')
  let luz = $state<string | null>(null)
  let pino = $state<string | null>(null)
  /** Mapa que o mestre está arrumando, com o painel Mapa aberto. */
  let mapaEscolhido = $state<string | null>(null)
  let modoParede = $state<ModoParede>('parede')
  let comoJogador = $state(false)
  /** Fichas do próprio jogador, quando ele está com a conta aberta. */
  let minhas = $state.raw<string[]>([])
  let menu = $state(false)
  const celular = new MediaQuery('max-width: 700px')
  /** Sem lugar para as ferramentas do mestre: ficam no menu, menos os dados, que se usa a toda hora. */
  const estreita = new MediaQuery('max-width: 999px')
  const toque = matchMedia('(pointer: coarse)').matches
  let atalhos = $state(false)
  /** Pista que o jogador está revendo. */
  let pista = $state<string | null>(null)
  /** Para quem é o bilhete que está sendo escrito. */
  let bilhetePara = $state<string | null>(null)
  let achado = -1
  /** Quem tem mais de um personagem passa por todos, um a cada clique. */
  function acharPersonagem() {
    const meus = jogador!.personagens
    achado = (achado + 1) % meus.length
    tabuleiro?.acharToken(meus[achado])
  }
  const CHAVE_ANIMACOES = 'mesa-animacoes'
  /** Quem pediu economia de dados no aparelho começa com elas desligadas. */
  const economiza = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  $effect(() => jogador?.mudarAnimacoesDaqui((localStorage.getItem(CHAVE_ANIMACOES) ?? (economiza ? 'nao' : 'sim')) === 'sim'))
  function mudarAnimacoes(ligadas: boolean) {
    localStorage.setItem(CHAVE_ANIMACOES, ligadas ? 'sim' : 'nao')
    jogador?.mudarAnimacoesDaqui(ligadas)
  }
  const CHAVE_VOLUME = 'mesa-volume'
  /** Volume dos sons da mesa neste aparelho. */
  let volume = $state(Math.min(1, Math.max(0, Number(localStorage.getItem(CHAVE_VOLUME) ?? 1) || 0)))
  $effect(() => localStorage.setItem(CHAVE_VOLUME, String(volume)))
  /** Ficha aberta ao lado do mapa; continua ali enquanto se mexe nele. */
  let fichaAberta = $state<string | null>(null)
  let abaPedida = $state.raw<PedidoAba>()
  function abrirFicha(id: string, chave?: ChaveAba) {
    abaPedida = chave && { chave }
    fichaAberta = id
    selecionados = []
  }
  let ocupado = $state(false)
  /** Ligado pelo painel da grade enquanto o mestre marca os quadrados do mapa. */
  let alinhando = $state(false)
  let cor = $state('#e5484d')

  /** Com um pino aberto, tocar no mapa fecha a anotação em vez de pôr outro pino. */
  const lendoPino = $derived(!!pino && sala.cena.pinos.some((p) => p.id === pino))

  const ferramenta = $derived(
    painel === 'regua' ? 'regua' : painel === 'apontar' ? 'apontar' : painel === 'parede' ? (modoParede === 'sala' ? 'area' : modoParede === 'luz' ? 'luz' : modoParede === 'mover' ? 'mover' : 'parede') : painel === 'pino' ? (lendoPino ? 'mover' : 'pino') : painel === 'selecao' ? 'selecao' : painel === 'efeito' ? 'efeito' : painel === 'desenho' && (mestre || sala.jogadoresDesenham) ? 'desenho' : painel === 'nevoa' && sala.cena.nevoa.ligada ? (formaNevoa === 'retangulo' ? 'area' : formaNevoa === 'sala' ? 'pino' : formaNevoa) : (painel === 'grade' && alinhando) || (painel === 'automatica' && mestre?.proposta?.length) ? 'area' : 'mover',
  )

  /** `lugar`: na barra (jogo ou preparo) ou guardada em "Mais". */
  const FERRAMENTAS = [
    { painel: 'mapa', icone: 'mapa', nome: 'Mapa', tecla: 'M', lugar: 'preparo' },
    { painel: 'token', icone: 'token', nome: 'Token', tecla: 'T', lugar: 'preparo' },
    { painel: 'nevoa', icone: 'nevoa', nome: 'Névoa', tecla: 'F', lugar: 'preparo' },
    { painel: 'parede', icone: 'parede', nome: 'Paredes', tecla: 'P', lugar: 'preparo' },
    { painel: 'pino', icone: 'pino', nome: 'Pinos', tecla: 'K', lugar: 'preparo' },
    { painel: 'iniciativa', icone: 'iniciativa', nome: 'Iniciativa', tecla: 'I', lugar: 'jogo' },
    { painel: 'testes', icone: 'pericia', nome: 'Testes', tecla: 'E', lugar: 'jogo' },
    { painel: 'dados', icone: 'd20', nome: 'Dados', tecla: 'B', lugar: 'jogo' },
    { painel: 'regua', icone: 'regua', nome: 'Régua', tecla: 'R', lugar: 'jogo' },
    { painel: 'apontar', icone: 'apontar', nome: 'Apontar', tecla: 'X', lugar: 'jogo' },
    { painel: 'efeito', icone: 'efeito', nome: 'Área', tecla: 'O', lugar: 'jogo' },
    { painel: 'desenho', icone: 'lapis', nome: 'Desenho', tecla: 'D', lugar: 'mais' },
    { painel: 'imagem', icone: 'imagem', nome: 'Imagem', tecla: 'V', lugar: 'jogo' },
    { painel: 'som', icone: 'som', nome: 'Som', tecla: 'N', lugar: 'jogo' },
    { painel: 'diario', icone: 'livro', nome: 'Diário', tecla: 'J', lugar: 'jogo' },
    { painel: 'caso', icone: 'dossie', nome: 'Caso', tecla: 'Q', lugar: 'mais' },
    { painel: 'grade', icone: 'grade', nome: 'Grade', tecla: 'G', lugar: 'mais' },
    { painel: 'selecao', icone: 'selecao', nome: 'Selecionar', tecla: 'S', lugar: 'mais' },
  ] as const
  type Ferramenta = (typeof FERRAMENTAS)[number]
  const visiveis = $derived(mestre ? FERRAMENTAS : FERRAMENTAS.filter((f) => f.painel === 'regua' || f.painel === 'apontar' || f.painel === 'dados' || f.painel === 'diario' || (f.painel === 'caso' && !!jogador?.caso && !celular.current) || (f.painel === 'desenho' && sala.jogadoresDesenham)))
  /** No celular, os botões do jogador só cabem lado a lado mais estreitos. */
  const cheia = $derived(!!jogador?.personagens.length && sala.jogadoresDesenham)
  const deLugar = (lugar: Ferramenta['lugar']) => visiveis.filter((f) => f.lugar === lugar)

  /** Ferramenta em uso que está guardada no menu: o botão dele mostra qual é. */
  const atual = $derived(mestre ? visiveis.find((f) => f.painel === painel && (estreita.current ? f.painel !== 'dados' : f.lugar === 'mais')) : undefined)

  // Selecionar continua ligado enquanto o cartão dos tokens escolhidos está aberto.
  const painelMestre = $derived(painel === 'pessoas' || painel === 'dados' || painel === 'diario' || painel === 'regua' || painel === 'apontar' || painel === 'selecao' || painel === 'som' || painel === 'testes' || painel === 'caso' ? null : painel)
  const pinoDoJogador = $derived(mestre ? undefined : sala.cena.pinos.find((p) => p.id === pino))
  const doJogador = $derived(mestre ? undefined : sala.cena.tokens.find((t) => t.id === selecionados[0] && tabuleiro?.mostra(t)))
  /** Parte aberta no cartão do token. Vai de um token para outro e volta ao começo quando o cartão fecha. */
  let abaToken = $state<'token' | 'condicoes'>('token')
  $effect(() => {
    if (selecionados.length !== 1) abaToken = 'token'
  })

  /** Alcance que se está conferindo no mapa, só nesta tela. Continua ao escolher outro token, para mirar em quem está nele. */
  let alcance = $state.raw<AlcanceVisto | null>(null)
  const quemAtaca = $derived(alcance ? sala.cena.tokens.find((t) => t.id === alcance!.token && !t.objeto && tabuleiro?.mostra(t)) : undefined)
  /** Só quem aparece nesta tela: a lista não pode entregar quem a névoa esconde. */
  const alcancados = $derived(alcance && quemAtaca ? noAlcance(sala.cena, quemAtaca, alcance.chave).filter((t) => tabuleiro?.mostra(t)) : [])

  /** O círculo do mapa: o que se está conferindo ou, para o mestre, o do dano que espera alvo. */
  const circulo = $derived.by(() => {
    const v = alcance && quemAtaca ? { token: quemAtaca, chave: alcance.chave, alvos: alcancados } : comoJogador ? null : mestre?.alcanceDoDano
    return v ? { token: v.token, raio: raioDoAlcance(sala.cena, v.token, v.chave), alvos: v.alvos.map((t) => t.id) } : null
  })

  const daFichaAberta = $derived(fichaAberta ? sala.cena.tokens.find((t) => t.fichaId === fichaAberta && !t.objeto && tabuleiro?.mostra(t)) : undefined)

  /** Botão de alcance de um ataque, na ficha aberta ao lado. */
  function verAlcanceDaFicha(chave: AlcanceVisto['chave'], ataque: { id: string; nome: string }) {
    const t = daFichaAberta
    if (!t) return
    if (alcance?.ataque?.id === ataque.id) return void (alcance = null)
    alcance = { token: t.id, chave, ataque }
    // No celular a ficha cobre o mapa.
    if (celular.current) fichaAberta = null
    const v = tabuleiro!.visivel()
    if (celular.current || Math.abs(t.x - v.x) > v.l / 2 || Math.abs(t.y - v.y) > v.a / 2) tabuleiro!.irPara(t)
  }

  function aliadosDaFicha(chave: AlcanceVisto['chave']) {
    const fichas = new Set<string>()
    const perto = daFichaAberta ? noAlcance(sala.cena, daFichaAberta, chave) : sala.cena.tokens
    return perto.filter((t) => t.fichaId && t.fichaId !== fichaAberta && !t.oculto && tabuleiro?.mostra(t) && !fichas.has(t.fichaId) && fichas.add(t.fichaId)).map((t) => ({ id: t.id, nome: t.nome || 'Personagem sem nome' }))
  }

  function ajudarDaFicha(ajuda: ChaveAjuda, forca: number, alvos: string[], efeito?: string) {
    if (!fichaAberta) return
    if (mestre) void mestre.ajudar(fichaAberta, ajuda, forca, alvos, undefined, efeito)
    else jogador?.ajudar(fichaAberta, ajuda, forca, alvos, efeito)
  }

  /** Mirar mostra a todos quem vai ser atacado; o dano rolado já vem com ele escolhido para o mestre. */
  /** Tocou numa figura da ordem. Na de quem é a vez, o cartão dela volta. */
  function ver(t: Token) {
    if (!mestre && !tabuleiro?.mostra(t)) return
    if (t.id === inimigoDaVez?.id) vezFechada = ''
    tabuleiro?.irPara(t)
  }

  const miravel = (t: Token) => !!jogador && !t.objeto && !jogador.podeMover(t) && !jogador.olhos.includes(t.id)
  const podeMirar = $derived(!!doJogador && miravel(doJogador))

  const nadaPorCima = $derived(!painel && !pinoDoJogador && !(celular.current && (fichaAberta || selecionados.length)))

  // ---------- Presença Perturbadora ----------

  /** O que há para mostrar: para o mestre, o aviso ou o último pedido; para o jogador, os testes dele. Muda = abre de novo. */
  const presenca = $derived.by(() => {
    if (sala.pausada) return ''
    if (mestre) return comoJogador ? '' : mestre.presencaAPedir ? `pedir ${mestre.presencaAPedir.ids.join()}` : (mestre.presencas.at(-1)?.id ?? '')
    if (!jogador || jogador.semSinal || jogador.reconectando) return ''
    const { presencas, presencaRolando, resultadosPresenca } = jogador
    return presencas.length || presencaRolando.length || resultadosPresenca.length ? `teste ${[...presencas, ...resultadosPresenca].map((p) => p.pedido).sort().at(-1) ?? ''}` : ''
  })
  let presencaFechada = $state('')
  /** No computador cabe ao lado dos painéis: o mestre adiciona criaturas com um deles aberto. */
  const presencaAberta = $derived(!!presenca && presenca !== presencaFechada && (nadaPorCima || (!!mestre && !estreita.current)))
  const presencaDoMestre = $derived(mestre?.presencas.at(-1))

  function fecharPresenca() {
    if (mestre?.presencaAPedir) return void (mestre.presencaAPedir = null)
    if (mestre && presencaDoMestre?.linhas.every((l) => l.total !== null)) return mestre.encerrarPresenca(presencaDoMestre.id)
    if (jogador) jogador.resultadosPresenca = []
    presencaFechada = jogador && !jogador.presencas.length ? '' : presenca
  }

  function abrirPresenca() {
    presencaFechada = ''
    sairDoPainel()
    if (celular.current) fichaAberta = null
  }

  // ---------- Testes, investigação e contadores ----------

  let abaTestes = $state<AbaTestes>('teste')
  const noJogo = $derived(!!jogador && !sala.pausada && !jogador.semSinal && !jogador.reconectando)
  const meusTestes = $derived(noJogo ? jogador!.jogo.testes.filter((t) => t.minhas.length) : [])
  const chaveTestes = $derived(meusTestes.map((t) => t.id).join())
  let testeFechado = $state('')
  const testeAberto = $derived(!!chaveTestes && chaveTestes !== testeFechado && nadaPorCima && !presencaAberta)
  const investigacao = $derived(noJogo && jogador!.jogo.investigacao?.minhas.length ? jogador!.jogo.investigacao : null)
  /** Cada rodada abre de novo. */
  const chaveInvestigacao = $derived(investigacao ? `${investigacao.id} ${investigacao.rodada}` : '')
  let investigacaoFechada = $state('')
  const tensao = $derived(noJogo && jogador!.jogo.tensao?.minhas.length ? jogador!.jogo.tensao : null)
  const chaveTensao = $derived(tensao ? `${tensao.id} ${tensao.rodada}` : '')
  let tensaoFechada = $state('')
  /** Para o mestre, com o painel fechado: o que espera por ele. */
  const doMestre = $derived.by((): { aba: AbaTestes; texto: string }[] => {
    if (!mestre || comoJogador || painel === 'testes') return []
    const { testes, investigacao: i, tensao: { atual: t } } = mestre.jogo
    return [
      ...testes.slice(-1).map((t) => ({ aba: 'teste' as const, texto: fimDoTeste(t) ? 'Ver o resultado do teste' : `Teste: ${new Set(t.jogadas.map((j) => j.ficha)).size} de ${t.quem.length} rolaram` })),
      ...(i ? [{ aba: 'investigar' as const, texto: i.pedidos.length ? `Investigação: ${i.pedidos.length === 1 ? '1 ação espera' : `${i.pedidos.length} ações esperam`} você` : `Investigação, rodada ${i.rodada}` }] : []),
      ...(t ? [{ aba: 'tensao' as const, texto: `${t.tipo === 'furtividade' ? 'Furtividade' : 'Perseguição'}: ${t.tipo === 'furtividade' ? t.quem.filter((q) => q.agiu).length : t.quem.filter((q) => q.escolha).length} de ${t.quem.length} escolheram` }] : []),
    ]
  })
  function abrirTestes(aba: AbaTestes) {
    abaTestes = aba
    if (painel !== 'testes') abrir('testes')
  }

  /** Um teste pronto nas anotações vai para o painel, para mudar algo antes. */
  function ajustarTeste(t: TestePreparado) {
    preencher(t)
    abrirTestes('teste')
  }

  // ---------- A minha vez ----------

  const daVez = $derived(jogador?.suaVez ? jogador.personagens.find((t) => t.id === sala.cena.iniciativa?.vez) : undefined)
  const estaVez = $derived(`${sala.cena.iniciativa?.rodada} ${daVez?.id}`)
  /** A vez em que o jogador fechou a barra: a próxima abre de novo. */
  let vezFechada = $state('')
  const naMinhaVez = $derived(!!daVez && !!jogador && !jogador.semSinal && !jogador.reconectando && !sala.pausada && estaVez !== vezFechada)
  /** No celular a barra dá lugar ao que se abre por cima do mapa. */
  const barraDaVez = $derived(naMinhaVez && !presencaAberta && !testeAberto && !painel && !pinoDoJogador && !(celular.current && (fichaAberta || doJogador)))
  const investigacaoAberta = $derived(!!investigacao && chaveInvestigacao !== investigacaoFechada && nadaPorCima && !presencaAberta && !testeAberto && !barraDaVez)
  const tensaoAberta = $derived(!!tensao && chaveTensao !== tensaoFechada && nadaPorCima && !presencaAberta && !testeAberto && !barraDaVez && !investigacaoAberta)
  /** O mestre pediu e este jogador ainda não rolou. */
  let pedidoFechado = $state('')
  const pedido = $derived(jogador && !jogador.semSinal && !jogador.reconectando && !sala.pausada ? jogador.rolarIniciativa.join() : '')
  /** O token do mestre que está agindo. */
  const inimigoDaVez = $derived.by(() => {
    const t = mestre && !mestre.pausada && !comoJogador ? mestre.cena.tokens.find((t) => t.id === mestre.cena.iniciativa?.vez) : undefined
    return t && !deJogador(t) ? t : undefined
  })
  const vezDoInimigo = $derived(`${sala.cena.iniciativa?.rodada} ${inimigoDaVez?.id}`)
  const cartaoDoInimigo = $derived(!!inimigoDaVez && !presencaAberta && vezFechada !== vezDoInimigo && nadaPorCima)

  const meuAlvo = $derived(sala.cena.tokens.find((t) => sala.alvos.some((a) => a.quem === jogador?.nome && a.id === t.id) && tabuleiro?.mostra(t)))
  const minhaFicha = (t: Token | undefined) => (t?.fichaId && minhas.includes(t.fichaId) ? t.fichaId : null)
  const fichaDaVez = $derived(minhaFicha(daVez))
  /** No combate, a ficha fica pronta antes da vez: a barra usa ela sem abrir a página. */
  const fichaPronta = $derived.by(() => {
    const ordem = sala.cena.iniciativa?.ordem
    if (!jogador || !ordem || fichaAberta) return null
    return fichaDaVez ?? jogador.personagens.filter((t) => ordem.some((o) => o.id === t.id)).map(minhaFicha).find(Boolean) ?? null
  })

  let fichaFalhou = $state(false)

  // O celular vibra quando chega a vez e, mais curto, quando ela é a próxima.
  const vibrar = $derived(jogador?.suaVez ? `vez ${estaVez}` : jogador?.proximo ? `proximo ${sala.cena.iniciativa?.rodada}` : '')
  $effect(() => {
    if (vibrar) navigator.vibrate?.(vibrar.startsWith('vez') ? [120, 80, 120] : 60)
  })

  // Na minha vez, tocar em quem dá para atacar já mira. Tocar de novo no mesmo abre o cartão dele.
  $effect(() => {
    if (selecionados.length !== 1) return
    const [id] = selecionados
    untrack(() => {
      const t = doJogador
      if (!naMinhaVez || painel || t?.id !== id || !miravel(t) || meuAlvo?.id === id || (alcance && quemAtaca && !alcancados.includes(t))) return
      jogador!.mirar(id)
      selecionados = []
    })
  })

  /** A luz que o personagem leva: ele mesmo acende e apaga. */
  const minhaLuz = $derived(jogador && doJogador && jogador.podeMudarLuz(doJogador) ? doJogador.fonte! : null)
  const podeVirar = $derived(!!jogador && !!doJogador?.imagem && jogador.podeMover(doJogador) && !jogador.semSinal)

  $effect(() => {
    if (mestre || !conta.permitido) return
    minhasFichasNaConta()
      .then((lista) => (minhas = lista.map((f) => f.id)))
      .catch((e) => console.error('Falha ao ler as fichas do jogador', e))
  })

  // Clicar num token com um destes abertos troca pelo cartão dele: os dois ficariam no mesmo lugar.
  $effect(() => {
    if (!selecionados.length) return
    if (painel === 'dados' || painel === 'diario' || painel === 'pessoas' || painel === 'som' || painel === 'testes' || (painel === 'pino' && lendoPino)) painel = null
    pino = null
  })

  // Dois dedos num botão ou painel dariam zoom na página inteira, e os botões sairiam da tela.
  $effect(() => {
    const { style } = document.documentElement
    style.touchAction = 'pan-x pan-y'
    return () => (style.touchAction = '')
  })

  function abrir(p: typeof painel) {
    selecionados = []
    pino = mapaEscolhido = null
    alinhando = false
    menu = false
    painel = painel === p ? null : p
    bilhetePara = null
  }

  /** Fecha tudo e volta ao mapa, sem ferramenta na mão. */
  const sairDoPainel = () => abrir(null)

  /** Um toque fora fecha o painel, menos com um bilhete pela metade, que se perderia, e movendo tokens com as paredes abertas. */
  function tocarVazio() {
    if (painel === 'parede' || painel === 'automatica') selecionados = []
    else if (!bilhetePara) sairDoPainel()
  }

  /** Esc e o gesto de voltar do celular: fecha o que está mais à frente. */
  function voltarUm() {
    if (jogador?.vendoImagem) return void (jogador.vendoImagem = false)
    if (pista) return void (pista = null)
    if (painel === 'caso' && quadro?.voltar()) return
    if (painel !== 'caso' && toque && fichaAberta) return void (fichaAberta = null)
    if (!selecionados.length && !alcance) {
      if (presencaAberta) fecharPresenca()
      else if (testeAberto) testeFechado = chaveTestes
      else if (barraDaVez) vezFechada = estaVez
      else if (cartaoDoInimigo) vezFechada = vezDoInimigo
      else if (investigacaoAberta) investigacaoFechada = chaveInvestigacao
      else if (tensaoAberta) tensaoFechada = chaveTensao
      else if (pedido && nadaPorCima) pedidoFechado = pedido
    }
    sairDoPainel()
    alcance = null
  }

  // No Android, o gesto de voltar fecha o que está aberto em vez de sair da mesa. Onde o navegador não
  // tem CloseWatcher (iPhone), sobram o botão de fechar e o toque no mapa.
  let fechados = $state(0)
  /** Com ele ligado, o Esc do teclado já chega por ele: contar de novo fecharia duas coisas. */
  let vigiando = false
  // Trocou os dados no meio do jogo: os outros passam a ver os novos.
  $effect(() => {
    if (!dados3d.pele) return
    jogador?.avisarPele()
    if (mestre) dados3d.lerMeus().then(() => mestre.avisarPelesDosDados())
  })

  const algoAberto = $derived(!!painel || !!pino || !!selecionados.length || !!fichaAberta || !!pista || !!alcance || menu || barraDaVez || cartaoDoInimigo || presencaAberta || testeAberto || investigacaoAberta || tensaoAberta || (!!pedido && pedido !== pedidoFechado) || !!(jogador?.mostrada && jogador.vendoImagem))
  $effect(() => {
    void fechados
    const { CloseWatcher } = window as { CloseWatcher?: new () => EventTarget & { destroy(): void } }
    if (!toque || !algoAberto || !CloseWatcher) return
    const vigia = new CloseWatcher()
    vigiando = true
    vigia.addEventListener('close', () => {
      // Um campo de texto só guarda o que foi digitado ao perder o foco.
      ;(document.activeElement as HTMLElement | null)?.blur()
      voltarUm()
      fechados++
    })
    return () => {
      vigiando = false
      vigia.destroy()
    }
  })

  /** Com o menu aberto e uma ferramenta na mão, o toque no mapa só fecha o menu: não marca nada. */
  function tocarForaDoMenu(e: PointerEvent) {
    const alvo = e.target as Element
    if (!menu || alvo.closest('.esquerda')) return
    menu = false
    if (ferramenta !== 'mover' && alvo.closest('.area')) e.stopPropagation()
  }

  async function tentar(titulo: string, acao: () => Promise<unknown>) {
    ocupado = true
    try {
      await acao()
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo, texto: mensagemAmigavel(e) })
    } finally {
      ocupado = false
    }
  }

  function mandarFigura(id: string, arquivo?: File) {
    if (arquivo && jogador?.figuras.includes(id)) tentar('Não foi possível trocar a imagem', () => jogador.mandarFigura(id, arquivo))
  }

  /** Quem está na mesa e quem já é dono de algum token. */
  const jogadores = $derived([...new Set([...sala.pessoas, ...sala.cena.tokens.flatMap((t) => t.dono ?? [])])].filter((n) => !mestre?.dividido || mestre.cenaDe(n) === mestre.cenaId).sort((a, b) => a.localeCompare(b, 'pt-BR')))

  function verComoJogador(ligar: boolean) {
    comoJogador = ligar
    if (ligar) return
    mestre!.vendoComo = mestre!.vendoToken = null
    if (veioDasParedes) painel = 'parede'
    veioDasParedes = false
  }

  /** "Ver a tela dos jogadores" do painel das paredes: "Voltar" abre o painel de novo. */
  let veioDasParedes = false
  function verTelaDasParedes() {
    if (mestre!.noTreino && !mestre!.treinoFeito.includes('tela')) mestre!.treinoFeito = [...mestre!.treinoFeito, 'tela']
    abrir(null)
    veioDasParedes = true
    verComoJogador(true)
  }

  /** Cena que estava aberta antes do treino. */
  let antesDoTreino: string | null = null
  function treinar() {
    const de = mestre!.cenaId
    tentar('Não foi possível abrir o treino', async () => {
      await mestre!.abrirTreino()
      antesDoTreino = de
      modoParede = 'mover'
      painel = 'parede'
    })
  }
  function sairDoTreino() {
    verComoJogador(false)
    abrir(null)
    tentar('Não foi possível fechar o treino', () => mestre!.sairDoTreino(antesDoTreino))
  }

  const temGrupo = $derived(!!mestre?.preparando && mestre.temGrupo)

  function trazerGrupo() {
    tentar('Não foi possível trazer os personagens', async () => {
      const { x, y } = tabuleiro!.centro()
      const n = await mestre!.trazerGrupo(x, y)
      avisar({ tipo: 'info', titulo: n ? (n === 1 ? 'Chegou 1 personagem' : `Chegaram ${n} personagens`) : 'Os personagens já estão aqui', texto: 'Com os PV e as condições de agora.' })
    })
  }

  function abrirCena(id: string) {
    selecionados = []
    pino = null
    // A vista era de um jogador que pode não estar nesta cena.
    mestre!.vendoComo = mestre!.vendoToken = null
    tentar('Não foi possível trocar de cena', () => mestre!.trocarCena(id))
  }

  function juntarGrupo() {
    tentar('Não foi possível juntar o grupo', async () => {
      const { x, y } = tabuleiro!.centro()
      await mestre!.juntarGrupo(x, y)
      avisar({ tipo: 'info', titulo: 'O grupo está junto de novo', texto: 'Todos estão vendo esta cena.' })
    })
  }

  function mandarPara(nome: string, cena: string) {
    selecionados = []
    tentar(`Não foi possível levar ${nome}`, () => mestre!.mandarPara([nome], cena))
  }

  function levarCamera() {
    mestre!.levarCamera(tabuleiro!.visivel())
    menu = false
    avisar({ tipo: 'info', titulo: mestre!.dividido ? 'Quem está nesta cena vê esta parte do mapa' : 'Todos estão vendo esta parte do mapa' })
  }

  function abrirPino(id: string) {
    if (!mestre) {
      painel = null
      selecionados = []
      pino = pino === id ? null : id
      return
    }
    if (painel !== 'pino') abrir('pino')
    pino = id
  }

  function marcar(r: Retangulo, folga: number, cantos?: { x: number; y: number }[]) {
    controles?.marcar(r, folga, cantos)
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(location.href)
      avisar({ tipo: 'info', titulo: 'Link copiado', texto: 'Quem abrir entra na mesa, sem precisar de conta.' })
    } catch {
      avisar({ tipo: 'erro', titulo: 'Não foi possível copiar', texto: 'Copie o endereço da página à mão.' })
    }
  }

  async function novoLink() {
    if (!(await confirmar('Gerar um link novo? O link antigo para de funcionar e quem está na mesa sai. O mapa e os tokens continuam.', { botao: 'Gerar link novo' }))) return
    await tentar('Não foi possível gerar o link', () => trocarLink!())
  }

  async function tirarDaMesa(nome: string) {
    if (!(await confirmar(`Tirar ${nome} da mesa? Se for alguém que não devia estar aqui, gere também um link novo: com o antigo, a pessoa pode entrar de novo. Para deixar voltar quem saiu por engano, recarregue esta página.`, { botao: 'Tirar da mesa', perigo: true }))) return
    mestre!.tirarDaMesa(nome)
  }

  function tecla(e: KeyboardEvent) {
    const alvo = e.target as HTMLElement
    // O foco pode ter ido para a página, se o botão clicado sumiu da janela.
    if (document.querySelector('dialog[open]')) return
    const digitando = alvo.closest('input:not([type=checkbox], [type=range]), select, textarea')
    const letra = e.key.toLowerCase()
    const comCtrl = e.ctrlKey || e.metaKey
    // O quadro cobre o mapa: os atalhos dele não valem.
    if (painel === 'caso' && e.key !== 'Escape') return
    if (mestre && !digitando && comCtrl) {
      if (letra === 'z' || letra === 'y') {
        e.preventDefault()
        if (letra === 'y' || e.shiftKey) mestre.refazer()
        else mestre.desfazer()
        return
      }
    }
    if (mestre && letra === 'v' && comCtrl && !digitando && mestre.copiados.length) {
      e.preventDefault()
      return controles?.colar()
    }
    if (e.key === '?' && !digitando) return void (atalhos = true)
    if (!digitando && !comCtrl && !e.altKey && !e.shiftKey) {
      const f = visiveis.find((v) => v.tecla === e.key.toUpperCase())
      if (f) return abrir(f.painel)
    }
    if (e.shiftKey && !comCtrl && !e.altKey && !digitando && (letra === 'f' || letra === 'v')) {
      const eixo = letra === 'f' ? 'horizontal' : 'vertical'
      if (mestre && !painelMestre) return controles?.virarSelecionado(eixo)
      if (podeVirar && !painel) return jogador!.virar(doJogador!, eixo)
    }
    if (mestre && selecionados.length && !painelMestre && !digitando) {
      if (letra === 'h' && e.shiftKey && !comCtrl) return controles?.esconderSelecionado()
      if (letra === 'c' && comCtrl && !getSelection()?.toString()) return controles?.copiarSelecionado()
      if (e.key === 'Enter' && !comCtrl && (alvo === document.body || alvo.closest('[data-token]'))) {
        const campo = document.querySelector<HTMLInputElement>('[data-dano]')
        if (campo) e.preventDefault()
        return campo?.focus()
      }
      if (e.key === 'Delete') return controles?.removerSelecionado()
      if (letra === 'd' && comCtrl) {
        e.preventDefault()
        return controles?.duplicarSelecionado()
      }
    }
    if (e.key === 'Escape' && !vigiando) voltarUm()
  }
</script>

<!-- Sem isto, soltar um arquivo na página faria o navegador sair da mesa para abri-lo. -->
<svelte:window onkeydown={tecla} onpointerdowncapture={tocarForaDoMenu} ondragover={(e) => e.preventDefault()} ondrop={(e) => e.preventDefault()} />

<Tabuleiro
  {sala}
  bind:this={tabuleiro}
  aoSoltarArquivos={(arquivos, p, id) => (mestre ? controles?.soltarArquivos(arquivos, p, id) : id && mandarFigura(id, arquivos[0]))}
  aoSoltarGuardado={(id, p) => controles?.soltarGuardado(id, p)}
  bind:selecionados
  {ferramenta}
  camera={jogador?.camera}
  comeco={jogador?.personagens[0]}
  areaSolta={!!mestre?.ritualLancado?.ritual.area}
  {tipoEfeito}
  escolheVarios={!!mestre}
  mostrarParedes={painel === 'parede'}
  aoParede={(de, ate, folga) => controles?.marcarParede(de, ate, folga)}
  aoPorta={(id) => controles?.usarPorta(id)}
  {comoJogador}
  pinoAberto={pino}
  proposta={mestre?.proposta}
  aoTocarVazio={tocarVazio}
  aoCriarPino={(p) => (painel === 'nevoa' ? controles?.marcarSala(p) : controles?.criarPino(p))}
  aoAbrirPino={abrirPino}
  aoMoverPino={(id, x, y) => controles?.moverPino(id, x, y)}
  larguraPincel={pincel * sala.cena.grade.tamanho}
  {ponta}
  luzEscolhida={luz}
  alcance={circulo}
  aoNevoa={(pontos, largura, ponta) => controles?.marcarNevoa(pontos, largura, ponta)}
  aoEfeito={(e) => controles?.criarEfeito(e)}
  {cor}
  aoMarcar={marcar}
  marcacaoReta={alinhando}
  aoDesenhar={(pontos, largura) => (jogador ? jogador.desenhar(pontos, largura, cor) : controles?.desenhar(pontos, largura))}
  aoMudarEfeito={mestre ? (id, forma, ponta) => mestre.alterar((c) => Object.assign(c.efeitos.find((e) => e.id === id)!, forma), `efeito-${id}-${ponta}`) : undefined}
  aoMudarToken={mestre && !painelMestre ? (id, tamanho) => controles?.mudarToken(id, tamanho) : undefined}
  aoMudarMapa={mestre && painel === 'mapa' ? (id, lugar) => controles?.mudarMapa(id, lugar) : undefined}
  bind:mapaEscolhido
/>

{#snippet botaoFerramenta(f: Ferramenta)}
  <button class="botao rotulado" onclick={() => abrir(f.painel)} aria-expanded={painel === f.painel} aria-label={f.nome} title="{f.nome} ({f.tecla})" aria-keyshortcuts={f.tecla}>
    <Icone nome={f.icone} /><span>{f.nome}</span>
  </button>
{/snippet}

{#snippet voltas()}
  <button class="botao" onclick={() => mestre!.desfazer()} disabled={!mestre!.podeDesfazer} aria-label="Desfazer" title="Desfazer (Ctrl+Z)"><Icone nome="desfazer" /></button>
  <button class="botao" onclick={() => mestre!.refazer()} disabled={!mestre!.podeRefazer} aria-label="Refazer" title="Refazer (Ctrl+Y)"><Icone nome="refazer" /></button>
{/snippet}

<div class="barra esquerda" class:de-jogador={!mestre} class:cheia>
  <a class="botao" href={voltar} onclick={sair} aria-label="Sair da mesa" title="Sair da mesa"><Icone nome="voltar" /></a>
  {#if !mestre}
    {#each visiveis as f (f.painel)}{@render botaoFerramenta(f)}{/each}
  {:else}
    {#if !estreita.current}
      {#each deLugar('preparo') as f (f.painel)}{@render botaoFerramenta(f)}{/each}
      <span class="risco"></span>
      {#each deLugar('jogo') as f (f.painel)}{@render botaoFerramenta(f)}{/each}
      <span class="risco"></span>
    {:else}
      {@render botaoFerramenta(FERRAMENTAS.find((f) => f.painel === 'dados')!)}
    {/if}
    <button
      class="botao rotulado"
      onclick={() => (menu = !menu)}
      class:atual
      aria-expanded={menu}
      aria-label={estreita.current ? 'Ferramentas' : 'Mais'}
      title={atual ? `Em uso: ${atual.nome}` : estreita.current ? 'Ferramentas' : 'Mais ferramentas'}
    >
      <Icone nome={atual?.icone ?? 'menu'} /><span>{atual?.nome ?? 'Mais'}</span>
    </button>
    {@render voltas()}
    {#if menu}
      <div class="menu">
        {#if estreita.current}
          <div class="grupo" role="group" aria-label="Preparar">{#each visiveis.filter((f) => f.lugar === 'preparo' || f.painel === 'grade') as f (f.painel)}{@render botaoFerramenta(f)}{/each}</div>
          <div class="grupo" role="group" aria-label="Jogar">{#each visiveis.filter((f) => f.lugar !== 'preparo' && f.painel !== 'grade' && f.painel !== 'dados') as f (f.painel)}{@render botaoFerramenta(f)}{/each}</div>
        {:else}
          <div class="grupo" role="group" aria-label="Mais ferramentas">{#each deLugar('mais') as f (f.painel)}{@render botaoFerramenta(f)}{/each}</div>
        {/if}
        <div class="lista" role="group" aria-label="Para os jogadores">
          <button class="botao" onclick={levarCamera} disabled={mestre.preparando || mestre.pausada || !sala.pessoas.length}><Icone nome="trazer" /> {mestre.dividido ? 'Trazer quem está nesta cena' : 'Trazer todos para cá'}</button>
          <button class="botao" onclick={() => (mestre.pausar(!mestre.pausada), (menu = false))} aria-pressed={mestre.pausada}><Icone nome="pausa" /> Pausar para os jogadores</button>
          <button class="botao" onclick={() => (verComoJogador(!comoJogador), abrir(null))} aria-pressed={comoJogador}><Icone nome="olho" /> Ver como os jogadores</button>
        </div>
        <div class="lista">
          <button class="botao tirar" onclick={() => ((menu = false), controles?.tirarTodos())} disabled={!sala.cena.tokens.length}><Icone nome="lixeira" /> Tirar todos os tokens</button>
        </div>
      </div>
    {/if}
  {/if}
</div>

<div class="barra direita" class:de-jogador={!mestre} class:cheia>
  <button class="botao" onclick={() => tabuleiro?.enquadrar()} aria-label="Ver o mapa inteiro" title="Ver o mapa inteiro"><Icone nome="enquadrar" /></button>
  {#if jogador?.personagens.length}
    <button class="botao" onclick={acharPersonagem} aria-label="Achar meu personagem" title="Achar meu personagem"><Icone nome="achar" /></button>
  {/if}
  {#if !mestre && (sala.sons.length || sala.video) && !celular.current}
    <button class="botao" onclick={() => abrir('som')} aria-expanded={painel === 'som'} aria-label="Volume do som" title="Volume do som"><Icone nome="som" /></button>
  {/if}
  <button class="botao" onclick={() => abrir('pessoas')} aria-expanded={painel === 'pessoas'} aria-label="Quem está na mesa" title="Quem está na mesa">
    <Icone nome="pessoas" />{sala.pessoas.length + 1}
  </button>
  {#if mestre}
    <button class="botao botao-primario" onclick={copiarLink} aria-label="Copiar link da mesa" title="Copiar link da mesa">
      <Icone nome="link" /><span>Copiar link</span>
    </button>
  {/if}
</div>

{#if mestre}
  <PainelMestre
    bind:this={controles}
    sala={mestre}
    painel={painelMestre}
    bind:selecionados
    bind:tipoEfeito
    bind:formaNevoa
    bind:pincel
    bind:ponta
    bind:luz
    bind:pino
    bind:mapa={mapaEscolhido}
    bind:modoParede
    {jogadores}
    verTela={verTelaDasParedes}
    {treinar}
    {ajustarTeste}
    abrirPainel={abrir}
    {sairDoTreino}
    ver={(p) => tabuleiro?.irPara(p)}
    bind:alinhando
    bind:cor
    abrirFicha={(id) => ((abaPedida = undefined), (fichaAberta = id))}
    {alcance}
    verAlcance={(v) => (alcance = v)}
    {alcancados}
    centro={() => tabuleiro!.centro()}
    fechar={() => (painel = null)}
    sair={sairDoPainel}
    {ocupado}
    {tentar}
  />
{/if}

{#if !sala.cena.mapa && !sala.cena.tokens.length && !painel && !menu && !sala.pausada}
  <section class="comeco" aria-label="Cena vazia">
    {#if mestre}
      <strong>Comece por aqui</strong>
      <button class="botao-primario" onclick={() => abrir('mapa')}><Icone nome="mapa" /> Escolher o mapa</button>
      <button onclick={() => abrir('token')}><Icone nome="token" /> Adicionar os tokens</button>
      {#if !sala.pessoas.length}<button onclick={copiarLink}><Icone nome="link" /> Copiar o link para os jogadores</button>{/if}
      {#if !toque}<p class="apagado">Também dá para soltar uma imagem aqui.</p>{/if}
    {:else}
      <p>O mestre ainda não abriu o mapa.</p>
    {/if}
  </section>
{/if}

<div class="avisos" class:afastado={painel === 'pessoas' || (painel === 'som' && !mestre)}>
  <Contadores lista={mestre ? mestre.jogo.contadores.filter((c) => c.visivel || !comoJogador) : jogador!.jogo.contadores} mudar={mestre && !comoJogador ? (lista) => mestre.jogo.mudarContadores(lista) : undefined} />
  {#if comoJogador}
    <div class="preparo" role="status">
      <label class="como">
        Você está vendo como
        <VerComo sala={mestre!} {jogadores} />
      </label>
      <button onclick={() => verComoJogador(false)}>Voltar</button>
    </div>
  {/if}
  {#if mestre?.pausada}
    <div class="preparo" role="status">
      <span>Mesa pausada: os jogadores não veem o mapa.</span>
      <button class="botao-primario" onclick={() => mestre.pausar(false)}>Continuar</button>
    </div>
  {/if}
  {#if mestre?.dividido}<GrupoDividido {mestre} {ocupado} abrir={abrirCena} juntar={juntarGrupo} />{/if}
  {#if mestre?.noTreino && comoJogador}
    <!-- "Voltar", logo acima, traz de volta ao treino. -->
  {:else if mestre?.noTreino}
    <div class="preparo" role="status">
      <span>Cena de treino: só você vê.</span>
      <button onclick={sairDoTreino} disabled={ocupado}>Sair do treino</button>
    </div>
  {:else if mestre?.preparando}
    <div class="preparo" role="status">
      <span>Só você vê esta cena.</span>
      {#if temGrupo}<button onclick={trazerGrupo} disabled={ocupado}>Trazer os personagens</button>{/if}
      <button class="botao-primario" onclick={() => tentar('Não foi possível mostrar a cena', () => mestre.mostrarAosJogadores())} disabled={ocupado}>{mestre.dividido ? 'Mostrar a todos' : 'Mostrar aos jogadores'}</button>
    </div>
  {/if}
  <SemInternet mestre={!!mestre} ligados={sala.pessoas.length} />
  {#if jogador && internet.fora}
    <!-- O aviso da internet já diz por que o mapa parou. -->
  {:else if jogador?.semSinal}
    <div class="preparo" role="status"><span>Sem sinal do mestre. Esperando voltar…</span></div>
  {:else if jogador?.reconectando}
    <div class="preparo" role="status">
      <span>{jogador.mestreSaiu ? 'O mestre saiu da mesa. Você volta sozinho quando ele abrir de novo.' : 'A conexão caiu. Voltando…'}</span>
      {#if !jogador.mestreSaiu}<button onclick={() => jogador.tentarDeNovo()}>Tentar agora</button>{/if}
    </div>
  {/if}
  {#if mestre?.lembrarCopia}
    <div class="preparo copia" role="status">
      <span>Os mapas ficam só neste aparelho. Guarde uma cópia da mesa em outro lugar.</span>
      <button class="botao-primario" onclick={() => controles?.baixarCopia()} disabled={ocupado}>Baixar cópia</button>
      <button onclick={() => mestre.anotarCopia(false)}>Depois</button>
    </div>
  {/if}
  <Sons {sala} {mestre} {volume} />
  {#each sala.bilhetes as b (b.id)}
    <div class="preparo bilhete" role="status">
      <strong>{b.de === 'Mestre' && jogador ? 'Do mestre, só para você' : `De ${b.de}, só para você`}</strong>
      <p>{b.texto}</p>
      <button
        onclick={() => {
          if (painel !== 'pessoas') abrir('pessoas')
          bilhetePara = b.de
          sala.fecharBilhete(b.id)
        }}>Responder</button
      >
      <button onclick={() => sala.fecharBilhete(b.id)}>Fechar</button>
    </div>
  {/each}
  {#if painel === 'regua' || painel === 'apontar' || (painel === 'selecao' && !selecionados.length)}
    <div class="dica com-saida">
      <p>{#if painel === 'selecao'}Arraste em volta dos tokens para selecionar vários.{:else if painel === 'apontar'}{toque ? 'Toque' : 'Clique'} para marcar um lugar para todos. Arraste para apontar com um rastro.{:else}Arraste para medir. {toque ? 'Pare o dedo um instante' : 'Aperte Espaço'} para fazer uma curva.{/if}</p>
      <button onclick={sairDoPainel}>Fechar</button>
    </div>
  {/if}
  {#if alcance && quemAtaca && !(selecionados.length === 1 && selecionados[0] === quemAtaca.id && !painel)}
    <div class="preparo" role="status">
      <span><strong>{alcance.ataque?.nome || quemAtaca.nome || 'Alcance'}</strong> ({nomeDoAlcance(alcance.chave).toLowerCase()}): {alcancados.length ? `alcança ${alcancados.length}` : 'ninguém no alcance'}</span>
      <button onclick={() => (alcance = null)}>Fechar</button>
    </div>
  {/if}
  <Esperando {sala} {mestre} {jogador} />
  {#if mestre?.comecos.length}<ComecoDaVez {mestre} />{/if}
  {#if mestre?.ataquesRolados?.cena === mestre?.cenaId && mestre?.ataquesRolados}{#key mestre.ataquesRolados}<AtaquesJuntos {mestre} />{/key}{/if}
  {#if mestre?.perigosRolados.length}<PerigoRolado {mestre} />{/if}
  {#if mestre?.massivos.length}<DanoMassivo {mestre} />{/if}
  {#if mestre?.confronto}{#key mestre.confronto}<Confronto {mestre} {selecionados} />{/key}{/if}
  {#if mestre?.dissipando}{#key mestre.dissipando}<Dissipar {mestre} {selecionados} />{/key}{/if}
  {#if mestre?.danoRolado}{#key mestre.danoRolado}<DanoRolado {mestre} {selecionados} />{/key}{/if}
  {#if mestre?.ritualLancado}{#key mestre.ritualLancado}{#if mestre.ritualLancado.ritual.area}<RitualDeArea {mestre} {selecionados} />{:else}<RitualNoAlvo {mestre} {selecionados} />{/if}{/key}{/if}
  {#if mestre?.especialUsado}{#key mestre.especialUsado}<EspecialNoAlvo {mestre} {selecionados} />{/key}{/if}
  {#if jogador?.parados && !sala.pausada}<p class="dica">O mestre segurou os tokens por enquanto.</p>{/if}
  {#if pedido && (pedido === pedidoFechado || !nadaPorCima)}
    <button class="preparo sua-vez" onclick={() => ((pedidoFechado = ''), sairDoPainel(), (fichaAberta = null))}>Rolar iniciativa</button>
  {/if}
  {#if presenca && !presencaAberta}
    <button class="preparo sua-vez" onclick={abrirPresenca}>{jogador ? (jogador.presencas.length ? 'Fazer o teste de presença' : 'Ver o teste de presença') : mestre?.presencaAPedir ? 'Pedir teste de presença' : `Presença: ${presencaDoMestre?.linhas.filter((l) => l.total !== null).length} de ${presencaDoMestre?.linhas.length} rolaram`}</button>
  {/if}
  {#if jogador?.proximo && !sala.pausada && !jogador.semSinal && !jogador.reconectando}
    <div class="preparo sua-vez" role="status"><span>Você é o próximo</span></div>
  {/if}
  {#if chaveTestes && !testeAberto}
    <button class="preparo sua-vez" onclick={() => ((testeFechado = ''), sairDoPainel(), celular.current && (fichaAberta = null))}>{meusTestes.some((t) => t.rolar.length) ? 'Fazer o teste pedido' : 'Ver o teste'}</button>
  {/if}
  {#if investigacao && !investigacaoAberta && !barraDaVez}
    <button class="preparo sua-vez" onclick={() => ((investigacaoFechada = ''), sairDoPainel(), celular.current && (fichaAberta = null))}>{investigacao.agir.length ? 'Investigação: escolha o que fazer' : `Investigação, rodada ${investigacao.rodada}`}</button>
  {/if}
  {#if tensao && !tensaoAberta && !barraDaVez && !investigacaoAberta}
    <button class="preparo sua-vez" onclick={() => ((tensaoFechada = ''), sairDoPainel(), celular.current && (fichaAberta = null))}>{tensao.tipo === 'furtividade' ? 'Furtividade' : 'Perseguição'}{tensao.agir.length ? ': escolha o que fazer' : `, rodada ${tensao.rodada}`}</button>
  {/if}
  {#each doMestre as d (d.aba)}<button class="preparo sua-vez" onclick={() => abrirTestes(d.aba)}>{d.texto}</button>{/each}
  {#if jogador?.suaVez && !barraDaVez}
    <div role="status">
      <button class="preparo sua-vez" onclick={() => {
        vezFechada = ''
        sairDoPainel()
        if (daVez) tabuleiro?.acharToken(daVez)
      }} title="Atacar ou terminar a vez">É a sua vez!</button>
    </div>
  {/if}
  {#if mestre?.mostrada}
    <div class="preparo" role="status">
      {#if sala.imagens[mestre.mostrada] && !sala.mostradaVideo}<img src={sala.imagens[mestre.mostrada]} alt="" />{/if}
      <span>Todos estão vendo {sala.mostradaVideo ? 'este vídeo' : 'esta imagem'}.</span>
      <button onclick={() => mestre.mostrarATodos(null)}>Parar de mostrar</button>
    </div>
  {/if}
  {#if jogador?.mostrada && !jogador.vendoImagem}
    <button class="ver-imagem" onclick={() => (jogador.vendoImagem = true)}><Icone nome="imagem" /> Ver a imagem</button>
  {/if}
</div>

{#if jogador?.mostrada && jogador.vendoImagem}
  <div class="mostrada" role="dialog" aria-label="Imagem mostrada pelo mestre">
    {#if sala.imagens[jogador.mostrada] && sala.mostradaVideo}
      <!-- Sem som: o navegador só deixa tocar sozinho assim; o jogador liga nos controles. -->
      <!-- svelte-ignore a11y_media_has_caption -->
      <video src={sala.imagens[jogador.mostrada]} autoplay loop muted controls playsinline></video>
    {:else if sala.imagens[jogador.mostrada]}
      <img src={sala.imagens[jogador.mostrada]} alt="Mostrada pelo mestre" />
    {:else}
      <p>Recebendo {sala.mostradaVideo ? 'o vídeo' : 'a imagem'}…</p>
    {/if}
    <button onclick={() => (jogador.vendoImagem = false)}><Icone nome="fechar" /> Fechar</button>
  </div>
{/if}


{#if jogador && !painel && pinoDoJogador}
  <section class="painel cartao-mesa" aria-label="Anotação">
    <TopoCartao titulo={pinoDoJogador.titulo || 'Sem título'} fechar={sairDoPainel} />
    {#if pinoDoJogador.imagem && sala.imagens[pinoDoJogador.imagem]}<img class="foto-pino" src={sala.imagens[pinoDoJogador.imagem]} alt="" />{/if}
    {#if pinoDoJogador.texto}<Anotacao texto={pinoDoJogador.texto} pinos={sala.cena.pinos} abrir={(id) => ((pino = id), tabuleiro?.irPara(sala.cena.pinos.find((p) => p.id === id)!))} />{/if}
  </section>
{/if}

{#if jogador && painel === 'desenho' && sala.jogadoresDesenham}
  <section class="painel cartao-mesa" aria-label="Desenho">
    <TopoCartao titulo="Desenho" fechar={sairDoPainel} />
    <Cores {cor} usar={(c) => (cor = c)} />
    <button onclick={() => jogador.apagarMeusDesenhos()} disabled={!sala.cena.desenhos.some((d) => d.autor === jogador.nome)}>Apagar os meus</button>
  </section>
{/if}

<Atalhos aberto={atalhos} ferramentas={visiveis} mestre={!!mestre} fechar={() => (atalhos = false)} />

{#if fichaAberta}<FichaAoLado id={fichaAberta} pedida={abaPedida} noMapa={!!daFichaAberta} vendo={alcance?.ataque?.id} verAlcance={verAlcanceDaFicha} aliados={aliadosDaFicha} ajudar={ajudarDaFicha} {mestre} {campanha} fechar={() => (fichaAberta = null)} />{/if}

{#if painel === 'diario'}<PainelDiario {sala} {mestre} {jogador} {ajustarTeste} abrirQuadro={mestre || jogador?.caso ? () => (painel = 'caso') : undefined} verPista={(hash) => (mestre ? tentar('Não foi possível mostrar a imagem', () => mestre.mostrarATodos(hash)) : (pista = hash))} fechar={sairDoPainel} />{/if}
{#if painel === 'som' && (mestre || sala.sons.length || sala.video)}<PainelSom {mestre} fechar={sairDoPainel} {ocupado} {tentar} bind:volume />{/if}
{#if painel === 'caso'}
  <QuadroDoCaso bind:this={quadro} {mestre} {jogador} {ocupado} {tentar} fechar={sairDoPainel} ver={(hash) => (mestre ? tentar('Não foi possível abrir a imagem', async () => (await mestre.carregarImagens([hash]), (pista = hash))) : (pista = hash))} />
{/if}
{#if pista && !jogador?.vendoImagem && sala.imagens[pista]}
  <div class="mostrada" role="dialog" aria-label="Pista">
    <img src={sala.imagens[pista]} alt="Mostrada antes pelo mestre" />
    <button onclick={() => (pista = null)}><Icone nome="fechar" /> Fechar</button>
  </div>
{/if}
{#if mestre && painel === 'testes'}<PainelTestes {mestre} {selecionados} bind:aba={abaTestes} fechar={sairDoPainel} />{/if}
{#if painel === 'dados'}<PainelDados {sala} {mestre} fechar={sairDoPainel} />{/if}

{#if !mestre && sala.pausada}
  <div class="pausa" role="status"><p>O mestre pausou a mesa.</p></div>
{/if}

{#if !painel && !pinoDoJogador && doJogador && (!doJogador.objeto || doJogador.condicoes.length || doJogador.pv || podeMirar || podeVirar || minhaLuz || minhas.includes(doJogador.fichaId ?? '') || jogador?.figuras.includes(doJogador.id))}
  <section class="painel cartao-mesa" aria-label="Token selecionado">
    <TopoCartao titulo={doJogador.nome || 'Token sem nome'} fechar={sairDoPainel} />
    <AbasToken bind:aba={abaToken} quantas={doJogador.condicoes.length} />
    {#if abaToken === 'condicoes'}
      {#key doJogador.id}<CondicoesDoToken ativas={doJogador.condicoes} rodadas={(chave) => rodadasRestantes(sala.cena.iniciativa, doJogador, chave)} />{/key}
    {:else}
      {#if doJogador.pv && jogador?.pvs.includes(doJogador.id) && !jogador.semSinal}
        <label>
          PV, de {doJogador.pv.max}
          <input
            type="number"
            value={doJogador.pv.atual}
            onchange={(e) => {
              const n = e.currentTarget.valueAsNumber
              if (Number.isInteger(n) && Math.abs(n) <= 9999) jogador.mudarPv(doJogador, n)
              else e.currentTarget.value = String(doJogador.pv!.atual)
            }}
          />
        </label>
        <DanoCura
          aplicar={(n) => {
            const { atual, temporarios } = somarVida(doJogador, n)
            jogador.mudarPv(doJogador, atual, temporarios)
          }}
        />
      {:else if doJogador.pv}<span>PV {doJogador.pv.atual} de {doJogador.pv.max}</span>{/if}
      {#if doJogador.temporarios}<span>E mais {doJogador.temporarios} PV temporários</span>{/if}
      {#if jogador}<EscolherDefesa {jogador} token={doJogador.id} />{/if}
      {#if jogador?.figuras.includes(doJogador.id)}
        <label class="trocar">
          <Icone nome="imagem" tamanho={16} /> Trocar imagem
          <input
            class="sr-only"
            type="file"
            accept="image/*"
            disabled={ocupado}
            onchange={(e) => {
              mandarFigura(doJogador.id, e.currentTarget.files?.[0])
              e.currentTarget.value = ''
            }}
          />
        </label>
      {/if}
      {#if minhaLuz}
        <button aria-pressed={doJogador.luz !== null} onclick={() => jogador!.acenderLuz(doJogador, doJogador.luz === null)}>{doJogador.luz === null ? 'Acender' : 'Apagar'}: {minhaLuz.nome}</button>
        {#if doJogador.luz !== null && temLado(minhaLuz)}<p>A luz aponta para onde você anda. Para virar parado, puxe a bolinha amarela no mapa.</p>{/if}
      {/if}
      {#if podeVirar}<VirarImagem virar={(eixo) => jogador!.virar(doJogador, eixo)} />{/if}
      {#if !doJogador.objeto}<AlcanceToken token={doJogador.id} visto={alcance} ver={(v) => (alcance = v)} alvos={alcancados} />{/if}
      {#if podeMirar}
        {@const mirando = sala.alvos.some((a) => a.quem === jogador?.nome && a.id === doJogador.id)}
        {@const foraDoAlcance = !!alcance && !!quemAtaca && !alcancados.includes(doJogador)}
        <button aria-pressed={mirando} disabled={foraDoAlcance && !mirando} onclick={() => jogador?.mirar(doJogador.id)}>{foraDoAlcance && !mirando ? 'Fora do alcance' : mirando ? 'Deixar de mirar' : 'Mirar'}</button>
      {/if}
      {#if doJogador.fichaId && minhas.includes(doJogador.fichaId)}
        {@const id = doJogador.fichaId}
        <button class="botao-primario" onclick={() => abrirFicha(id)}>Abrir a minha ficha</button>
      {/if}
    {/if}
  </section>
{/if}

{#if presencaAberta}
  {#if mestre?.presencaAPedir}
    <PedirPresenca {mestre} aviso={mestre.presencaAPedir} />
  {:else if mestre && presencaDoMestre}
    <ResultadoPresenca {mestre} pedido={presencaDoMestre} fechar={fecharPresenca} />
  {:else if jogador}
    <TestePresenca {jogador} fechar={fecharPresenca} />
  {/if}
{/if}
{#if jogador?.falhaPresenca}
  {#key jogador.falhaPresenca.vez}
    <FalhaPresenca perda={jogador.falhaPresenca.perda} sigla={jogador.falhaPresenca.sigla} fim={() => (jogador.falhaPresenca = null)} />
  {/key}
{/if}

{#if fichaPronta}{#key fichaPronta}<FichaPronta id={fichaPronta} {campanha} bind:falhou={fichaFalhou} />{/key}{/if}

{#if jogador && testeAberto}
  <MeuTeste {jogador} fechar={() => (testeFechado = chaveTestes)} />
{:else if jogador && investigacaoAberta}
  {#key chaveInvestigacao}<MinhaInvestigacao {jogador} fechar={() => (investigacaoFechada = chaveInvestigacao)} />{/key}
{:else if jogador && tensaoAberta}
  <MinhaTensao {jogador} fechar={() => (tensaoFechada = chaveTensao)} />
{/if}

{#if barraDaVez && daVez && jogador}
  {#key estaVez}
    <BarraDaVez {jogador} token={daVez} ficha={fichaDaVez} falhou={fichaFalhou} alvo={meuAlvo} {abrirFicha} fechar={() => (vezFechada = estaVez)} />
  {/key}
{/if}

{#if mestre && inimigoDaVez && cartaoDoInimigo}
  {@const token = inimigoDaVez}
  {#key vezDoInimigo}
    <VezDoInimigo {mestre} {token} ver={(t) => tabuleiro?.irPara(t)} abrir={() => (selecionados = [token.id])} terminar={(quantos) => faixa?.passar(1, undefined, quantos)} esperar={(como) => faixa?.passar(1, como)} fechar={() => (vezFechada = vezDoInimigo)} />
  {/key}
{/if}

{#if jogador && pedido && pedido !== pedidoFechado && nadaPorCima && !barraDaVez && !presencaAberta && !testeAberto && !investigacaoAberta && !tensaoAberta}
  <PedidoIniciativa {jogador} fechar={() => (pedidoFechado = pedido)} />
{/if}

{#if sala.cena.iniciativa?.ordem.length}
  <FaixaIniciativa bind:this={faixa} {sala} {mestre} abrirLista={() => abrir('iniciativa')} {ver} />
{/if}

{#snippet escrever(nome: string)}
  <button class="escrever" onclick={() => (bilhetePara = nome)} aria-label="Mandar bilhete para {nome}" title="Mandar um bilhete que só {nome} lê"><Icone nome="lapis" tamanho={14} /> Bilhete</button>
{/snippet}

{#if painel === 'pessoas'}
  <section class="painel cartao-mesa a-direita" aria-label="Quem está na mesa">
    <TopoCartao titulo="Quem está na mesa" fechar={sairDoPainel} />
    <ul class="quem">
      <li>
        Mestre
        {#if jogador}{@render escrever('Mestre')}{/if}
      </li>
      {#each sala.pessoas as nome, i (i)}
        <li>
          <span>{nome}{#if mestre?.semSinal.includes(nome)}{' '}<small>(sem sinal)</small>{/if}</span>
          {#if mestre}
            {@render escrever(nome)}
            <button class="escrever" onclick={() => tirarDaMesa(nome)} aria-label="Tirar {nome} da mesa" title="Tirar {nome} da mesa">Tirar</button>
          {/if}
        </li>
      {/each}
    </ul>
    {#if mestre && mestre.cenas.length > 1 && mestre.jogadoresConhecidos.length}
      <fieldset class="onde">
        <legend>Em que cena cada um está</legend>
        {#each mestre.jogadoresConhecidos as nome (nome)}
          <label>
            <span>{nome}{#if !sala.pessoas.includes(nome)}{' '}<small>(saiu)</small>{/if}</span>
            <select value={mestre.cenaDe(nome)} disabled={ocupado} onchange={(e) => mandarPara(nome, e.currentTarget.value)}>
              {#each mestre.cenas as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
            </select>
          </label>
        {/each}
        <p class="fraco">O personagem vai junto, com os PV de agora.</p>
      </fieldset>
    {/if}
    {#if bilhetePara}
      {@const para = bilhetePara}
      {#key para}
        <Bilhete
          para={jogador ? 'o mestre' : para}
          enviar={(texto) => (mestre ? mestre.mandarBilhete(para, texto) : jogador!.mandarBilhete(texto))}
          fechar={() => (bilhetePara = null)}
        />
      {/key}
    {/if}
    {#if !mestre && (sala.sons.length || sala.video) && celular.current}
      <label>Volume do som <input type="range" min="0" max="1" step="0.05" bind:value={volume} /></label>
    {/if}
    {#if mestre}
      <label>
        Os jogadores movem os tokens
        <select value={mestre.movimento} onchange={(e) => tentar('Não foi possível guardar', () => mestre.mudarMovimento(e.currentTarget.value as Movimento))}>
          <option value="livre">Quando quiserem</option>
          <option value="vez">Só na vez de cada um</option>
          <option value="parado">Agora não</option>
        </select>
      </label>
      {#if mestre.movimento === 'vez'}<p class="fraco">Vale enquanto a iniciativa estiver correndo.</p>{/if}
      <label class="opcao">
        <input type="checkbox" checked={mestre.animacoes} onchange={(e) => tentar('Não foi possível guardar', () => mestre.mudarAnimacoes(e.currentTarget.checked))} />
        Mapas animados se mexem para os jogadores
      </label>
      {#if !mestre.animacoes}<p class="fraco">Eles recebem só uma imagem parada, que gasta bem menos internet. Na sua tela o mapa continua se mexendo.</p>{/if}
    {:else if jogador}
      <label class="opcao">
        <input type="checkbox" checked={!jogador.semAnimacoes} disabled={!jogador.animacoes} onchange={(e) => mudarAnimacoes(e.currentTarget.checked)} />
        Mapas animados se mexem
      </label>
      <p class="fraco">{jogador.animacoes ? 'Desligue para gastar menos internet. Vale só neste aparelho.' : 'O mestre desligou as animações para todos.'}</p>
    {/if}
    <button class="tema-da-mesa" onclick={() => ((tema.escolhendo = true), (painel = null))}><Icone nome="paleta" tamanho={16} /> Tema do site</button>
    <button class="so-com-teclado" onclick={() => ((atalhos = true), (painel = null))}>Atalhos do teclado (?)</button>
    {#if trocarLink}
      <button onclick={novoLink} disabled={ocupado}>Gerar link novo</button>
    {/if}
  </section>
{/if}

{#if sala.rolagens.length}
  <ul class="rolagens" aria-live="polite" aria-label="Rolagens">
    {#each sala.rolagens as r (r.id)}
      <li class:critico={r.critico}><span>{r.nome}: {r.titulo}</span> <strong>{r.resultado}</strong></li>
    {/each}
  </ul>
{/if}

<style>
  .barra {
    position: absolute;
    z-index: 2;
    top: max(var(--space-3), env(safe-area-inset-top));
    display: flex;
    gap: var(--space-1);
    padding: var(--space-1);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .barra {
    border-bottom: 2px solid var(--destaque);
  }
  .tema-da-mesa {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .esquerda {
    left: var(--space-3);
  }
  .direita {
    right: var(--space-3);
  }
  /* O nome embaixo do ícone: dá para achar a ferramenta sem decorar o desenho. */
  .rotulado {
    flex-direction: column;
    gap: 2px;
    padding: 0 var(--space-2);
  }
  .rotulado span {
    font-size: 11px;
    line-height: 1;
  }
  .risco {
    width: 1px;
    margin: var(--space-1) 0;
    background: var(--borda);
  }
  .menu {
    position: absolute;
    top: calc(100% + var(--space-2));
    left: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: 300px;
    max-height: calc(100dvh - 90px);
    overflow-y: auto;
    padding: var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  @media (min-width: 1000px) {
    .menu {
      left: auto;
      right: 0;
      width: 260px;
    }
  }
  .menu > * + * {
    padding-top: var(--space-2);
    border-top: 1px solid var(--borda);
  }
  .grupo {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
    gap: var(--space-1);
  }
  .grupo .rotulado {
    gap: 6px;
    min-height: 56px;
  }
  .lista {
    display: flex;
    flex-direction: column;
  }
  .lista .botao {
    justify-content: flex-start;
  }
  .botao {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-width: 40px;
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--raio);
    color: var(--texto);
    text-decoration: none;
    white-space: nowrap;
  }
  .botao:not(.botao-primario) {
    background: transparent;
  }
  .tirar:not(:disabled) {
    color: var(--perigo);
  }
  .botao:not(.botao-primario):hover,
  .botao[aria-pressed='true'],
  .botao[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  .botao.atual,
  .botao[aria-expanded='true'] {
    color: var(--acento-2);
    background: var(--destaque-fundo);
  }
  .botao-primario {
    color: var(--sobre-destaque);
  }
  @media (pointer: coarse) {
    .so-com-teclado {
      display: none;
    }
  }
  .quem li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .onde {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    border: 0;
  }
  .onde legend {
    margin-bottom: var(--space-2);
    padding: 0;
    color: var(--texto-suave);
  }
  .onde label {
    display: grid;
    grid-template-columns: 1fr 1.4fr;
    align-items: center;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .onde select {
    width: 100%;
    min-width: 0;
  }
  .escrever {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
  }
  .a-direita {
    left: auto;
    right: var(--space-3);
    width: 280px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    overflow-wrap: anywhere;
  }
  .cartao-mesa input:not(.sr-only, [type='checkbox']) {
    width: 100%;
  }
  .comeco {
    position: absolute;
    top: 50%;
    left: 50%;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: max-content;
    max-width: calc(100% - 2 * var(--space-3));
    padding: var(--space-4);
    transform: translate(-50%, -50%);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    text-align: center;
  }
  .comeco p {
    margin: 0;
  }
  .apagado {
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  .comeco button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
  }
  .trocar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    cursor: pointer;
  }
  .trocar:focus-within {
    outline: 2px solid var(--destaque);
  }
  .sua-vez {
    min-height: 40px;
    color: inherit;
    border-color: var(--aviso);
    font-weight: 700;
  }
  .foto-pino {
    max-width: 100%;
    max-height: 40vh;
    object-fit: contain;
    border-radius: var(--raio);
  }
  .pausa {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: var(--bg);
    font-size: var(--texto-g);
  }
  .avisos {
    position: absolute;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    right: var(--space-3);
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-2);
    /* O espaço entre os avisos é do mapa. */
    pointer-events: none;
  }
  /* A ordem de iniciativa fica no alto: os avisos descem. */
  :global(body:has(.faixa)) .avisos {
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px + var(--altura-faixa));
  }
  /* Um painel aberto à direita ocuparia o lugar dos avisos. */
  @media (min-width: 701px) {
    .avisos.afastado {
      right: calc(280px + 2 * var(--space-3));
    }
  }
  .avisos > :global(:not(.dica)) {
    pointer-events: auto;
  }
  .preparo img {
    width: 40px;
    height: 40px;
    object-fit: cover;
    border-radius: var(--raio);
  }
  .ver-imagem {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    box-shadow: var(--sombra);
  }
  .mostrada {
    position: absolute;
    z-index: 3;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    padding: max(var(--space-3), env(safe-area-inset-top)) var(--space-3) max(var(--space-3), env(safe-area-inset-bottom));
    background: rgb(0 0 0 / 80%);
  }
  .mostrada :is(img, video) {
    flex: 0 1 auto;
    min-height: 0;
    max-width: 100%;
    object-fit: contain;
  }
  .mostrada button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .copia {
    flex-wrap: wrap;
    max-width: min(360px, calc(100vw - 2 * var(--space-3)));
  }
  .bilhete {
    flex-wrap: wrap;
    max-width: min(360px, calc(100vw - 2 * var(--space-3)));
    pointer-events: auto;
  }
  .bilhete :is(strong, p) {
    flex: 1 1 100%;
    margin: 0;
  }
  .bilhete p {
    max-height: 40vh;
    overflow-y: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .bilhete button {
    flex: 1;
  }
  .copia span {
    flex: 1 1 100%;
  }
  .dica {
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    color: var(--texto-suave);
    pointer-events: none;
  }
  .com-saida {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    max-width: min(420px, calc(100vw - 2 * var(--space-3)));
  }
  .com-saida p {
    margin: 0;
  }
  .com-saida button {
    flex: none;
    min-height: 40px;
    color: var(--texto);
    pointer-events: auto;
  }
  .preparo {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .rolagens {
    position: absolute;
    left: var(--space-3);
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    max-width: min(340px, calc(100vw - 2 * var(--space-3)));
    align-items: flex-start;
    pointer-events: none;
  }
  /* Com um cartão aberto à esquerda, as rolagens saem de baixo dele. */
  @media (min-width: 701px) {
    :global(body:has(.cartao-mesa:not(.a-direita))) .rolagens {
      left: 310px;
    }
  }
  /* No celular o cartão ocupa a parte de baixo: elas vão para o alto, senão ficariam atrás dele. */
  @media (max-width: 700px) {
    :global(body:has(.cartao-mesa)) .rolagens {
      top: calc(72px + var(--altura-faixa, 0px));
      bottom: auto;
    }
  }
  .rolagens li {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .rolagens span {
    color: var(--texto-suave);
  }
  .rolagens strong {
    font-size: var(--texto-g);
  }
  .rolagens .critico strong {
    color: var(--aviso);
  }
  /* Notebook pequeno e tablet: só os ícones, mais juntos. */
  @media (max-width: 1400px) {
    .barra > .rotulado {
      padding: 0 5px;
    }
    .direita .botao-primario span {
      display: none;
    }
  }
  @media (max-width: 1219px) {
    .barra > .rotulado:not(.atual) span {
      display: none;
    }
    .barra {
      gap: 0;
    }
  }
  @media (max-width: 700px) {
    .barra {
      box-shadow: none;
    }
    .barra > .botao {
      padding: 0 var(--space-2);
    }
    .barra > .atual {
      padding: 0 2px;
    }
    .atual span {
      font-size: 10px;
    }
  }
  @media (max-width: 430px) {
    .barra > .botao {
      min-width: 36px;
      padding: 0 2px;
    }
  }
  @media (max-width: 385px) {
    .cheia.de-jogador > .botao,
    .barra:not(.de-jogador) > .botao {
      min-width: 32px;
    }
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
</style>
