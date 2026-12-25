// Estado da mesa aberta. O navegador do mestre é o centro: guarda a cena, recebe os pedidos dos
// jogadores, confere e repassa a todos. O do jogador mostra o que o mestre manda.

import type { Firestore, Unsubscribe } from 'firebase/firestore'
import type { Rolagem } from '../armazenamento'
import { gerarCodigo } from '../campanhaMapeamento'
import { observarFichasDaCampanha, observarLog } from '../campanhas'
import { resumoEscudo } from '../escudo'
import { documentoParaAgente, type DocumentoFicha } from '../nuvemMapeamento'
import * as guarda from './armazenamentoMesa'
import {
  cenaParaJogador,
  cenaVazia,
  dentroDoMapa,
  imagensDaCena,
  LIMITE_TOKENS,
  lugarLivre,
  posicaoFinal,
  proximaCor,
  tamanhoGradeInicial,
  type Cena,
  type Token,
} from './cena'
import { Ligacao } from './conexao'
import { LADO_MAPA, LADO_TOKEN, prepararImagem } from './imagemMesa'
import { lerCopia, montarCopia } from './copia'
import {
  lerDoJogador,
  lerDoMestre,
  ReceptorImagens,
  resultadoCurto,
  type MensagemJogador,
  type MensagemMestre,
  type RolagemMesa,
} from './protocolo'
import * as sinal from './sinal'

export const LIMITE_PESSOAS = 30
const INTERVALO_MOVER = 50
const ESPERA_CONEXAO = 25_000
const TENTATIVAS = 3
const DURACAO_ROLAGEM = 9000

/** O que o tabuleiro usa, igual para mestre e jogador. */
export abstract class Sala {
  abstract readonly mestre: boolean
  cena = $state<Cena>(cenaVazia())
  /** Endereço local de cada imagem já disponível (hash → blob:). */
  imagens = $state<Record<string, string>>({})
  pessoas = $state<string[]>([])
  /** Rolagens que acabaram de sair, da mais antiga para a mais nova. */
  rolagens = $state.raw<(RolagemMesa & { id: number })[]>([])
  private ultimaRolagem = 0
  /** Token que está sendo arrastado aqui: mensagens de fora não mexem nele. */
  arrastando: string | null = null

  private ultimoEnvio = 0
  private envioPendente: ReturnType<typeof setTimeout> | undefined

  podeMover(token: Token): boolean {
    return this.mestre || token.jogadorMove
  }

  /** Move durante o arrasto; os outros recebem no máximo 20 posições por segundo. */
  arrastar(id: string, x: number, y: number) {
    const token = this.cena.tokens.find((t) => t.id === id)
    if (!token || !this.podeMover(token)) return
    this.arrastando = id
    Object.assign(token, dentroDoMapa(this.cena, x, y))
    if (this.envioPendente) return
    this.envioPendente = setTimeout(
      () => {
        this.envioPendente = undefined
        this.ultimoEnvio = Date.now()
        this.avisarMovimento(token)
      },
      Math.max(0, this.ultimoEnvio + INTERVALO_MOVER - Date.now()),
    )
  }

  /** `encaixar` troca, só desta vez, a escolha da grade (Shift ao soltar). */
  soltar(id: string, encaixar = this.cena.grade.encaixar) {
    this.arrastando = null
    clearTimeout(this.envioPendente)
    this.envioPendente = undefined
    const token = this.cena.tokens.find((t) => t.id === id)
    if (!token || !this.podeMover(token)) return
    Object.assign(token, posicaoFinal(this.cena, token, token.x, token.y, encaixar))
    this.avisarMovimento(token)
  }

  /** Anda um quadrado (setas do teclado). */
  passo(id: string, dx: number, dy: number) {
    const token = this.cena.tokens.find((t) => t.id === id)
    if (!token || !this.podeMover(token)) return
    const lado = this.cena.grade.tamanho
    Object.assign(token, posicaoFinal(this.cena, token, token.x + dx * lado, token.y + dy * lado))
    this.avisarMovimento(token)
  }

  protected abstract avisarMovimento(token: Token): void

