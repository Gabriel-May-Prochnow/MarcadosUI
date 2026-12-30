// O que o mestre conduz além do mapa: testes pedidos, cena de investigação, contadores e o quadro do caso.
// As contas ficam em `testes.ts`, `investigacao.ts`, `contadores.ts` e `casos.ts`; aqui, o estado e quem pode o quê.
// Fica no navegador do mestre, nas opções da campanha; o jogador recebe só a parte dele.

import { gerarCodigo } from '../campanhaMapeamento'
import type { Rolagem } from '../armazenamento'
import { nomePericia, PERICIAS } from '../regras'
import { casoParaJogadores, casoSchema, LIMITE_CASOS, mudarCaso, novoCaso, type Caso, type MudancaQuadro } from './casos'
import type { Cena, TesteMesa } from './cena'
import { contadorSchema, LIMITE_CONTADORES, paraJogadores, type Contador } from './contadores'
import { bonusDaAcao, DT_AJUDAR, devolverAcao, LETRAS_COMO, maisUmaAcao, nomeDaAcao, novaInvestigacao, pedirAcao, podeAgir, proximaRodada, resolverAcao, rodadasDisponiveis, acabou, type AcaoInvestigacao, type Investigacao } from './investigacao'
import type { MensagemMestre } from './protocolo'
import { fimDoTeste, passou, periciasDoTeste, placar, podeRolar, semFicha, tituloDoTeste, type PedidoTeste } from './testes'
import { CenaTensa, type Tensao } from './tensao.svelte'
import type { TestePreparado } from './testesPreparados'

export interface PericiaDaFicha extends TesteMesa {
  treinada: boolean
}

export interface FichaDoJogo {
  id: string
  nome: string
  dono: string | null
  forca: number
  pericias: Record<string, PericiaDaFicha>
  /** Habilidades que mudam a perseguição e a furtividade (`JEITOS`, em `perseguicao.ts`). */
  jeitos: string[]
}

/** Um teste rolado pela ficha, na tela de todos ou só na do mestre. */
export interface RolagemDoJogo {
  ficha: string
  pericia: string
  dados: number
  bonus: number
  rotulo: string
  secreta: boolean
}

/** O que esta parte usa da sala do mestre. */
export interface SalaDoJogo {
  fichas: FichaDoJogo[]
  cena: Pick<Cena, 'tokens'>
  /** Esta pessoa joga com esta ficha? */
  jogaCom: (jogador: { nome: string | null; uid?: string }, ficha: string) => boolean
  /** `junto` acontece quando os dados param. */
  rolarFicha: (r: RolagemDoJogo, junto: (total: number, natural: number) => void) => void
  /** Falso = a ficha não deixa o mestre mudar. */
  perder: (ficha: string, oque: 'pv' | 'mental', n: number) => Promise<boolean>
  /** Mudou: grava e manda a cada jogador a parte dele. */
  mudou: (quadro: boolean) => void
}

/** O que fica guardado nas opções da campanha. */
export interface JogoGuardado {
  testes?: PedidoTeste[]
  investigacao?: Investigacao | null
  tensao?: Tensao | null
  contadores?: Contador[]
  casos?: Caso[]
  casoAtual?: string
  quadroLivre?: boolean
}

const LIMITE_TESTES = 5
const FEITOS_ENVIADOS = 30

type MensagemJogo = Extract<MensagemMestre, { t: 'jogo' }>

export class JogoMestre {
  testes = $state<PedidoTeste[]>([])
  investigacao = $state<Investigacao | null>(null)
  contadores = $state.raw<Contador[]>([])
  casos = $state.raw<Caso[]>([])
  casoAtual = $state('')
  /** Os jogadores também mexem no quadro. */
  quadroLivre = $state(true)
  readonly caso = $derived(this.casos.find((c) => c.id === this.casoAtual) ?? null)
  /** Teste (ou ação) e ficha com os dados ainda rolando. */
  rolando = $state.raw<string[]>([])
  /** Rolagem feita na própria ficha depois de pedir a ação, à espera de o mestre usar. */
  naFicha = $state.raw<Record<string, { total: number; natural: number }>>({})

