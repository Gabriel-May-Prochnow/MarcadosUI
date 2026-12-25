// Fichas da campanha na mesa do mestre, com e sem internet. Sem ela, o que ele muda fica guardado aqui,
// por cima do que veio da conta, e vai para a conta quando a internet volta.

import { waitForPendingWrites, doc, setDoc, type Firestore } from 'firebase/firestore'
import type { Rolagem } from '../armazenamento'
import { alterarFicha, registrarNoLog, type QuemSou } from '../campanhas'
import { gerarCodigo } from '../campanhaMapeamento'
import { LIMITE_LOG } from '../acesso'
import type { Agente } from '../esquema'
import { comInternet, ehFaltaDeInternet } from '../internet.svelte'
import { agenteParaDocumento, documentoParaAgente, imagensReferenciadas, PREFIXO_IMAGEM, type DocumentoFicha } from '../nuvemMapeamento'
import { aplicarMudancas, diferencas, juntarMudancas, type Mudanca } from './mudancas'
import { fichasGuardadas, guardarAEnviar, guardarFichas, lerAEnviar, type AEnviar, type FichaGuardada } from './semInternet'

/** Campos que só o dono muda, ou que a gravação refaz. */
const DE_CONTROLE = ['ownerId', 'campaignId', 'sharing', 'updatedAt']
const ESPERA_FILA = 10_000

/** O agente com a referência no lugar de cada imagem que não está aqui: ao gravar, nenhuma se perde. */
function lerDocumento(d: DocumentoFicha, imagens?: Map<string, string>): Promise<Agente> {
  return documentoParaAgente(d, new Map([...imagensReferenciadas(d.json)].map((h) => [h, imagens?.get(h) ?? PREFIXO_IMAGEM + h])))
}

export class Pendencias {
  private docs = new Map<string, DocumentoFicha>()
  private aEnviar: AEnviar = { fichas: {}, rolagens: [] }
  private lido: Promise<void>
  private gravacao: Promise<unknown> = Promise.resolve()

  constructor(
    private campanhaId: string,
    private aoFalhar: (e: unknown) => void,
  ) {
    this.lido = lerAEnviar(campanhaId).then((a) => void (this.aEnviar = a), aoFalhar)
  }

  tem(id: string): boolean {
    return !!this.aEnviar.fichas[id]
  }

  get vazio(): boolean {
    return !this.aEnviar.rolagens.length && !Object.keys(this.aEnviar.fichas).length
  }

  get lista(): FichaGuardada[] {
    return [...this.docs].map(([id, doc]) => ({ id, doc }))
  }

  /** As fichas como estavam da última vez que a conta respondeu, com o que foi mudado depois. */
  async guardadas(): Promise<FichaGuardada[]> {
    return this.usar(await fichasGuardadas(this.campanhaId))
  }

  /** Chegaram da conta: guarda a cópia e põe por cima o que ela ainda não sabe. */
  async receber(lista: FichaGuardada[]): Promise<FichaGuardada[]> {
    guardarFichas(this.campanhaId, lista).catch((e) => console.error('Falha ao guardar as fichas para usar sem internet', e))
    return this.usar(lista)
  }

  private async usar(lista: FichaGuardada[]) {
    await this.lido
    this.docs = new Map(
      lista.map(({ id, doc }) => {
        const p = this.aEnviar.fichas[id]
        if (!p) return [id, doc]
        const bruto = JSON.parse(doc.json)
        aplicarMudancas(bruto, p.mudancas)
        return [id, { ...doc, json: JSON.stringify(bruto) }]
      }),
    )
    return this.lista
  }

  /** Muda a ficha só aqui, por enquanto. Devolve false se ela não está neste aparelho. */
  mudar(id: string, alterar: (bruto: Record<string, any>) => void): boolean {
    const d = this.docs.get(id)
    if (!d) return false
    const antes = JSON.parse(d.json)
    const depois = structuredClone(antes)
    alterar(depois)
    this.juntar(id, diferencas(antes, depois), {}, new Date().toISOString())
    return true
  }

