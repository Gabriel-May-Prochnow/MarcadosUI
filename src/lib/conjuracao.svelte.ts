// A conjuração complexa em andamento, uma por ficha. São três rodadas, então ela aguenta fechar a janela e
// recarregar a página: fica só neste aparelho, até terminar ou ser interrompida.
import { comCondicao } from './condicoes'
import { novaConjuracao, type Conjuracao, type Desastre } from './conjuracaoComplexa'
import type { Ritual } from './esquema'
import { ficha } from './estado.svelte'

const CHAVE = 'ficha-op:conjurando:'

class EstadoConjuracao {
  atual = $state<Conjuracao | null>(null)
  /** A ficha dona da conjuração acima. */
  dona = ''
  /** A janela está aberta. */
  aberta = $state(false)
  /** Falhou num ritual desconhecido: o que caiu sobre a pessoa, à espera de aplicar. */
  desastre = $state.raw<Desastre | null>(null)
}
export const conjuracao = new EstadoConjuracao()

/** Traz a conjuração desta ficha, se ela parou no meio. */
export function lerConjuracao(id: string) {
  if (conjuracao.dona === id) return
  Object.assign(conjuracao, { dona: id, atual: null, aberta: false, desastre: null })
  try {
    const guardada = JSON.parse(localStorage.getItem(CHAVE + id) ?? 'null') as Conjuracao | null
    // Guardada por outra versão do site: o que faltar vem do padrão.
    if (guardada?.ritual?.forms) conjuracao.atual = { ...novaConjuracao(guardada.ritual), ...guardada }
  } catch {
    // Sem a guardada, começa do zero.
  }
}

export function guardarConjuracao(c: Conjuracao | null) {
  if (!conjuracao.dona) return
  try {
    if (c) localStorage.setItem(CHAVE + conjuracao.dona, JSON.stringify(c))
    else localStorage.removeItem(CHAVE + conjuracao.dona)
  } catch {
    // Aparelho sem espaço: a conjuração vale enquanto a página estiver aberta.
  }
}

const mudarDesprevenido = (ligar: boolean) => {
  const { conditions } = ficha.agente!
  conditions.active = comCondicao(conditions.active, 'desprevenido', ligar)
}

export function comecarConjuracao(ritual: Ritual, desconhecido = false) {
  acabarConjuracao()
  const nova = novaConjuracao($state.snapshot(ritual) as Ritual, desconhecido)
  // Quem já estava desprevenido por outro motivo continua assim no fim.
  if (!ficha.somenteLeitura && !ficha.modoTeste && !ficha.agente!.conditions.active.includes('desprevenido')) {
    mudarDesprevenido(true)
    nova.desprevenido = true
  }
  conjuracao.atual = nova
  conjuracao.desastre = null
  conjuracao.aberta = true
}

/** Terminou ou foi interrompida. */
export function acabarConjuracao() {
  if (conjuracao.atual?.desprevenido && ficha.agente?.id === conjuracao.dona) mudarDesprevenido(false)
  conjuracao.atual = null
}