  /** Perseguição ou furtividade. */
  readonly tensao: CenaTensa

  constructor(private sala: SalaDoJogo) {
    this.tensao = new CenaTensa(sala)
  }

  abrir(g: JogoGuardado) {
    this.testes = g.testes ?? []
    this.investigacao = g.investigacao ?? null
    this.tensao.atual = g.tensao ?? null
    this.contadores = (g.contadores ?? []).filter((c) => contadorSchema.safeParse(c).success)
    this.casos = (g.casos ?? []).flatMap((c) => casoSchema.safeParse(c).data ?? [])
    this.casoAtual = g.casoAtual ?? ''
    this.quadroLivre = g.quadroLivre ?? true
  }

  guardar(): JogoGuardado {
    return { testes: $state.snapshot(this.testes) as PedidoTeste[], investigacao: $state.snapshot(this.investigacao) as Investigacao | null, tensao: $state.snapshot(this.tensao.atual) as Tensao | null, contadores: this.contadores, casos: this.casos, casoAtual: this.casoAtual, quadroLivre: this.quadroLivre }
  }

  private ficha = (id: string) => this.sala.fichas.find((f) => f.id === id)

  private rolar(chave: string, r: Omit<RolagemDoJogo, 'dados' | 'bonus'> & { ajuste?: number; mais?: number }, junto: (total: number, natural: number) => void) {
    const p = this.ficha(r.ficha)?.pericias[r.pericia]
    if (!p || this.rolando.includes(chave)) return
    this.rolando = [...this.rolando, chave]
    this.sala.rolarFicha({ ficha: r.ficha, pericia: r.pericia, rotulo: r.rotulo, secreta: r.secreta, dados: p.dados + (r.ajuste ?? 0), bonus: p.bonus + (r.mais ?? 0) }, (total, natural) => {
      this.rolando = this.rolando.filter((c) => c !== chave)
      junto(total, natural)
    })
  }

  // ---------- Testes pedidos ----------

  /** Quem entra, se o mestre não escolher: os personagens à vista nesta cena, ou todos. */
  participantes(): string[] {
    const aqui = this.sala.fichas.filter((f) => this.sala.cena.tokens.some((t) => t.fichaId === f.id && !t.oculto))
    return (aqui.length ? aqui : this.sala.fichas).map((f) => f.id)
  }

  /** Pede o que estava pronto nas anotações. */
  pedirPreparado(t: TestePreparado) {
    const p = { ...t, fichas: this.participantes() }
    if (t.segredo) this.rolarEmSegredo(p)
    else this.pedirTeste(p)
  }

  /** Um teste pronto que já está correndo. */
  readonly correndo = (t: TestePreparado) => this.testes.some((p) => (['motivo', 'pericia', 'dt', 'ajuste', 'sucessos', 'segredo'] as const).every((c) => p[c] === t[c]))

  pedirTeste(p: Pick<PedidoTeste, 'motivo' | 'pericia' | 'dt' | 'verDt' | 'ajuste' | 'sucessos'> & { fichas: string[] }, segredo = false) {
    const { fichas, ...resto } = p
    const quem = this.sala.fichas.filter((f) => fichas.includes(f.id)).map((f) => ({ ficha: f.id, nome: f.nome.slice(0, 60) }))
    if (!quem.length || (p.sucessos !== null && p.dt === null)) return
    this.testes = [...this.testes, { ...resto, segredo, id: gerarCodigo(12), quem, jogadas: [] }].slice(-LIMITE_TESTES)
    this.sala.mudou(false)
  }

  /** O mestre rola por todos sem ninguém saber. */
  rolarEmSegredo(p: Pick<PedidoTeste, 'motivo' | 'pericia' | 'dt' | 'ajuste'> & { fichas: string[] }) {
    if (!p.pericia) return
    this.pedirTeste({ ...p, verDt: false, sucessos: null }, true)
    const pedido = this.testes.at(-1)
    if (!pedido?.segredo) return
    for (const q of pedido.quem) this.jogarTeste(pedido.id, q.ficha, p.pericia)
  }

