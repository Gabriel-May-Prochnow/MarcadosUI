// As músicas da mesa, no aparelho do mestre: que lista toca em cada cena com jogadores, quando passa para a
// próxima e o tema de cada personagem. Quem fala com os jogadores é a sala (`CasaDasMusicas`).

import { resumir } from './imagemMesa'
import { lerYouTube } from '../youtube'
import { aoMudarPedido, depoisDe, FOLGA_VIDEO, pontoDoVideo, LETRAS_LISTA, LIMITE_LISTAS, listaPedida, ordemDaVolta, SEGUNDOS_SUAVE, SEGUNDOS_TEMA_CRITICO, type ListaMusica, type Tocando } from './musica'

export interface SomDaMusica {
  hash: string
  n: number
  repetir: boolean
  volume: number
  comecou: number
  papel: 'musica' | 'tema'
}

export interface VideoDaMesa {
  video: string
  lista: string
  n: number
  indice: number
  segundos: number
  tocando: boolean
  /** Quando estava em `segundos`, no relógio deste aparelho. */
  comecou: number
  volume: number
}

export interface CasaDasMusicas {
  /** As cenas em que há jogadores, e a que o mestre ouve. */
  cenas(): { noAr: string[]; ouvida: string }
  combate(cena: string): boolean
  daCena(cena: string): string | undefined
  /** Segundos; undefined = o som não está mais na biblioteca. */
  duracao(hash: string): number | undefined
  numero(): number
  /** Deixa o som pronto para tocar aqui. */
  carregar(hash: string): Promise<void>
  mostrar(hash: string, blob: Blob): void
  /** O trecho do tema desta ficha, lido da conta. */
  lerTema(ficha: string): Promise<Blob | null>
  /** Mudou o que se ouve: todos precisam saber. */
  avisar(): void
  salvar(): void
  salvarListas(listas: ListaMusica[]): void
  falhou(titulo: string, e: unknown): void
}

/** Faixa de duração desconhecida: passa adiante depois disto, se o navegador não avisar que acabou. */
const SEM_DURACAO = 15 * 60

export class Musicas {
  listas = $state.raw<ListaMusica[]>([])
  /** Lista que toca no combate, em todas as cenas da campanha. */
  doCombate = $state('')
  volume = $state(0.6)
  /** O tema toca sozinho quando o personagem tem um acerto crítico. */
  temaNoCritico = $state(false)
  tocando = $state.raw<Record<string, Tocando>>({})
  tema = $state.raw<(SomDaMusica & { ficha: string }) | null>(null)

  /** O que cada cena pediu da última vez: só uma mudança troca a música. */
  private pedidas = new Map<string, string | null>()
  private relogios = new Map<string, ReturnType<typeof setTimeout>>()
  private relogioTema: ReturnType<typeof setTimeout> | undefined
  private temas = new Map<string, Blob>()
  private fechada = false

  constructor(private casa: CasaDasMusicas) {}

  private lista = (id: string) => this.listas.find((l) => l.id === id)
  /** Só as que ainda estão na biblioteca. */
  faixasDe = (l: ListaMusica) => l.faixas.filter((h) => this.casa.duracao(h) !== undefined)
  serve = (id: string) => {
    const l = this.lista(id)
    return !!l && (!!l.youtube || l.faixas.some((h) => this.casa.duracao(h) !== undefined))
  }

  /** A lista que o mestre está ouvindo. */
  get daqui(): Tocando | undefined {
    return this.tocando[this.casa.cenas().ouvida]
  }

  // ---------- O que se ouve ----------

  sons(cena: string): SomDaMusica[] {
    const t = this.tocando[cena]
    const daLista: SomDaMusica[] = t && !t.video ? [{ hash: t.ordem[t.posicao], n: t.n, repetir: this.sozinhaNaLista(t), volume: this.volume, comecou: t.comecou, papel: 'musica' }] : []
    if (!this.tema) return daLista
    const { ficha: _, ...tema } = this.tema
    return [...daLista, tema]
  }

  /** O vídeo do YouTube que toca nesta cena. */
  video(cena: string): VideoDaMesa | null {
    const t = this.tocando[cena]
    const link = t?.video && this.lista(t.lista)?.youtube
    const youtube = link ? lerYouTube(link) : null
    return youtube && { ...youtube, ...t!.video!, n: t!.n, comecou: t!.comecou, volume: this.volume }
  }

  /** O vídeo na tela do mestre é quem manda: onde ele está, pausado ou não, vale para todos. */
  noticiaDoVideo(n: number, { indice, segundos, tocando }: { indice: number; segundos: number; tocando: boolean }) {
    const cena = this.casa.cenas().ouvida
    const t = this.tocando[cena]
    if (!t?.video || t.n !== n) return
    const longe = Math.abs(pontoDoVideo({ ...t.video, comecou: t.comecou }, Date.now()) - segundos) > FOLGA_VIDEO
    if (indice === t.video.indice && tocando === t.video.tocando && !longe) return
    this.tocando = { ...this.tocando, [cena]: { ...t, comecou: Date.now(), video: { indice, segundos, tocando } } }
    this.casa.avisar()
  }

