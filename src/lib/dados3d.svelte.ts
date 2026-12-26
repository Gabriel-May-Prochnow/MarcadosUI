// Dados 3D: preferências deste aparelho e a porta de entrada para jogá-los. O resultado já vem sorteado;
// os dados só o mostram. Desligados, nada deles é baixado e o resultado aparece na hora. O som (som.ts)
// toca nos dois casos, com o material dos dados de quem rolou.

import { lerPreferencias, peleEscolhida, type Escolha, type Pele } from './dados3d/peles'
import { pecasDe, type DadoJogado } from './dados3d/solidos'
import { acordar, batidasSimples, tocar, type Batida } from './dados3d/som'
import { avisar, usarMostrador } from './estado.svelte'
import { tema } from './tema.svelte'

const CHAVE = 'ficha-op:dados3d'
/** Com a internet ruim, quanto o resultado espera pelos dados antes de aparecer sem eles. */
const ESPERA = 1500
/** Na mesa, quanto os dados levam para parar, em milissegundos. */
const ESPERA_DA_MESA = 2500
const AVISO_COM_BOTAO = 10_000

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
    tocar(batidas, pele.acabamento, this.volume).catch((e) => console.warn('Som dos dados indisponível', e))
  }

  escolher(e: Escolha) {
    this.#p.escolha = e
    this.#guardar()
  }

  personalizar(mudar: Partial<Pele>) {
    this.#p.minha = { ...this.#p.minha, ...mudar }
    this.escolher('minha')
  }

  /** Baixa os dados antes da primeira rolagem, para ela não esperar (e para funcionarem sem internet). */
  adiantar() {
    if (this.ligado) baixar().catch(() => {})
  }

  reler(texto: string | null) {
    this.#p = lerPreferencias(texto, ligadoPadrao())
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