  jogarTeste(id: string, ficha: string, pericia: string) {
    const p = this.testes.find((t) => t.id === id)
    if (!p || !podeRolar(p, ficha) || !periciasDoTeste(p).includes(pericia)) return
    this.rolar(`${id} ${ficha}`, { ficha, pericia, ajuste: p.ajuste, secreta: p.segredo, rotulo: p.motivo ? `${p.motivo} (${nomePericia(pericia)})` : nomePericia(pericia) }, (total, natural) => this.anotarJogada(id, ficha, pericia, total, natural))
  }

  private anotarJogada(id: string, ficha: string, pericia: string, total: number, natural: number) {
    const p = this.testes.find((t) => t.id === id)
    if (!p || !podeRolar(p, ficha)) return
    p.jogadas.push({ ficha, pericia, total, passou: passou(total, natural, p.dt) })
    this.sala.mudou(false)
  }

  /** Fecha o pedido, mesmo que falte alguém. */
  encerrarTeste(id: string) {
    this.testes = this.testes.filter((t) => t.id !== id)
    this.sala.mudou(false)
  }

  dispensar(id: string, ficha: string) {
    const p = this.testes.find((t) => t.id === id)
    if (!p) return
    const novo = semFicha(p, ficha)
    if (!novo.quem.length) return this.encerrarTeste(id)
    Object.assign(p, novo)
    this.sala.mudou(false)
  }

  /** Perícia rolada na própria ficha (com Perito, por exemplo): vale no teste pedido ou na ação que espera. */
  receberRolagem(r: Pick<Rolagem, 'kind' | 'sheetId' | 'label' | 'total' | 'dice'>) {
    if (r.kind !== 'skill') return
    const pericia = PERICIAS.find((p) => r.label === p.nome || r.label.startsWith(`${p.nome} `))?.chave
    if (!pericia) return
    const natural = r.dice.find((d) => d.kept && d.sides === 20)?.value ?? 0
    const teste = this.testes.find((t) => !this.rolando.includes(`${t.id} ${r.sheetId}`) && podeRolar(t, r.sheetId) && periciasDoTeste(t).includes(pericia))
    if (teste) return this.anotarJogada(teste.id, r.sheetId, pericia, r.total, natural)
    const acao = this.investigacao?.pedidos.find((p) => p.ficha === r.sheetId && p.pericia === pericia)
    if (acao) this.naFicha = { ...this.naFicha, [acao.id]: { total: r.total + bonusDaAcao(this.investigacao!, acao), natural } }
  }

  // ---------- Investigação ----------

  private mudarInvestigacao(mudar: (i: Investigacao) => void) {
    if (!this.investigacao) return
    mudar(this.investigacao)
    this.sala.mudou(false)
  }

  comecarInvestigacao(d: { nome: string; evento: string; rodadas: number; tresFalhas: boolean; fichas: string[] }) {
    const quem = this.sala.fichas.filter((f) => d.fichas.includes(f.id)).map((f) => ({ ficha: f.id, nome: f.nome.slice(0, 60) }))
    if (!quem.length) return
    this.naFicha = {}
    this.investigacao = novaInvestigacao({ id: gerarCodigo(12), nome: d.nome.trim().slice(0, 80), evento: d.evento.trim().slice(0, 300), rodadas: d.rodadas, tresFalhas: d.tresFalhas, quem })
    this.sala.mudou(false)
  }

  acabarInvestigacao() {
    this.investigacao = null
    this.sala.mudou(false)
  }

  /** Do jogador ou do mestre, por quem não está na mesa. */
  pedirAcao(a: Omit<AcaoInvestigacao, 'id' | 'nome'>) {
    const i = this.investigacao
    const nome = i?.quem.find((q) => q.ficha === a.ficha)?.nome
    if (!i || !nome || (a.pericia && !PERICIAS.some((p) => p.chave === a.pericia))) return
    this.mudarInvestigacao((i) => pedirAcao(i, { ...a, como: a.como.trim().slice(0, LETRAS_COMO), id: gerarCodigo(12), nome }))
  }