  /** A próxima faixa desta cena, para chegar aos jogadores antes de começar. */
  proxima(cena: string): string | undefined {
    const t = this.tocando[cena]
    return t && t.ordem[t.posicao + 1]
  }

  usa(hash: string): boolean {
    return this.tema?.hash === hash || Object.values(this.tocando).some((t) => t.ordem.includes(hash))
  }

  arquivoDoTema = (hash: string) => this.temas.get(hash)

  /** Sem outra para vir depois: repete, e o relógio não precisa trocar nada. */
  private sozinhaNaLista = (t: Tocando) => t.ordem.length < 2

  // ---------- Cena e combate ----------

  /** Chamar sempre que a cena dos jogadores, o combate ou as escolhas mudarem. Barato quando nada mudou. */
  conferir() {
    if (this.fechada) return
    const { noAr } = this.casa.cenas()
    const sairam = Object.keys(this.tocando).filter((c) => !noAr.includes(c))
    let mudou = false
    for (const cena of noAr) {
      const pedida = listaPedida({ combate: this.casa.combate(cena), daCena: this.casa.daCena(cena), doCombate: this.doCombate }, this.serve)
      const nova = !this.pedidas.has(cena)
      if (!nova && this.pedidas.get(cena) === pedida) continue
      this.pedidas.set(cena, pedida)
      // O grupo mudou de mapa: a música do anterior segue tocando se este pede a mesma, ou se o mestre a pôs à mão.
      const deAntes = nova && !this.tocando[cena] ? sairam.find((c) => this.tocando[c].lista === pedida || !this.tocando[c].sozinha) : undefined
      if (deAntes) {
        this.tocando = { ...this.tocando, [cena]: this.tocando[deAntes] }
        this.marcar(cena)
        mudou = true
      }
      const fazer = aoMudarPedido(this.tocando[cena], pedida)
      if (fazer === 'tocar') void this.tocar(pedida!, { cena, sozinha: true })
      else if (fazer === 'parar') this.parar(cena)
    }
    for (const cena of [...this.pedidas.keys()]) if (!noAr.includes(cena)) this.pedidas.delete(cena)
    if (sairam.length) {
      this.tocando = Object.fromEntries(Object.entries(this.tocando).filter(([c]) => noAr.includes(c)))
      for (const c of sairam) this.desmarcar(c)
      mudou = true
    }
    if (mudou) this.casa.avisar()
  }

  // ---------- Tocar ----------

  async tocar(id: string, { cena = this.casa.cenas().ouvida, sozinha = false, faixa }: { cena?: string; sozinha?: boolean; faixa?: string } = {}) {
    const lista = this.lista(id)
    if (lista?.youtube) return this.comecar(cena, { lista: id, ordem: [], posicao: 0, sozinha, video: { indice: 0, segundos: 0, tocando: true } })
    const faixas = lista && this.faixasDe(lista)
    if (!lista || !faixas?.length) return
    const ordem = ordemDaVolta({ ...lista, faixas }, Math.random)
    if (faixa && lista.misturar) ordem.splice(0, ordem.length, faixa, ...ordem.filter((h) => h !== faixa))
    await this.comecar(cena, { lista: id, ordem, posicao: faixa ? Math.max(0, ordem.indexOf(faixa)) : 0, sozinha })
  }

  private pedidos = new Map<string, number>()

  private async comecar(cena: string, t: Pick<Tocando, 'lista' | 'ordem' | 'posicao' | 'sozinha' | 'video'>) {
    // Ler o arquivo demora um pouco: se nesse tempo a música mudar de novo, vale a última.
    const vez = (this.pedidos.get(cena) ?? 0) + 1
    this.pedidos.set(cena, vez)
    try {
      if (!t.video) await this.casa.carregar(t.ordem[t.posicao])
    } catch (e) {
      return this.casa.falhou('Não foi possível tocar a música', e)
    }
    if (this.fechada || this.pedidos.get(cena) !== vez || !this.casa.cenas().noAr.includes(cena)) return
    this.tocando = { ...this.tocando, [cena]: { ...t, n: this.casa.numero(), comecou: Date.now() } }
    this.marcar(cena)
    this.casa.avisar()
  }

  async avancar(cena = this.casa.cenas().ouvida) {
    const t = this.tocando[cena]
    const lista = t && this.lista(t.lista)
    if (!t || !lista || t.video) return
    const faixas = this.faixasDe(lista)
    if (!faixas.length) return this.parar(cena)
    await this.comecar(cena, { ...t, ...depoisDe(t, { ...lista, faixas }, Math.random) })
  }