  protected mostrarImagem(hash: string, blob: Blob) {
    if (!this.imagens[hash]) this.imagens[hash] = URL.createObjectURL(blob)
  }

  protected esquecerImagem(hash: string) {
    if (this.imagens[hash]) URL.revokeObjectURL(this.imagens[hash])
    delete this.imagens[hash]
  }

  /** Mostra a rolagem por alguns segundos. */
  protected mostrarRolagem(rolagem: RolagemMesa) {
    const id = ++this.ultimaRolagem
    this.rolagens = [...this.rolagens.slice(-3), { ...rolagem, id }]
    setTimeout(() => (this.rolagens = this.rolagens.filter((x) => x.id !== id)), DURACAO_ROLAGEM)
  }

  protected soltarImagens(manter: string[] = []) {
    for (const hash of Object.keys(this.imagens)) if (!manter.includes(hash)) this.esquecerImagem(hash)
  }

  abstract encerrar(): void
}

// ---------- Mestre ----------

interface Jogador {
  ligacao: Ligacao
  nome: string | null
}

/** Ficha da campanha, no que interessa à mesa. */
export interface FichaMesa {
  id: string
  nome: string
  foto: string
  pv: { atual: number; max: number }
}

export class SalaMestre extends Sala {
  readonly mestre = true
  /** A mesa foi aberta em outra aba ou aparelho, que passou a valer no lugar desta. */
  substituida = $state(false)
  cenas = $state<{ id: string; nome: string }[]>([])
  cenaId = $state('')
  biblioteca = $state<guarda.ItemBiblioteca[]>([])
  fichas = $state.raw<FichaMesa[]>([])
  /** Os jogadores veem os PV dos tokens; começa desligado. */
  mostrarPv = $state(false)
  aoErro: (titulo: string, e: unknown) => void = () => {}

  private sessao = gerarCodigo(16)
  private jogadores = new Map<string, Jogador>()
  private paradas: Unsubscribe[] = []
  private salvarDepois: ReturnType<typeof setTimeout> | undefined
  private enviarDepois: ReturnType<typeof setTimeout> | undefined
  private encerrada = false
  private salvas = new Map<string, guarda.CenaSalva>()

  constructor(
    private db: Firestore,
    readonly mesa: sinal.Mesa,
  ) {
    super()
  }