  devolverAcao = (id: string) => this.mudarInvestigacao((i) => devolverAcao(i, id))
  maisUmaAcao = (ficha: string) => this.mudarInvestigacao((i) => maisUmaAcao(i, ficha))
  proximaRodada = () => this.mudarInvestigacao(proximaRodada)
  mudarRodadas = (rodadas: number) => this.mudarInvestigacao((i) => (i.rodadas = Math.max(1, Math.min(20, rodadas))))

  /** Resolve a ação contra esta DT: rola, ou usa o que a pessoa já rolou na ficha. Sem DT, a ação se gasta sem teste. */
  resolverAcao(id: string, dt: number | null) {
    const i = this.investigacao
    const a = i?.pedidos.find((p) => p.id === id)
    if (!i || !a || this.rolando.includes(id)) return
    const resolver = (total: number | null, natural = 0) => {
      const { [id]: _, ...resto } = this.naFicha
      this.naFicha = resto
      // Enquanto os dados rolavam, a cena pode ter acabado.
      if (this.investigacao?.id === i.id) this.mudarInvestigacao((i) => resolverAcao(i, id, { total, passou: total === null ? null : passou(total, natural, a.tipo === 'ajudar' ? DT_AJUDAR : dt) }))
    }
    if (dt === null || !a.pericia) return resolver(null)
    const pronta = this.naFicha[id]
    if (pronta) return resolver(pronta.total, pronta.natural)
    this.rolar(id, { ficha: a.ficha, pericia: a.pericia, mais: bonusDaAcao(i, a), secreta: false, rotulo: `${nomeDaAcao(a.tipo)} (${nomePericia(a.pericia)})` }, resolver)
  }

  // ---------- Contadores ----------

  mudarContadores(lista: Contador[]) {
    this.contadores = lista.slice(0, LIMITE_CONTADORES)
    this.sala.mudou(false)
  }

  // ---------- Quadro do caso ----------

  criarCaso(nome: string) {
    if (this.casos.length >= LIMITE_CASOS) return
    const novo = novoCaso(gerarCodigo(12), nome)
    this.casos = [...this.casos, novo]
    this.abrirCaso(novo.id)
  }

  /** O quadro que os jogadores veem. */
  abrirCaso(id: string) {
    this.casoAtual = id
    this.sala.mudou(true)
  }

  /** Imagens que os jogadores já viram no quadro ou mandaram para ele: só estas eles podem usar em outro cartão. */
  private conhecidas = new Set<string>()
  liberarImagem = (hash: string) => void this.conhecidas.add(hash)
  /** A mudança de um jogador usa uma imagem que ele não mandou nem viu? */
  readonly imagemDeFora = (m: MudancaQuadro) => ('imagem' in m && m.imagem && !this.temImagem(m.imagem) && !this.conhecidas.has(m.imagem) ? m.imagem : null)

  private trocarCaso(novo: Caso) {
    // O que saiu do quadro ainda pode voltar com Desfazer.
    for (const k of this.caso?.cartoes ?? []) if (k.imagem && !k.oculto) this.conhecidas.add(k.imagem)
    this.casos = this.casos.map((c) => (c.id === novo.id ? novo : c))
    this.sala.mudou(true)
  }

  renomearCaso = (nome: string) => this.caso && nome.trim() && this.trocarCaso({ ...this.caso, nome: nome.trim().slice(0, 80) })

  apagarCaso() {
    this.casos = this.casos.filter((c) => c.id !== this.casoAtual)
    this.casoAtual = this.casos.at(-1)?.id ?? ''
    this.sala.mudou(true)
  }

  mudarQuadroLivre(livre: boolean) {
    this.quadroLivre = livre
    this.sala.mudou(false)
  }