  parar(cena = this.casa.cenas().ouvida) {
    this.pedidos.set(cena, (this.pedidos.get(cena) ?? 0) + 1)
    if (!this.tocando[cena]) return
    const { [cena]: _, ...resto } = this.tocando
    this.tocando = resto
    this.desmarcar(cena)
    this.casa.avisar()
  }

  mudarVolume(volume: number) {
    this.volume = volume
    this.casa.avisar()
    this.casa.salvar()
  }

  /** O navegador do mestre chegou ao fim do som. */
  acabou(n: number) {
    if (this.tema?.n === n) return this.pararTema()
    const cena = Object.keys(this.tocando).find((c) => this.tocando[c].n === n)
    if (cena) void this.avancar(cena)
  }

  /** A troca é pelo relógio: a outra metade do grupo dividido ouve o que o mestre não está ouvindo. */
  private marcar(cena: string) {
    this.desmarcar(cena)
    const t = this.tocando[cena]
    if (this.sozinhaNaLista(t)) return
    const dura = this.casa.duracao(t.ordem[t.posicao]) || SEM_DURACAO
    const falta = t.comecou + Math.max(1, dura - (dura > SEGUNDOS_SUAVE * 3 ? SEGUNDOS_SUAVE : 0)) * 1000 - Date.now()
    this.relogios.set(cena, setTimeout(() => void this.avancar(cena), Math.max(0, falta)))
  }

  private desmarcar(cena: string) {
    clearTimeout(this.relogios.get(cena))
    this.relogios.delete(cena)
  }

  // ---------- Listas ----------

  mudarListas(listas: ListaMusica[]) {
    this.listas = listas.slice(0, LIMITE_LISTAS)
    this.casa.salvarListas(this.listas)
    for (const [cena, t] of Object.entries(this.tocando)) if (!this.serve(t.lista)) this.parar(cena)
    this.conferir()
  }

  criar(id: string, nome: string, youtube?: string) {
    if (this.listas.length >= LIMITE_LISTAS) throw new Error(`Dá para guardar até ${LIMITE_LISTAS} listas.`)
    this.mudarListas([...this.listas, { id, nome: nome.trim().slice(0, LETRAS_LISTA) || 'Lista', faixas: [], misturar: false, ...(youtube ? { youtube } : {}) }])
  }

  mudar(id: string, muda: Partial<Omit<ListaMusica, 'id'>>) {
    this.mudarListas(this.listas.map((l) => (l.id === id ? { ...l, ...muda } : l)))
  }

  apagar(id: string) {
    this.mudarListas(this.listas.filter((l) => l.id !== id))
  }

  /** O som saiu da biblioteca. */
  tirarSom(hash: string) {
    if (this.listas.some((l) => l.faixas.includes(hash))) this.mudarListas(this.listas.map((l) => ({ ...l, faixas: l.faixas.filter((h) => h !== hash) })))
    for (const [cena, t] of Object.entries(this.tocando)) if (t.ordem[t.posicao] === hash) void this.avancar(cena)
  }

  escolherDoCombate(id: string) {
    this.doCombate = id
    this.casa.salvar()
    this.conferir()
  }

  mudarTemaNoCritico(sim: boolean) {
    this.temaNoCritico = sim
    this.casa.salvar()
  }

  // ---------- Tema dos personagens ----------

  /** `curto`: só o começo, no acerto crítico. */
  async tocarTema(ficha: string, curto = false) {
    try {
      const blob = await this.casa.lerTema(ficha)
      if (this.fechada) return
      if (!blob) throw new Error('A música desta ficha não foi encontrada.')
      const hash = await resumir(blob)
      this.temas.set(hash, blob)
      this.casa.mostrar(hash, blob)
      clearTimeout(this.relogioTema)
      this.tema = { ficha, hash, n: this.casa.numero(), repetir: false, volume: Math.min(1, this.volume + 0.2), comecou: Date.now(), papel: 'tema' }
      if (curto) this.relogioTema = setTimeout(() => this.pararTema(), SEGUNDOS_TEMA_CRITICO * 1000)
      this.casa.avisar()
    } catch (e) {
      // No crítico ninguém pediu nada: a mesa segue sem o tema.
      if (curto) console.warn('Tema do personagem indisponível', e)
      else this.casa.falhou('Não foi possível tocar o tema', e)
    }
  }

  pararTema() {
    clearTimeout(this.relogioTema)
    if (!this.tema) return
    this.tema = null
    this.casa.avisar()
  }

  fechar() {
    this.fechada = true
    clearTimeout(this.relogioTema)
    for (const c of [...this.relogios.keys()]) this.desmarcar(c)
  }
}
