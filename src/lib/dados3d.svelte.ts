// Dados 3D: preferências deste aparelho e a porta de entrada para jogá-los. O resultado já vem sorteado;
// os dados só o mostram. Desligados, nada deles é baixado e o resultado aparece na hora. O som (som.ts)
// toca nos dois casos, com o material dos dados de quem rolou.

import { lanceDe, type Animacao, type Critico, type Lance } from './dados3d/criticos'
import {
  animacaoDe,
  arquivosDaPele,
  ehDaPessoa,
  imagensDaPele,
  lerPreferencias,
  LIMITE_NOME,
  LIMITE_SALVOS,
  peleEscolhida,
  peleSemTrocas,
  SOM_DO_LANCE,
  sonsDaPele,
  timbreDe,
  type Escolha,
  type Pele,
  type Trocas,
} from './dados3d/peles'
import { AJUSTE_PADRAO, type Ajuste, type ModoDaImagem } from './dados3d/recorte'
import { pecasDe, type DadoJogado } from './dados3d/solidos'
import { abrirFoto, arquivoGuardado, fotoGuardada, guardarArquivo, manterArquivos, prepararRecorte, prepararSimbolo, prepararSomProprio, resumirBytes, SEGUNDOS_BATIDA, SEGUNDOS_LANCE, SEGUNDOS_SOM, tipoDoArquivo } from './dados3d/arquivos'
import { acordar, batidasSimples, tocar, tocarLance, type Batida } from './dados3d/som'
import { avisar, usarMostrador } from './estado.svelte'
import { tema } from './tema.svelte'

const CHAVE = 'ficha-op:dados3d'
/** Com a internet ruim, quanto o resultado espera pelos dados antes de aparecer sem eles. */
const ESPERA = 1500
/** Na mesa, quanto os dados levam para parar, em milissegundos. */
const ESPERA_DA_MESA = 2500
const AVISO_COM_BOTAO = 10_000
/** Para rolar de novo, a pessoa ainda espera o mestre dizer se passou. */
const tempoDo = (extra?: { depois?: unknown[] }) => (extra?.depois ? 20_000 : extra && AVISO_COM_BOTAO)

/** Sons e imagens de todos, na memória enquanto a página está aberta. */
const MAX_ARQUIVOS = 80

const baixar = () => import('./dados3d/palco3d')

/** Quem pediu para economizar internet ou para ter menos movimento começa com eles desligados. */
function ligadoPadrao(): boolean {
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return !rede?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches
}

