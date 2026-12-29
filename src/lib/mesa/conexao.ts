// Conexão direta entre navegadores (WebRTC). O jogador faz a oferta e o mestre responde; os dois
// textos passam pelo Firestore uma vez (`sinal.ts`) e depois tudo vai direto. Três canais: mensagens,
// imagens e mapas animados, para o que demora não atrasar o movimento dos tokens nem as figuras.

import type { CabecalhoPedaco } from './pedacos'
import { Juntador, partir, TAMANHO_PEDACO, type Cabecalho } from './protocolo'

const CONFIGURACAO: RTCConfiguration = {
  // STUN só diz a cada navegador qual é o endereço dele na internet; nenhum dado da mesa passa aqui.
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
}
const ESPERA_ENDERECOS = 3000
/** Pouca coisa na fila: numa internet lenta, o que está nela não dá mais para cancelar nem passar na frente. */
const FILA_MAXIMA = 256 * 1024
/** Quanto da imagem fica na memória de cada vez. */
const FATIA = 1024 * 1024
/** Sem sinal do outro lado por este tempo, a ligação conta como perdida. Antes disso ela costuma voltar sozinha. */
const ESPERA_VOLTAR = 8000

/** Com a internet cheia, os movimentos passam na frente das imagens. O TypeScript ainda não conhece este campo. */
const prioridade = (priority: RTCPriorityType) => ({ priority }) as RTCDataChannelInit

interface Eventos {
  /** Maior mensagem aceita do outro lado, em letras. */
  limiteMensagem: number
  aoAbrir(): void
  aoFechar(): void
  /** O sinal do outro lado sumiu ou voltou, com a ligação ainda de pé. */
  aoMudarSinal(): void
  aoMensagem(texto: string): void
  aoPedacoImagem(dado: unknown): void
  aoPedacoMapa?(dado: unknown): void
}

export class Ligacao {
  private pc = new RTCPeerConnection(CONFIGURACAO)
  private dados: RTCDataChannel | null = null
  private imagens: RTCDataChannel | null = null
  /** Falta com quem ainda está numa versão mais antiga do site: tudo vai pelo de imagens. */
  private mapas: RTCDataChannel | null = null
  private filaMapas: Promise<void> = Promise.resolve()
  private avisarPronta!: () => void
  /** O canal de imagens pode abrir depois do de mensagens: a fila espera por ele. */
  private filaImagens = new Promise<void>((ok) => (this.avisarPronta = ok))
  private aberta = false
  private fechada = false
  /** Sem sinal do outro lado, à espera de ele voltar. */
  sumida = false
  private semSinal: ReturnType<typeof setTimeout> | undefined

  constructor(private eventos: Eventos) {
    this.pc.addEventListener('connectionstatechange', () => {
      const estado = this.pc.connectionState
      clearTimeout(this.semSinal)
      if (estado === 'failed' || estado === 'closed') this.fechar()
      else if (estado === 'disconnected') this.semSinal = setTimeout(() => this.fechar(), ESPERA_VOLTAR)
      if (this.fechada || this.sumida === (estado === 'disconnected')) return
      this.sumida = !this.sumida
      this.eventos.aoMudarSinal()
    })
    this.pc.addEventListener('datachannel', (e) => this.usarCanal(e.channel))
  }

  /** Jogador: abre os canais e devolve a oferta. */
  async criarOferta(): Promise<string> {
    this.usarCanal(this.pc.createDataChannel('dados', prioridade('high')))
    this.usarCanal(this.pc.createDataChannel('imagens', prioridade('low')))
    this.usarCanal(this.pc.createDataChannel('mapas', prioridade('very-low')))
    await this.pc.setLocalDescription(await this.pc.createOffer())
    return this.descricaoCompleta()
  }

  /** Mestre: recebe a oferta e devolve a resposta. */
  async responder(oferta: string): Promise<string> {
    await this.pc.setRemoteDescription({ type: 'offer', sdp: oferta })
    // Com o computador ocupado, a chave da ligação às vezes ainda não está pronta e o Chrome recusa. Sem
    // tentar de novo, o jogador esperaria quase meio minuto pela próxima tentativa dele.
    for (let vez = 1; ; vez++) {
      try {
        await this.pc.setLocalDescription(await this.pc.createAnswer())
        break
      } catch (e) {
        if (vez === 3 || this.fechada) throw e
        await new Promise((ok) => setTimeout(ok, 300))
      }
    }
    return this.descricaoCompleta()
  }

  async aceitar(resposta: string) {
    await this.pc.setRemoteDescription({ type: 'answer', sdp: resposta })
  }

  enviar(mensagem: unknown) {
    if (this.dados?.readyState !== 'open') return
    try {
      for (const parte of partir(JSON.stringify(mensagem))) this.dados.send(parte)
    } catch (e) {
      // Fila cheia: este lado parou de receber. Fecha só esta ligação, sem atrapalhar as outras.
      console.warn('Ligação da mesa sem resposta', e)
      this.fechar()
    }
  }

