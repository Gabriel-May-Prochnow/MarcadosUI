// Estado da mesa aberta. O navegador do mestre é o centro: guarda a cena, recebe os pedidos dos
// jogadores, confere e repassa a todos. O do jogador mostra o que o mestre manda.

import type { Firestore, Unsubscribe } from 'firebase/firestore'
import { gerarCodigo } from '../campanhaMapeamento'
import * as guarda from './armazenamentoMesa'
import {
  cenaVazia,
  dentroDoMapa,
  imagensDaCena,
  LIMITE_TOKENS,
  posicaoFinal,
  proximaCor,
  tamanhoGradeInicial,
  type Cena,
  type Token,
} from './cena'
import { Ligacao } from './conexao'
import { LADO_MAPA, LADO_TOKEN, prepararImagem } from './imagemMesa'
import { lerDoJogador, lerDoMestre, ReceptorImagens, type MensagemJogador, type MensagemMestre } from './protocolo'
import * as sinal from './sinal'

export const LIMITE_PESSOAS = 30
const INTERVALO_MOVER = 50
const ESPERA_CONEXAO = 25_000
const TENTATIVAS = 3

/** O que o tabuleiro usa, igual para mestre e jogador. */
export abstract class Sala {
  abstract readonly mestre: boolean
  cena = $state<Cena>(cenaVazia())
  /** Endereço local de cada imagem já disponível (hash → blob:). */
  imagens = $state<Record<string, string>>({})
  pessoas = $state<string[]>([])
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

  soltar(id: string) {
    this.arrastando = null
    clearTimeout(this.envioPendente)
    this.envioPendente = undefined
    const token = this.cena.tokens.find((t) => t.id === id)
    if (!token || !this.podeMover(token)) return
    Object.assign(token, posicaoFinal(this.cena, token, token.x, token.y))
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

  protected soltarImagens(manter: string[] = []) {
    for (const [hash, url] of Object.entries(this.imagens)) {
      if (manter.includes(hash)) continue
      URL.revokeObjectURL(url)
      delete this.imagens[hash]
    }
  }

  abstract encerrar(): void
}

// ---------- Mestre ----------

interface Jogador {
  ligacao: Ligacao
  nome: string | null
}

export class SalaMestre extends Sala {
  readonly mestre = true
  /** A mesa foi aberta em outra aba ou aparelho, que passou a valer no lugar desta. */
  substituida = $state(false)
  aoErro: (titulo: string, e: unknown) => void = () => {}

  private sessao = gerarCodigo(16)
  private jogadores = new Map<string, Jogador>()
  private paradas: Unsubscribe[] = []
  private salvarDepois: ReturnType<typeof setTimeout> | undefined
  private enviarDepois: ReturnType<typeof setTimeout> | undefined
  private encerrada = false

  constructor(
    private db: Firestore,
    readonly mesa: sinal.Mesa,
  ) {
    super()
  }

  async iniciar() {
    this.cena = await guarda.carregarCena(this.mesa.campaignId)
    for (const hash of imagensDaCena(this.cena)) {
      const blob = await guarda.obterImagem(hash)
      if (blob) this.mostrarImagem(hash, blob)
    }
    guarda.limparImagensSoltas().catch((e) => console.error('Falha ao limpar imagens da mesa', e))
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
    )
  }

  /** Muda a cena: grava neste aparelho e manda a todos. */
  alterar(mudar: (cena: Cena) => void) {
    mudar(this.cena)
    this.agendarGravacao()
    this.enviarDepois ??= setTimeout(() => {
      this.enviarDepois = undefined
      this.repassar({ t: 'cena', cena: $state.snapshot(this.cena) })
    }, 80)
  }

  async usarMapa(arquivo: Blob) {
    const img = await prepararImagem(arquivo, LADO_MAPA)
    await this.guardarImagem(img.hash, img.blob)
    this.alterar((c) => {
      c.mapa = { imagem: img.hash, largura: img.largura, altura: img.altura }
      c.grade.tamanho = tamanhoGradeInicial(img.largura, img.altura)
      // Quem ficou fora do mapa novo volta para dentro.
      for (const t of c.tokens) Object.assign(t, posicaoFinal(c, t, t.x, t.y))
    })
  }

  async adicionarToken(nome: string, x: number, y: number, arquivo?: Blob): Promise<string> {
    if (this.cena.tokens.length >= LIMITE_TOKENS) throw new Error(`A mesa aceita até ${LIMITE_TOKENS} tokens.`)
    let imagem: string | null = null
    if (arquivo) {
      const img = await prepararImagem(arquivo, LADO_TOKEN)
      await this.guardarImagem(img.hash, img.blob)
      imagem = img.hash
    }
    const id = gerarCodigo(12)
    this.alterar((c) => {
      const base = { id, nome: nome.trim().slice(0, 60), imagem, cor: proximaCor(c), tamanho: 1, jogadorMove: true }
      c.tokens.push({ ...base, ...posicaoFinal(c, base, x, y) })
    })
    return id
  }

  removerToken(id: string) {
    this.alterar((c) => {
      c.tokens = c.tokens.filter((t) => t.id !== id)
    })
  }

  protected avisarMovimento(token: Token) {
    this.repassar({ t: 'mover', id: token.id, x: token.x, y: token.y })
    this.agendarGravacao()
  }

  private async guardarImagem(hash: string, blob: Blob) {
    await guarda.salvarImagem(hash, blob)
    guarda.pedirPersistencia()
    this.mostrarImagem(hash, blob)
  }

  private agendarGravacao() {
    clearTimeout(this.salvarDepois)
    this.salvarDepois = setTimeout(() => this.gravar(), 400)
  }

  /** Grava já o que estiver pendente (ao sair da página). */
  gravar() {
    if (this.salvarDepois === undefined) return
    clearTimeout(this.salvarDepois)
    this.salvarDepois = undefined
    guarda
      .salvarCena(this.mesa.campaignId, $state.snapshot(this.cena))
      .catch((e) => this.aoErro('Não foi possível salvar a mesa neste aparelho', e))
  }

  // ---------- Jogadores ----------

  private async receberJogador(entradaId: string, oferta: string) {
    if (this.jogadores.size >= LIMITE_PESSOAS) return
    const jogador: Jogador = {
      nome: null,
      ligacao: new Ligacao({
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
      jogador.ligacao.enviar({ t: 'cena', cena: $state.snapshot(this.cena) } satisfies MensagemMestre)
      this.atualizarPessoas()
    } else if (m.t === 'pedir') {
      if (!imagensDaCena(this.cena).includes(m.imagem)) return
      const blob = await guarda.obterImagem(m.imagem)
      if (blob) jogador.ligacao.enviarImagem(m.imagem, blob)
    } else {
      const token = this.cena.tokens.find((t) => t.id === m.id)
      if (!token) return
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