  /** O mesmo com a ficha inteira, vinda da ficha aberta ao lado do mapa. */
  async guardar(agente: Agente) {
    const d = this.docs.get(agente.id)
    if (!d) throw new Error('Esta ficha não está guardada neste aparelho.')
    const { doc: novo, imagens } = await agenteParaDocumento(agente)
    const antes = JSON.parse(JSON.stringify(await lerDocumento(d)))
    const mudancas = diferencas(antes, JSON.parse(novo.json)).filter((m) => !DE_CONTROLE.includes(m.caminho[0]))
    const conhecidas = imagensReferenciadas(d.json)
    this.juntar(agente.id, mudancas, Object.fromEntries([...imagens].filter(([h]) => !conhecidas.has(h))), agente.updatedAt)
  }

  private juntar(id: string, mudancas: Mudanca[], imagens: Record<string, string>, updatedAt: string) {
    const d = this.docs.get(id)!
    if (!mudancas.length) return
    const bruto = JSON.parse(d.json)
    aplicarMudancas(bruto, mudancas)
    bruto.updatedAt = updatedAt
    this.docs.set(id, { ...d, json: JSON.stringify(bruto), updatedAt })
    const antes = this.aEnviar.fichas[id]
    this.aEnviar.fichas[id] = { mudancas: juntarMudancas(antes?.mudancas ?? [], mudancas), imagens: { ...antes?.imagens, ...imagens } }
    this.gravar()
  }

  guardarRolagem(rolagem: Rolagem, quem: QuemSou, secreta: boolean, id = gerarCodigo(20)) {
    // O log da campanha guarda só as últimas: as mais antigas não precisam ir.
    this.aEnviar.rolagens = [...this.aEnviar.rolagens, { id, rolagem, quem, secreta }].slice(-LIMITE_LOG)
    this.gravar()
  }

  private gravar() {
    this.gravacao = guardarAEnviar(this.campanhaId, this.aEnviar).catch(this.aoFalhar)
  }

  agente(id: string, imagens?: Map<string, string>): Promise<Agente | undefined> {
    const d = this.docs.get(id)
    return d ? lerDocumento(d, imagens) : Promise.resolve(undefined)
  }

  private enviando: Promise<Envio> | null = null

  /** Manda tudo o que falta. Se a internet cair no meio, o resto continua guardado. */
  enviar(db: Firestore): Promise<Envio> {
    this.enviando ??= this.mandar(db).finally(() => (this.enviando = null))
    return this.enviando
  }

  private proxima() {
    const [id] = Object.keys(this.aEnviar.fichas)
    return id === undefined ? null : { id, ficha: this.aEnviar.fichas[id] }
  }

  private async mandar(db: Firestore): Promise<Envio> {
    await this.lido
    const envio: Envio = { fichas: [], recusadas: [] }
    if (this.vazio) return envio
    try {
      // O que já estava na fila do banco vai antes: é mais antigo.
      await comInternet(() => Promise.race([waitForPendingWrites(db), new Promise((ok) => setTimeout(ok, ESPERA_FILA))]))
      // Relê a cada volta: a ficha pode mudar de novo enquanto a anterior vai.
      for (let p = this.proxima(); p; p = this.proxima()) {
        const id = p.id
        try {
          for (const [hash, dados] of Object.entries(p.ficha.imagens)) await comInternet(() => setDoc(doc(db, 'agentes', id, 'imagens', hash), { dados }))
          await comInternet(() => alterarFicha(db, id, (bruto) => aplicarMudancas(bruto, p.ficha.mudancas)))
          if (!envio.fichas.includes(id)) envio.fichas.push(id)
        } catch (e) {
          if (ehFaltaDeInternet(e)) throw e
          console.error(`A conta recusou as mudanças da ficha ${id}`, e)
          envio.recusadas.push(id)
        }
        // Mudou de novo enquanto ia: as mudanças novas ainda precisam ir.
        if (this.aEnviar.fichas[id] === p.ficha) delete this.aEnviar.fichas[id]
        this.gravar()
      }
      for (const r of [...this.aEnviar.rolagens]) {
        try {
          await comInternet(() => registrarNoLog(db, this.campanhaId, r.rolagem, r.quem, r.secreta, r.id))
        } catch (e) {
          // Recusada = já tinha chegado.
          if (ehFaltaDeInternet(e)) throw e
        }
        this.aEnviar.rolagens = this.aEnviar.rolagens.filter((x) => x !== r)
        this.gravar()
      }
    } catch (e) {
      if (!ehFaltaDeInternet(e)) throw e
    }
    await this.gravacao
    return envio
  }
}

export interface Envio {
  fichas: string[]
  recusadas: string[]
}