function guardado(): string | null {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

/** A da margem da arma é uma só, e sai junto com a do 20 para quem não quer nenhuma. */
function animacaoDoLance(lance: Lance, pele: Pele): Animacao | 'nenhuma' {
  if (lance === 'falha') return animacaoDe(pele, 'falha')
  const doVinte = animacaoDe(pele, 'vitoria')
  return lance === 'critico' && doVinte !== 'nenhuma' ? 'critico' : doVinte
}

/** Onde entra um som da pessoa: nas batidas ou num dos lances do d20. */
export type OndeSom = 'som' | (typeof SOM_DO_LANCE)[Lance]

class EstadoDados3D {
  #p = $state(lerPreferencias(guardado(), ligadoPadrao()))
  /** Janela de escolha aberta. */
  escolhendo = $state(false)
  /** Rolagens (pela data) com os dados ainda rolando: o log espera para mostrá-las. */
  rolando = $state.raw<string[]>([])
  /** A aparência dos dados desta pessoa. */
  pele = $derived<Pele>(peleEscolhida(this.#p, tema.atual))

  get ligado() {
    return this.#p.ligado
  }
  get som() {
    return this.#p.som
  }
  get salvos() {
    return this.#p.salvos
  }
  /** O dado salvo em uso, se for um. */
  get salvo() {
    return this.#p.salvos.find((d) => d.id === this.#p.escolha)
  }
  get volume() {
    return this.#p.volume
  }
  get escolha() {
    return this.#p.escolha
  }
  get minha() {
    return this.#p.minha
  }

  ligar(sim: boolean) {
    this.#p.ligado = sim
    this.#guardar()
    if (sim) this.adiantar()
  }

  ligarSom(sim: boolean) {
    this.#p.som = sim
    this.#guardar()
    if (sim) this.ouvir()
  }

  mudarVolume(v: number) {
    this.#p.volume = Math.max(0.05, Math.min(1, v))
    this.#guardar()
  }

  /** Um dado só, para conhecer o som. */
  ouvir(pele: Pele = this.pele) {
    this.#tocar(batidasSimples(1), pele)
  }

  /** Só o som de um lance, para conhecer. */
  ouvirLance(lance: Lance) {
    this.#tocarLance(lance, this.pele, 0)
  }

  #tocarLance(lance: Lance, pele: Pele, espera: number) {
    if (!this.som || document.hidden) return
    const id = pele[SOM_DO_LANCE[lance]]
    const bytes = id && this.#arquivos.get(id)
    const animacao = animacaoDoLance(lance, pele)
    // O som da pessoa toca também sem animação.
    if (!bytes && animacao === 'nenhuma') return
    tocarLance(bytes ? { id, bytes } : (animacao as Animacao), espera, this.volume).catch((e) => console.warn('Som dos dados indisponível', e))
  }

  #tocar(batidas: Batida[], pele: Pele) {
    if (!this.som || document.hidden) return
    const bytes = pele.som && this.#arquivos.get(pele.som.id)
    tocar(batidas, timbreDe(pele), this.volume, bytes && { ...pele.som!, bytes }).catch((e) => console.warn('Som dos dados indisponível', e))
  }

  // Som e imagens próprios: os desta pessoa e os que chegaram pela mesa. Enquanto um não chega, vale o
  // som do material, e o dado aparece só com as cores.
  #arquivos = new Map<string, ArrayBuffer>()

  arquivo = (id: string) => this.#arquivos.get(id)
  /** O que falta para mostrar esta aparência aqui; o que está desligado não gasta internet. */
  faltam = (p: Pele) => [...(this.som ? sonsDaPele(p) : []), ...(this.ligado ? imagensDaPele(p) : [])].filter((id) => !this.#arquivos.has(id))

  /** Arquivo que veio de outra pessoa: só entra se for mesmo o que o nome diz e de um tipo que serve. */
  async receberArquivo(id: string, bytes: ArrayBuffer): Promise<boolean> {
    if (!tipoDoArquivo(bytes) || (await resumirBytes(bytes)) !== id) return false
    this.#arquivos.delete(id)
    this.#arquivos.set(id, bytes)
    const meus = this.#emUso()
    for (const velho of this.#arquivos.keys()) if (this.#arquivos.size > MAX_ARQUIVOS && !meus.includes(velho)) this.#arquivos.delete(velho)
    return true
  }

  /** Os desta pessoa, em todos os dados dela. */
  #emUso = () => [this.#p.minha, ...this.#p.salvos.map((d) => d.pele), ...Object.values(this.#p.trocas)].flatMap((p) => arquivosDaPele(p ?? {}))

  async #guardarArquivo(id: string, bytes: ArrayBuffer) {
    this.#arquivos.set(id, bytes)
    // Sem espaço ou em janela privada, vale até fechar a página.
    await guardarArquivo(id, bytes).catch((e) => console.warn('O arquivo dos dados não ficou guardado', e))
  }

  #limparArquivos() {
    const ids = this.#emUso()
    for (const id of Object.keys(this.#p.nomes)) if (!ids.includes(id)) delete this.#p.nomes[id]
    this.#guardar()
    manterArquivos(ids).catch(() => {})
  }

  async usarSom(onde: OndeSom, arquivo: File) {
    const { id, bytes, segundos } = await prepararSomProprio(arquivo, onde === 'som' ? SEGUNDOS_SOM : SEGUNDOS_LANCE)
    await this.#guardarArquivo(id, bytes)
    this.#p.nomes[id] = arquivo.name.replace(/\.[^.]+$/, '')
    if (onde === 'som') this.trocar('som', { id, uma: segundos > SEGUNDOS_BATIDA })
    else this.trocar(onde, id)
    this.#limparArquivos()
  }

  tirarSom(onde: OndeSom) {
    this.trocar(onde, undefined)
    this.#limparArquivos()
  }

  /** O arquivo em uso ali, com o nome dele. */
  somProprio(onde: OndeSom): { id: string; nome: string } | null {
    const id = onde === 'som' ? this.pele.som?.id : this.pele[onde]
    return id ? { id, nome: this.#p.nomes[id] ?? 'Som' } : null
  }

  /** Imagem no lugar de um número: a aparência em uso vira a personalizada, com ela. */
  async usarSimbolo(onde: 'um' | 'vinte', arquivo: File) {
    const { id, bytes } = await prepararSimbolo(arquivo)
    await this.#guardarArquivo(id, bytes)
    this.personalizar({ [onde]: id })
    this.#limparArquivos()
  }

  /** Imagem que cobre o dado, já com o recorte da pessoa. */
  async usarRecorte(foto: HTMLCanvasElement, ajuste: Ajuste, modo: ModoDaImagem) {
    const { id, bytes, guardar } = await prepararRecorte(foto, ajuste)
    await this.#guardarArquivo(id, bytes)
    // Sem a foto, dá para ajustar só o que já foi recortado.
    if (guardar) await guardarArquivo(`foto:${id}`, guardar).catch(() => {})
    this.personalizar({ imagem: { id, modo } })
    this.#limparArquivos()
  }

  /** A imagem em uso, para ajustar de novo; null = ela sumiu do aparelho. */
  async recorteEmUso(): Promise<{ foto: HTMLCanvasElement; ajuste: Ajuste } | null> {
    const id = this.pele.imagem?.id
    if (!id) return null
    const guardada = await fotoGuardada(id).catch(() => undefined)
    if (guardada) return { foto: await abrirFoto(new Blob([guardada.foto])), ajuste: guardada.ajuste }
    const bytes = this.#arquivos.get(id)
    return bytes ? { foto: await abrirFoto(new Blob([bytes])), ajuste: AJUSTE_PADRAO } : null
  }

  tirarImagem(onde: 'imagem' | 'um' | 'vinte') {
    this.personalizar({ [onde]: undefined })
    this.#limparArquivos()
  }

  tocarUmaVez(uma: boolean) {
    const { som } = this.pele
    if (som) this.trocar('som', { ...som, uma })
    this.ouvir()
  }

  /** Lê o que o dado em uso precisa ou, para mostrar todos, o que esta pessoa guardou; o que sumiu do aparelho fica de fora. */
  async lerMeus(todos = false): Promise<void> {
    await Promise.all(
      (todos ? this.#emUso() : arquivosDaPele(this.pele)).map(async (id) => {
        const bytes = this.#arquivos.get(id) ?? (await arquivoGuardado(id).catch(() => undefined))
        if (bytes) this.#arquivos.set(id, bytes)
      }),
    )
  }

  escolher(e: Escolha) {
    this.#p.escolha = e
    this.#guardar()
    this.lerMeus()
  }

  /** Muda o dado em uso; um pronto vira o personalizado, já com a mudança. */
  personalizar(mudar: Partial<Pele>) {
    const pele = { ...this.pele, ...mudar }
    const { salvo } = this
    if (salvo) salvo.pele = pele
    else {
      this.#p.minha = pele
      this.#p.escolha = 'minha'
    }
    this.#guardar()
  }

  /** Guarda o dado em uso, do jeito que está, com um nome, e passa a usá-lo. */
  salvarDado(nome: string) {
    if (!nome.trim() || this.#p.salvos.length >= LIMITE_SALVOS) return
    const id = `meu-${crypto.randomUUID()}` as const
    this.#p.salvos.push({ id, nome: nome.trim().slice(0, LIMITE_NOME), pele: $state.snapshot(this.pele) as Pele })
    this.escolher(id)
  }

  renomearDado(nome: string) {
    if (this.salvo && nome.trim()) this.salvo.nome = nome.trim().slice(0, LIMITE_NOME)
    this.#guardar()
  }

  apagarDado() {
    const { salvo } = this
    if (!salvo) return
    this.#p.salvos = this.#p.salvos.filter((d) => d !== salvo)
    this.escolher('tema')
    this.#limparArquivos()
  }

  /** O que o dado em uso faz sem nenhuma escolha: num da pessoa, o que combina com o material. */
  #deFabrica = () => {
    const pele = peleSemTrocas(this.#p, tema.atual)
    return this.daPessoa ? { ...pele, timbre: undefined, vitoria: undefined, falha: undefined } : pele
  }
  get daPessoa() {
    return ehDaPessoa(this.#p.escolha)
  }
  animacaoDoDado = (c: Critico) => animacaoDe(this.#deFabrica(), c)
  timbreDoDado = () => timbreDe(this.#deFabrica())
  /** O que a pessoa escolheu no lugar, se for outro. */
  trocado(c: Critico | 'timbre') {
    const [qual, daqui] = c === 'timbre' ? [this.pele.timbre, this.timbreDoDado()] : [this.pele[c], this.animacaoDoDado(c)]
    return qual === daqui ? undefined : qual
  }

  /** Troca o som ou uma animação só do dado em uso, que continua sendo o mesmo. */
  trocar<C extends keyof Trocas>(c: C, qual: Trocas[C]) {
    if (this.daPessoa) return this.personalizar({ [c]: qual })
    this.#p.trocas[this.#p.escolha] = { ...this.#p.trocas[this.#p.escolha], [c]: qual }
    this.#guardar()
  }

  /** Baixa os dados antes da primeira rolagem, para ela não esperar (e para funcionarem sem internet). */
  adiantar() {
    if (this.ligado) baixar().catch(() => {})
  }

  reler(texto: string | null) {
    this.#p = lerPreferencias(texto, ligadoPadrao())
    this.lerMeus()
  }

  #guardar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify($state.snapshot(this.#p)))
    } catch {
      // Navegador sem armazenamento: a escolha vale só até fechar a página.
    }
  }

  /**
   * Joga os dados desta rolagem e chama `mostrar` quando eles param. Sem dados 3D (desligados, página
   * escondida, dado sem forma, aparelho sem WebGL, internet lenta), chama na hora ou assim que der.
   * `critico`: a rolagem foi um acerto crítico, também pela margem da arma.
   */
  jogar(dados: DadoJogado[] | undefined, pele: Pele, critico: boolean, mostrar: () => void) {
    const pecas = this.ligado && dados && !document.hidden ? pecasDe(dados) : null
    const lance = lanceDe(dados, critico)
    const animacao = lance && animacaoDoLance(lance, pele)
    const tocarTudo = (batidas: Batida[], ate: number) => {
      this.#tocar(batidas, pele)
      if (lance) this.#tocarLance(lance, pele, ate)
    }
    const semVer = () => tocarTudo(batidasSimples(dados?.length ?? 3), 0.3)
    if (!pecas) {
      semVer()
      return mostrar()
    }
    let ouvido = false
    const desistir = new Promise<null>((ok) => setTimeout(() => ok(null), ESPERA))
    Promise.race([baixar(), desistir])
      .then((palco) => palco?.jogarPecas(pecas, $state.snapshot(pele), this.arquivo, lance && animacao && animacao !== 'nenhuma' ? { lance, animacao } : null, (batidas, ate) => ((ouvido = true), tocarTudo(batidas, ate))))
      .catch((e) => console.warn('Dados 3D indisponíveis', e))
      .then(() => {
        if (!ouvido) semVer()
        mostrar()
      })
  }
}

export const dados3d = new EstadoDados3D()
dados3d.lerMeus()

// Rolagens da ficha: o aviso e a linha no log aparecem quando os dados param.
usarMostrador((r, aoParar, semAviso) => {
  // Na mesa, quem joga os dados e mostra o resultado é ela: aqui só se espera que parem.
  if (semAviso) {
    setTimeout(() => {
      const extra = aoParar?.()
      if (extra) avisar({ tipo: 'info', titulo: r.label, ...extra }, tempoDo(extra))
    }, dados3d.ligado ? ESPERA_DA_MESA : 0)
    return
  }
  dados3d.rolando = [...dados3d.rolando, r.createdAt]
  dados3d.jogar(r.dice, dados3d.pele, r.critical, () => {
    dados3d.rolando = dados3d.rolando.filter((d) => d !== r.createdAt)
    const extra = aoParar?.()
    avisar({ tipo: 'rolagem', titulo: r.label, rolagem: r, ...extra }, tempoDo(extra))
  })
})

// Só um toque na página libera o som; rolagens dos outros também precisam dele.
for (const tipo of ['pointerdown', 'keydown']) window.addEventListener(tipo, () => dados3d.som && acordar(), { passive: true, capture: true })

// Outra aba do site mudou os dados.
window.addEventListener('storage', (e) => {
  if (e.key === CHAVE) dados3d.reler(e.newValue)
})