  async iniciar() {
    await this.lerCenas()
    this.biblioteca = await guarda.listarBiblioteca()
    if (this.encerrada) return
    await sinal.limparEntradas(this.db, this.mesa.id)
    await sinal.marcarAberta(this.db, this.mesa.id, this.sessao)
    if (this.encerrada) {
      await sinal.marcarAberta(this.db, this.mesa.id, null)
      return
    }
    const falhou = (e: unknown) => this.aoErro('A mesa perdeu a conexão', e)
    this.paradas.push(
      sinal.observarMesa(
        this.db,
        this.mesa.id,
        (m) => {
          if (m?.aberta === this.sessao || this.encerrada) return
          this.substituida = true
          this.desligar()
        },
        falhou,
      ),
      sinal.observarEntradas(this.db, this.mesa.id, this.sessao, (id, oferta) => this.receberJogador(id, oferta), falhou),
      observarFichasDaCampanha(this.db, this.mesa.campaignId, (lista) => this.receberFichas(lista), (e) =>
        console.error('Falha ao acompanhar as fichas na mesa', e),
      ),
      // Só as rolagens públicas: as secretas do mestre nunca vão para a mesa.
      observarLog(this.db, this.mesa.campaignId, false, false, ({ novas }) => novas.forEach((n) => this.receberRolagem(n)), (e) =>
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
    await this.mostrarCena(this.salvas.get(opcoes?.cenaId ?? '') ?? lista[0])
    this.listarNomes()
  }

  private cenaNova(nome: string, cena = cenaVazia()): guarda.CenaSalva {
    return { id: gerarCodigo(12), campanhaId: this.mesa.campaignId, nome: nome.trim().slice(0, 80), criadaEm: new Date().toISOString(), cena }
  }

  private listarNomes() {
    this.cenas = [...this.salvas.values()].map(({ id, nome }) => ({ id, nome }))
  }

  private async mostrarCena(c: guarda.CenaSalva) {
    const cena = structuredClone(c.cena)
    await this.carregarImagens(imagensDaCena(cena))
    this.arrastando = null
    this.cenaId = c.id
    this.cena = cena
    this.aplicarFichas()
    await this.salvarOpcoes()
  }

  private salvarOpcoes() {
    return guarda.salvarOpcoes({ campanhaId: this.mesa.campaignId, cenaId: this.cenaId, mostrarPv: this.mostrarPv })
  }

  /** Mostra ou esconde os PV para os jogadores, em todas as cenas da campanha. */
  async mudarMostrarPv(mostrar: boolean) {
    this.mostrarPv = mostrar
    this.enviarCena()
    await this.salvarOpcoes()
  }

  async carregarImagens(hashes: string[]) {
    for (const hash of hashes) {
      if (this.imagens[hash]) continue
      const img = await guarda.obterImagem(hash)
      if (img && !this.encerrada) this.mostrarImagem(hash, img.blob)
    }
  }

  /** Muda a cena que todos veem. */
  async trocarCena(id: string) {
    const destino = this.salvas.get(id)
    if (!destino || id === this.cenaId) return
    this.gravar()
    await this.mostrarCena(destino)
    this.enviarCena()
  }

  async criarCena(nome: string) {
    const nova = this.cenaNova(nome)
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

  async apagarCena(id: string) {
    if (this.salvas.size < 2) throw new Error('A mesa precisa de pelo menos uma cena.')
    if (id === this.cenaId) await this.trocarCena([...this.salvas.keys()].find((k) => k !== id)!)
    this.salvas.delete(id)
    await guarda.apagarCena(id)
    this.listarNomes()
  }

  /** Muda a cena: grava neste aparelho e manda a todos. */
  alterar(mudar: (cena: Cena) => void) {
    mudar(this.cena)
    this.agendarGravacao()
    this.enviarDepois ??= setTimeout(() => this.enviarCena(), 80)
  }

  private enviarCena() {
    clearTimeout(this.enviarDepois)
    this.enviarDepois = undefined
    this.repassar(this.mensagemCena())
  }

  private mensagemCena(): MensagemMestre {
    return { t: 'cena', cena: cenaParaJogador($state.snapshot(this.cena), this.mostrarPv) }
  }

  // ---------- Biblioteca ----------

  async guardarNaBiblioteca(arquivo: Blob, nome: string, tipo: 'mapa' | 'token'): Promise<guarda.ItemBiblioteca> {
    const { hash, blob, largura, altura } = await prepararImagem(arquivo, tipo === 'mapa' ? LADO_MAPA : LADO_TOKEN)
    const jaTem = this.biblioteca.find((b) => b.hash === hash)
    if (jaTem) {
      await this.carregarImagens([hash])
      return jaTem
    }
    const item = { hash, nome: nome.trim().slice(0, 80) || 'Sem nome', tipo, largura, altura }
    await guarda.salvarImagem({ ...item, blob })
    guarda.pedirPersistencia()
    this.mostrarImagem(hash, blob)
    this.biblioteca = await guarda.listarBiblioteca()
    return item
  }

  async apagarDaBiblioteca(hash: string) {
    this.gravar()
    await this.gravacao
    const cena = await guarda.cenaQueUsa(hash)
    if (cena) throw new Error(`Esta imagem está em uso em "${cena}". Tire de lá antes de apagar.`)
    await guarda.apagarImagem(hash)
    this.esquecerImagem(hash)
    this.biblioteca = await guarda.listarBiblioteca()
  }

  async usarMapa(item: guarda.ItemBiblioteca) {
    await this.carregarImagens([item.hash])
    this.alterar((c) => {
      if (c.mapa?.imagem === item.hash) return
      c.mapa = { imagem: item.hash, largura: item.largura, altura: item.altura }
      Object.assign(c.grade, { tamanho: tamanhoGradeInicial(item.largura, item.altura), x: 0, y: 0 })
      // Névoa e desenhos eram do mapa antigo; quem ficou fora do mapa novo volta para dentro.
      c.nevoa.areas = []
      c.desenhos = []
      for (const t of c.tokens) Object.assign(t, posicaoFinal(c, t, t.x, t.y))
    })
  }

  // ---------- Tokens ----------

  async adicionarToken(dados: { nome: string; imagem?: string; ficha?: FichaMesa }, x: number, y: number): Promise<string> {
    if (this.cena.tokens.length >= LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
    const id = gerarCodigo(12)
    if (dados.imagem) await this.carregarImagens([dados.imagem])
    this.alterar((c) => {
      const base: Omit<Token, 'x' | 'y'> = {
        id,
        nome: dados.nome.trim().slice(0, 60),
        imagem: dados.imagem ?? null,
        cor: proximaCor(c),
        tamanho: 1,
        formato: 'circulo',
        opacidade: 1,
        jogadorMove: true,
        oculto: false,
        fichaId: dados.ficha?.id ?? null,
        pv: dados.ficha ? { ...dados.ficha.pv } : null,
        pvVisivel: true,
      }
      c.tokens.push({ ...base, ...lugarLivre(c, base, x, y) })
    })
    return id
  }

  /** Token de uma ficha da campanha, com a foto dela (se der para ler) e os PV ao vivo. */
  async adicionarFicha(ficha: FichaMesa, x: number, y: number): Promise<string> {
    let imagem: string | undefined
    if (ficha.foto) {
      try {
        const blob = await (await fetch(ficha.foto)).blob()
        imagem = (await this.guardarNaBiblioteca(blob, ficha.nome, 'token')).hash
      } catch (e) {
        console.warn('Foto da ficha indisponível para o token', e)
      }
    }
    return this.adicionarToken({ nome: ficha.nome, imagem, ficha }, x, y)
  }

  /** Cópia ao lado, com o mesmo jeito. A ligação com a ficha não se repete: a cópia vira um token comum. */
  duplicarToken(id: string): string | null {
    const original = this.cena.tokens.find((t) => t.id === id)
    if (!original) return null
    if (this.cena.tokens.length >= LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
    const copia: Token = { ...$state.snapshot(original), id: gerarCodigo(12), fichaId: null }
    this.alterar((c) => c.tokens.push({ ...copia, ...lugarLivre(c, copia, original.x + c.grade.tamanho * Math.max(1, copia.tamanho), original.y) }))
    return copia.id
  }

  removerToken(id: string) {
    this.alterar((c) => {
      c.tokens = c.tokens.filter((t) => t.id !== id)
    })
  }

  private async receberFichas(lista: { id: string; doc: DocumentoFicha }[]) {
    const fichas: FichaMesa[] = []
    for (const { id, doc } of lista) {
      try {
        const agente = await documentoParaAgente(doc, new Map())
        const pv = resumoEscudo(agente).recursos.find((x) => x.chave === 'pv')!
        fichas.push({
          id,
          nome: agente.info.name || 'Agente sem nome',
          foto: agente.info.photoUrl,
          pv: { atual: Math.trunc(pv.atual), max: Math.max(1, Math.trunc(pv.max)) },
        })
      } catch (e) {
        console.error(`Ficha ${id} ilegível`, e)
      }
    }
    if (this.encerrada) return
    this.fichas = fichas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    if (this.aplicarFichas()) this.alterar(() => {})
  }

  /** Atualiza os PV dos tokens ligados a fichas. Devolve se algum mudou. */
  private aplicarFichas(): boolean {
    let mudou = false
    for (const t of this.cena.tokens) {
      const pv = t.fichaId ? this.fichas.find((f) => f.id === t.fichaId)?.pv : undefined
      if (!pv || (t.pv?.atual === pv.atual && t.pv.max === pv.max)) continue
      t.pv = { ...pv }
      mudou = true
    }
    return mudou
  }

  private receberRolagem(r: Rolagem) {
    const rolagem: RolagemMesa = {
      nome: r.characterName.slice(0, 200),
      titulo: r.label.slice(0, 200),
      resultado: resultadoCurto(r).slice(0, 80),
      critico: r.critical,
      tokens: r.sheetId ? this.cena.tokens.filter((t) => t.fichaId === r.sheetId && !t.oculto).map((t) => t.id).slice(0, 20) : [],
    }
    this.mostrarRolagem(rolagem)
    this.repassar({ t: 'rolagem', rolagem })
  }

  protected avisarMovimento(token: Token) {
    if (!token.oculto) this.repassar({ t: 'mover', id: token.id, x: token.x, y: token.y })
    this.agendarGravacao()
  }

  // ---------- Cópia de segurança ----------

  /** Arquivo com todas as cenas desta campanha e a biblioteca inteira. */
  async copiaDeSeguranca(): Promise<Blob> {
    this.gravar()
    await this.gravacao
    const imagens: guarda.ImagemSalva[] = []
    for (const item of this.biblioteca) {
      const img = await guarda.obterImagem(item.hash)
      if (img) imagens.push(img)
    }
    return montarCopia({ cenas: [...this.salvas.values()].map(({ nome, cena }) => ({ nome, cena })), imagens })
  }

  /** Acrescenta o que está na cópia; nada do que já existe é trocado. */
  async abrirCopia(arquivo: Blob): Promise<number> {
    const { cenas, imagens } = await lerCopia(arquivo)
    for (const img of imagens) if (!(await guarda.obterImagem(img.hash))) await guarda.salvarImagem(img)
    guarda.pedirPersistencia()
    for (const { nome, cena } of cenas) {
      const nova = this.cenaNova(nome, cena)
      await guarda.salvarCena(nova)
      this.salvas.set(nova.id, nova)
    }
    this.biblioteca = await guarda.listarBiblioteca()
    this.listarNomes()
    return cenas.length
  }

  // ---------- Gravação ----------

  private gravacao: Promise<void> = Promise.resolve()

  private agendarGravacao() {
    clearTimeout(this.salvarDepois)
    this.salvarDepois = setTimeout(() => this.gravar(), 400)
  }

  /** Grava já o que estiver pendente (ao trocar de cena ou sair da página). */
  gravar() {
    if (this.salvarDepois === undefined) return
    clearTimeout(this.salvarDepois)
    this.salvarDepois = undefined
    const salva = this.salvas.get(this.cenaId)
    if (!salva) return
    salva.cena = $state.snapshot(this.cena)
    this.gravacao = guarda
      .salvarCena(salva)
      .catch((e) => this.aoErro('Não foi possível salvar a mesa neste aparelho', e))
  }

  // ---------- Jogadores ----------

  private async receberJogador(entradaId: string, oferta: string) {
    if (this.jogadores.size >= LIMITE_PESSOAS) return
    const jogador: Jogador = {
      nome: null,
      ligacao: new Ligacao({
        limiteMensagem: 5_000,
        aoAbrir: () => clearTimeout(desistir),
        aoFechar: () => {
          clearTimeout(desistir)
          if (this.jogadores.delete(entradaId)) this.atualizarPessoas()
        },
        aoMensagem: (dado) => this.receber(jogador, lerDoJogador(dado)),
        aoPedacoImagem: () => {},
      }),
    }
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
      jogador.nome = m.nome
      jogador.ligacao.enviar(this.mensagemCena())
      this.atualizarPessoas()
    } else if (m.t === 'pedir') {
      if (!imagensDaCena(cenaParaJogador(this.cena, this.mostrarPv)).includes(m.imagem)) return
      const img = await guarda.obterImagem(m.imagem)
      if (img) jogador.ligacao.enviarImagem(m.imagem, img.blob)
    } else {
      const token = this.cena.tokens.find((t) => t.id === m.id)
      if (!token || token.oculto) return
      if (!token.jogadorMove || this.arrastando === token.id) {
        jogador.ligacao.enviar({ t: 'mover', id: token.id, x: token.x, y: token.y } satisfies MensagemMestre)
        return
      }
      Object.assign(token, dentroDoMapa(this.cena, m.x, m.y))
      this.repassar({ t: 'mover', id: token.id, x: token.x, y: token.y }, jogador)
      this.agendarGravacao()
    }
  }

  private repassar(m: MensagemMestre, menos?: Jogador) {
    for (const j of this.jogadores.values()) if (j !== menos && j.nome) j.ligacao.enviar(m)
  }

  private atualizarPessoas() {
    this.pessoas = [...this.jogadores.values()].flatMap((j) => (j.nome ? [j.nome] : []))
    this.repassar({ t: 'pessoas', nomes: $state.snapshot(this.pessoas) })
  }

  private desligar() {
    this.paradas.forEach((p) => p())
    this.paradas = []
    clearTimeout(this.enviarDepois)
    for (const j of [...this.jogadores.values()]) j.ligacao.fechar()
  }

  encerrar() {
    if (this.encerrada) return
    this.encerrada = true
    this.gravar()
    this.desligar()
    this.soltarImagens()
    if (!this.substituida) sinal.marcarAberta(this.db, this.mesa.id, null).catch(() => {})
  }
}

// ---------- Jogador ----------

export type SituacaoJogador = 'conectando' | 'aguardando' | 'conectado' | 'falhou' | 'inexistente'

export class SalaJogador extends Sala {
  readonly mestre = false
  situacao = $state<SituacaoJogador>('conectando')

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

  constructor(
    private db: Firestore,
    private mesaId: string,
    private nome: string,
  ) {
    super()
  }

  iniciar() {
    this.parar = sinal.observarMesa(
      this.db,
      this.mesaId,
      (m) => {
        const nova = m?.aberta ?? null
        const mudou = nova !== this.sessao
        this.sessao = nova
        if (!m || !nova) {
          this.cancelar()
          this.situacao = m ? 'aguardando' : 'inexistente'
        } else if (mudou) {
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
      this.iniciar()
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
    this.pedidas.clear()
    this.pessoas = []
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
        return
      }
      this.situacao = 'conectando'
      this.prazo = setTimeout(() => this.conectar(), 1500 * this.falhas)
    }
    const receptor = new ReceptorImagens((c, bytes) => {
      if (vale()) this.mostrarImagem(c.imagem, new Blob(bytes, { type: c.tipo }))
    })
    const ligacao = new Ligacao({
      limiteMensagem: 8_000_000,
      aoAbrir: () => {
        if (!vale()) return
        clearTimeout(this.prazo)
        this.pararResposta?.()
        this.pararResposta = undefined
        ligacao.enviar({ t: 'ola', nome: this.nome } satisfies MensagemJogador)
      },
      aoFechar: caiu,
      aoMensagem: (dado) => vale() && this.receber(lerDoMestre(dado)),
      aoPedacoImagem: (dado) => receptor.receber(dado),
    })
    this.ligacao = ligacao
    this.prazo = setTimeout(caiu, ESPERA_CONEXAO)
    try {
      const oferta = await ligacao.criarOferta()
      if (!vale() || !this.sessao) return
      const parar = await sinal.pedirEntrada(this.db, this.mesaId, this.sessao, oferta, (resposta) => {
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
    if (m.t === 'cena') {
      const meu = this.cena.tokens.find((t) => t.id === this.arrastando)
      const novo = meu && m.cena.tokens.find((t) => t.id === meu.id)
      if (novo) Object.assign(novo, { x: meu.x, y: meu.y })
      this.cena = m.cena
      this.situacao = 'conectado'
      this.falhas = 0
      const usadas = imagensDaCena(m.cena)
      this.soltarImagens(usadas)
      for (const h of this.pedidas) if (!usadas.includes(h)) this.pedidas.delete(h)
      for (const imagem of usadas) {
        if (this.imagens[imagem] || this.pedidas.has(imagem)) continue
        this.pedidas.add(imagem)
        this.ligacao?.enviar({ t: 'pedir', imagem } satisfies MensagemJogador)
      }
    } else if (m.t === 'mover') {
      const token = this.cena.tokens.find((t) => t.id === m.id)
      if (token && this.arrastando !== m.id) Object.assign(token, { x: m.x, y: m.y })
    } else if (m.t === 'rolagem') {
      this.mostrarRolagem(m.rolagem)
    } else {
      this.pessoas = m.nomes
    }
  }

  protected avisarMovimento(token: Token) {
    this.ligacao?.enviar({ t: 'mover', id: token.id, x: token.x, y: token.y } satisfies MensagemJogador)
  }

  encerrar() {
    if (this.encerrada) return
    this.encerrada = true
    this.parar?.()
    this.cancelar()
    this.soltarImagens()
  }
}