  /** Devolve falso se a mudança não vale. */
  mudarQuadro(m: MudancaQuadro, quem: string | null = null): boolean {
    const novo = this.caso && mudarCaso(this.caso, m, quem)
    if (novo) this.trocarCaso(novo)
    return !!novo
  }

  /** Os quadros de uma cópia de segurança entram ao lado dos que já existem; o que já está aqui não muda. */
  juntarCasos(casos: Caso[]) {
    const novos = casos.filter((c) => !this.casos.some((d) => d.id === c.id))
    this.casos = [...this.casos, ...novos].slice(0, LIMITE_CASOS)
    this.casoAtual ||= this.casos[0]?.id ?? ''
    this.sala.mudou(true)
  }

  /** Imagens que os jogadores podem pedir. */
  readonly temImagem = (hash: string) => !!this.caso?.cartoes.some((k) => !k.oculto && k.imagem === hash)

  // ---------- Para os jogadores ----------

  paraJogador(jogador: { nome: string | null; uid?: string }): MensagemJogo {
    const minhas = (lista: { ficha: string }[]) => lista.map((q) => q.ficha).filter((f) => this.sala.jogaCom(jogador, f))
    const i = this.investigacao
    const doTeste = this.testes.filter((t) => !t.segredo).map((t) => ({
      id: t.id,
      titulo: tituloDoTeste(t),
      dt: t.verDt ? t.dt : null,
      ajuste: t.ajuste,
      sucessos: t.sucessos,
      // A conta só existe no teste em grupo.
      feitos: t.sucessos === null ? 0 : placar(t).sucessos,
      falhas: t.sucessos === null ? 0 : placar(t).falhas,
      fim: fimDoTeste(t),
      pericias: periciasDoTeste(t),
      rolar: minhas(t.quem).filter((f) => podeRolar(t, f)),
      minhas: minhas(t.quem),
      jogadas: t.jogadas.slice(-FEITOS_ENVIADOS).map((j) => ({ ficha: j.ficha, nome: t.quem.find((q) => q.ficha === j.ficha)?.nome ?? '', pericia: j.pericia, total: j.total, passou: t.verDt || t.sucessos !== null ? j.passou : null })),
    }))
    const usadas = [...new Set([...doTeste.flatMap((t) => t.rolar), ...(i ? minhas(i.quem) : []), ...minhas(this.tensao.atual?.quem ?? [])])]
    return {
      t: 'jogo',
      testes: doTeste,
      investigacao: i && {
        id: i.id,
        nome: i.nome,
        rodada: i.rodada,
        rodadas: rodadasDisponiveis(i),
        acabou: acabou(i),
        quem: i.quem.map((q) => ({ ...q, acoes: i.acoes[q.ficha] ?? 0, espera: i.pedidos.some((p) => p.ficha === q.ficha), bonus: bonusDaAcao(i, { ficha: q.ficha, tipo: 'procurar' }) })),
        agir: minhas(i.quem).filter((f) => podeAgir(i, f)),
        minhas: minhas(i.quem),
        pedidos: i.pedidos.filter((p) => this.sala.jogaCom(jogador, p.ficha)).map(({ id, ficha, tipo, pericia }) => ({ id, ficha, tipo, pericia })),
        feitos: i.feitos.slice(-FEITOS_ENVIADOS).map(({ id, nome, tipo, pericia, como, rodada, total, passou }) => ({ id, nome, tipo, pericia, como, rodada, total, passou })),
      },
      fichas: usadas.flatMap((id) => {
        const f = this.ficha(id)
        return f ? [{ id, nome: f.nome.slice(0, 60), pericias: Object.entries(f.pericias).map(([chave, p]) => ({ chave, dados: p.dados, bonus: p.bonus, treinada: p.treinada })) }] : []
      }),
      tensao: this.tensao.paraJogador(minhas),
      contadores: paraJogadores(this.contadores, Date.now()),
      quadroLivre: this.quadroLivre,
    }
  }

  casoParaJogadores = (): Caso | null => this.caso && casoParaJogadores(this.caso)
}