  /** Põe a imagem na fila (uma por vez), respeitando o ritmo da conexão. Para no meio se `precisa` disser que não. */
  enviarImagem(imagem: string, blob: Blob, mais: Pick<Cabecalho, 'doDado' | 'doQuadro' | 'previa' | 'versao' | 'desde'> = {}, precisa?: () => boolean) {
    const preparar = async (): Promise<[Cabecalho, Blob]> => [{ imagem, tipo: blob.type as Cabecalho['tipo'], tamanho: blob.size, ...mais }, blob.slice(mais.desde ?? 0)]
    const { mapas } = this
    if (mais.versao && mapas?.readyState === 'open') this.filaMapas = this.filaMapas.then(() => this.mandar(mapas, preparar, precisa))
    else this.enfileirar(preparar, precisa)
  }

  /** O mesmo com o que ainda vai ser preparado, só na vez dele; null = não precisa mais. */
  enfileirar(preparar: () => Promise<[Cabecalho | CabecalhoPedaco, Blob] | null>, precisa?: () => boolean) {
    this.filaImagens = this.filaImagens.then(() => this.mandar(this.imagens, preparar, precisa))
  }

  private async mandar(canal: RTCDataChannel | null, preparar: () => Promise<[Cabecalho | CabecalhoPedaco, Blob] | null>, precisa: () => boolean = () => true) {
    try {
      if (canal?.readyState !== 'open' || !precisa()) return
      const pronto = await preparar()
      if (!pronto || canal.readyState !== 'open') return
      const [cabecalho, blob] = pronto
      canal.send(JSON.stringify(cabecalho))
      for (let inicio = 0; inicio < blob.size; inicio += FATIA) {
        const bytes = await blob.slice(inicio, inicio + FATIA).arrayBuffer()
        for (let i = 0; i < bytes.byteLength; i += TAMANHO_PEDACO) {
          if (canal.bufferedAmount > FILA_MAXIMA) await this.esperarFila(canal)
          // O próximo cabeçalho faz o outro lado largar o que ficou pela metade.
          if (canal.readyState !== 'open' || !precisa()) return
          canal.send(bytes.slice(i, i + TAMANHO_PEDACO))
        }
      }
    } catch (e) {
      console.error('Falha ao enviar imagem da mesa', e)
    }
  }

  fechar() {
    if (this.fechada) return
    this.fechada = true
    clearTimeout(this.semSinal)
    this.pc.close()
    this.eventos.aoFechar()
  }

  private usarCanal(canal: RTCDataChannel) {
    canal.binaryType = 'arraybuffer'
    if (canal.label === 'dados' && !this.dados) {
      this.dados = canal
      const juntador = new Juntador(this.eventos.limiteMensagem, (texto) => this.eventos.aoMensagem(texto))
      canal.addEventListener('message', (e) => juntador.receber(e.data))
    } else if (canal.label === 'imagens' && !this.imagens) {
      this.imagens = canal
      canal.addEventListener('message', (e) => this.eventos.aoPedacoImagem(e.data))
    } else {
      // Sem o canal dos mapas a mesa continua: quem tem o site mais antigo o recusa.
      if (canal.label === 'mapas' && !this.mapas) {
        this.mapas = canal
        canal.addEventListener('message', (e) => this.eventos.aoPedacoMapa?.(e.data))
      } else canal.close()
      return
    }
    canal.addEventListener('open', () => this.conferirAberta())
    canal.addEventListener('close', () => this.fechar())
    this.conferirAberta()
  }

  private conferirAberta() {
    if (this.aberta || this.fechada) return
    if (this.dados?.readyState !== 'open' || this.imagens?.readyState !== 'open') return
    this.aberta = true
    this.avisarPronta()
    this.eventos.aoAbrir()
  }

  private esperarFila(canal: RTCDataChannel): Promise<void> {
    return new Promise((ok) => {
      const seguir = () => {
        canal.removeEventListener('bufferedamountlow', seguir)
        canal.removeEventListener('close', seguir)
        ok()
      }
      canal.bufferedAmountLowThreshold = FILA_MAXIMA / 2
      canal.addEventListener('bufferedamountlow', seguir)
      canal.addEventListener('close', seguir)
    })
  }

  /** Espera os endereços de rede para mandar tudo de uma vez (uma gravação só no Firestore). */
  private async descricaoCompleta(): Promise<string> {
    if (this.pc.iceGatheringState !== 'complete') {
      await new Promise<void>((ok) => {
        const fim = setTimeout(ok, ESPERA_ENDERECOS)
        this.pc.addEventListener('icegatheringstatechange', () => {
          if (this.pc.iceGatheringState !== 'complete') return
          clearTimeout(fim)
          ok()
        })
      })
    }
    return this.pc.localDescription!.sdp
  }
}
