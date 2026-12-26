// Dados 3D: preferências deste aparelho e a porta de entrada para jogá-los. O resultado já vem sorteado;
// os dados só o mostram. Desligados, nada deles é baixado e o resultado aparece na hora. O som (som.ts)
// toca nos dois casos, com o material dos dados de quem rolou.

import { lerPreferencias, peleEscolhida, type Escolha, type Pele } from './dados3d/peles'
import { pecasDe, type DadoJogado } from './dados3d/solidos'
import { apagarSom, guardarSom, LIMITE_SOM_DADO, prepararSomProprio, resumirSom, SEGUNDOS_BATIDA, somGuardado } from './dados3d/somProprio'
import { acordar, batidasSimples, tocar, type Batida } from './dados3d/som'
import { avisar, usarMostrador } from './estado.svelte'
import { tema } from './tema.svelte'

const CHAVE = 'ficha-op:dados3d'
/** Com a internet ruim, quanto o resultado espera pelos dados antes de aparecer sem eles. */
const ESPERA = 1500
/** Na mesa, quanto os dados levam para parar, em milissegundos. */
const ESPERA_DA_MESA = 2500
const AVISO_COM_BOTAO = 10_000

/** Sons de outras pessoas guardados na memória enquanto a página está aberta. */
const MAX_SONS = 40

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
  get proprio() {
    return this.#p.proprio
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

  #tocar(batidas: Batida[], pele: Pele) {
    if (!this.som || document.hidden) return
    const bytes = pele.som && this.#sons.get(pele.som.id)
    tocar(batidas, pele.acabamento, this.volume, bytes && { ...pele.som!, bytes }).catch((e) => console.warn('Som dos dados indisponível', e))
  }

  // Sons próprios: o desta pessoa e os que chegaram pela mesa. Enquanto um não chega, toca o do material.
  #sons = new Map<string, ArrayBuffer>()

  temSom = (id: string) => this.#sons.has(id)
  somDe = (id: string) => this.#sons.get(id)

  /** Som que veio de outra pessoa: só entra se for mesmo o que o nome diz. */
  async receberSom(id: string, bytes: ArrayBuffer): Promise<boolean> {
    if (bytes.byteLength > LIMITE_SOM_DADO || (await resumirSom(bytes)) !== id) return false
    this.#sons.delete(id)
    this.#sons.set(id, bytes)
    for (const velho of this.#sons.keys()) if (this.#sons.size > MAX_SONS && velho !== this.proprio?.id) this.#sons.delete(velho)
    return true
  }

  async usarSom(arquivo: File) {
    const { id, bytes, segundos } = await prepararSomProprio(arquivo)
    // Sem espaço ou em janela privada, vale até fechar a página.
    await guardarSom(id, bytes).catch((e) => console.warn('O som dos dados não ficou guardado', e))
    this.#sons.set(id, bytes)
    this.#p.proprio = { id, uma: segundos > SEGUNDOS_BATIDA, nome: arquivo.name.replace(/\.[^.]+$/, '') }
    this.#guardar()
    this.ouvir()
  }

  tocarUmaVez(uma: boolean) {
    if (this.#p.proprio) this.#p.proprio.uma = uma
    this.#guardar()
    this.ouvir()
  }

  tirarSom() {
    this.#p.proprio = null
    this.#guardar()
    apagarSom().catch(() => {})
    this.ouvir()
  }

  /** Lê o som próprio guardado; se sumiu do aparelho, volta o do material. */
  async lerSom(): Promise<ArrayBuffer | undefined> {
    const id = this.#p.proprio?.id
    if (!id) return
    const bytes = this.#sons.get(id) ?? (await somGuardado(id).catch(() => undefined))
    if (bytes) this.#sons.set(id, bytes)
    return bytes
  }

  escolher(e: Escolha) {
    this.#p.escolha = e
    this.#guardar()
  }

  personalizar(mudar: Partial<Pele>) {
    // O som próprio não é da aparência: vale com qualquer uma.
    this.#p.minha = { ...this.#p.minha, ...mudar, som: undefined }
    this.escolher('minha')
  }

  /** Baixa os dados antes da primeira rolagem, para ela não esperar (e para funcionarem sem internet). */
  adiantar() {
    if (this.ligado) baixar().catch(() => {})
  }

  reler(texto: string | null) {
    this.#p = lerPreferencias(texto, ligadoPadrao())
    this.lerSom()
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
   */
  jogar(dados: DadoJogado[] | undefined, pele: Pele, mostrar: () => void) {
    const pecas = this.ligado && dados && !document.hidden ? pecasDe(dados) : null
    const semVer = () => this.#tocar(batidasSimples(dados?.length ?? 3), pele)
    if (!pecas) {
      semVer()
      return mostrar()
    }
    let ouvido = false
    const desistir = new Promise<null>((ok) => setTimeout(() => ok(null), ESPERA))
    Promise.race([baixar(), desistir])
      .then((palco) => palco?.jogarPecas(pecas, $state.snapshot(pele), (batidas) => ((ouvido = true), this.#tocar(batidas, pele))))
      .catch((e) => console.warn('Dados 3D indisponíveis', e))
      .then(() => {
        if (!ouvido) semVer()
        mostrar()
      })
  }
}

export const dados3d = new EstadoDados3D()
dados3d.lerSom()

// Rolagens da ficha: o aviso e a linha no log aparecem quando os dados param.
usarMostrador((r, aoParar, semAviso) => {
  // Na mesa, quem joga os dados e mostra o resultado é ela: aqui só se espera que parem.
  if (semAviso) {
    setTimeout(() => aoParar && avisar({ tipo: 'info', titulo: r.label, ...aoParar() }, AVISO_COM_BOTAO), dados3d.ligado ? ESPERA_DA_MESA : 0)
    return
  }
  dados3d.rolando = [...dados3d.rolando, r.createdAt]
  dados3d.jogar(r.dice, dados3d.pele, () => {
    dados3d.rolando = dados3d.rolando.filter((d) => d !== r.createdAt)
    avisar({ tipo: 'rolagem', titulo: r.label, rolagem: r, ...aoParar?.() }, aoParar && AVISO_COM_BOTAO)
  })
})

// Só um toque na página libera o som; rolagens dos outros também precisam dele.
for (const tipo of ['pointerdown', 'keydown']) window.addEventListener(tipo, () => dados3d.som && acordar(), { passive: true, capture: true })

// Outra aba do site mudou os dados.
window.addEventListener('storage', (e) => {
  if (e.key === CHAVE) dados3d.reler(e.newValue)
})
