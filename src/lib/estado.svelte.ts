// Estado global da interface (runas do Svelte 5).
// Os componentes leem e alteram `ficha.agente` diretamente; o salvamento automático fica em Ficha.svelte.

import { calcular, type Calculado } from './calculos'
import { ehPasso, type Passo } from './criacaoPassos'
import type { Agente } from './esquema'
import { ehPassoNivel, type PassoNivel } from './nivelPassos'
import { semUso, type Uso } from './habilidadesClasse'
import type { ChaveBonus } from './interludio'
import { adicionarRolagem, limparRolagens, listarRolagens, type Rolagem } from './armazenamento'

// ---------- Rota (hash) ----------

export type Rota =
  | { pagina: 'lista' }
  | { pagina: 'ficha'; id: string }
  | { pagina: 'criar'; passo: Passo }
  | { pagina: 'nivel'; id: string; passo: PassoNivel }
  | { pagina: 'campanhas' }
  | { pagina: 'campanha'; id: string }
  | { pagina: 'convite'; id: string; codigo: string }
  | { pagina: 'mesa'; id: string }

export function lerRota(hash = location.hash): Rota {
  let m = hash.match(/^#\/agente\/([^/?#]+)/)
  if (m) return { pagina: 'ficha', id: decodeURIComponent(m[1]) }
  m = hash.match(/^#\/criar(?:\/([^/?#]+))?/)
  if (m) return { pagina: 'criar', passo: ehPasso(m[1]) ? m[1] : 'inicio' }
  m = hash.match(/^#\/nivel\/([^/?#]+)(?:\/([^/?#]+))?/)
  if (m) return { pagina: 'nivel', id: decodeURIComponent(m[1]), passo: ehPassoNivel(m[2]) ? m[2] : 'nivel' }
  m = hash.match(/^#\/campanha\/([^/?#]+)/)
  if (m) return { pagina: 'campanha', id: decodeURIComponent(m[1]) }
  m = hash.match(/^#\/convite\/([^/?#]+)\/([^/?#]+)/)
  if (m) return { pagina: 'convite', id: decodeURIComponent(m[1]), codigo: decodeURIComponent(m[2]) }
  m = hash.match(/^#\/mesa\/([^/?#]+)/)
  if (m) return { pagina: 'mesa', id: decodeURIComponent(m[1]) }
  if (/^#\/campanhas\/?$/.test(hash)) return { pagina: 'campanhas' }
  return { pagina: 'lista' }
}

export const navegacao = $state({ rota: lerRota() })
window.addEventListener('hashchange', () => {
  navegacao.rota = lerRota()
})

export function enderecoDa(rota: Rota): string {
  switch (rota.pagina) {
    case 'ficha':
      return `#/agente/${encodeURIComponent(rota.id)}`
    case 'criar':
      return `#/criar/${rota.passo}`
    case 'nivel':
      return `#/nivel/${encodeURIComponent(rota.id)}/${rota.passo}`
    case 'campanhas':
      return '#/campanhas'
    case 'campanha':
      return `#/campanha/${encodeURIComponent(rota.id)}`
    case 'convite':
      return `#/convite/${encodeURIComponent(rota.id)}/${encodeURIComponent(rota.codigo)}`
    case 'mesa':
      return `#/mesa/${encodeURIComponent(rota.id)}`
    default:
      return '#/'
  }
}

export function irPara(rota: Rota) {
  location.hash = enderecoDa(rota)
}

// ---------- Ficha aberta ----------

class EstadoFicha {
  agente = $state<Agente | null>(null)
  calc = $derived<Calculado | null>(this.agente ? calcular(this.agente) : null)
  /** Última gravação pedida pela página da ficha: quem lê a ficha logo depois espera por ela. */
  gravacao: Promise<void> = Promise.resolve()
  /** Quem abriu pode ver, mas não editar: nada do que mudar aqui é gravado. */
  somenteLeitura = $state(false)
  /** Modo teste: usar rituais e habilidades sem gastar. Nunca é gravado; acaba ao fechar a ficha. */
  modoTeste = $state(false)
  /** A campanha da ficha exige o teste de Ocultismo ao conjurar. */
  testeExigido = $state(false)
  /** Bônus do interlúdio escolhido para o próximo teste em que ele vale. */
  bonusArmado = $state<ChaveBonus | null>(null)
  /** Efeito da cena com dado para somar (Contato Paranormal) escolhido para o próximo teste. Nunca é gravado. */
  dadoArmado = $state('')
  /** O bônus escolhido entra no próximo dano, e não no teste. */
  bonusNoDano = $state(false)
  /** Dados a mais já pagos no bônus escolhido (Leitor Contumaz); `devolver`: se a pessoa desistir. */
  bonusPago = $state.raw<{ devolver: (() => void) | null } | null>(null)
  /** Como as habilidades de classe foram usadas da última vez: já vem marcado na próxima. Nunca é gravado. */
  ultimoUso = $state<Uso>(semUso())
  /** Assassinar: já analisou o alvo; vale para o próximo Ataque Furtivo. Nunca é gravado. */
  alvoAnalisado = $state(false)
  /** Condições que a pessoa escolheu não descontar dos testes. Nunca é gravado. */
  semCondicoes = $state<string[]>([])
}

export const ficha = new EstadoFicha()

// ---------- Avisos (toasts) ----------

export interface Aviso {
  id: number
  tipo: 'rolagem' | 'erro' | 'info'
  titulo: string
  texto?: string
  rolagem?: Rolagem
  /** Botão no aviso (ex.: "Desfazer"). Tocar nele fecha o aviso. */
  acao?: { nome: string; fazer: () => void }
  /** Segundo botão, ao lado do primeiro (ex.: "Errei: devolver 1 PE"). */
  outra?: { nome: string; fazer: () => void }
  /** Habilidades que ainda dá para usar depois de ver o resultado. */
  depois?: { nome: string; fazer: () => void }[]
}

let proximoAviso = 1
export const avisos = $state<Aviso[]>([])

export function avisar(aviso: Omit<Aviso, 'id'>, duracaoMs = 6000) {
  const id = proximoAviso++
  avisos.push({ ...aviso, id })
  if (avisos.length > 4) avisos.shift()
  setTimeout(() => fecharAviso(id), duracaoMs)
}

export function fecharAviso(id: number) {
  const i = avisos.findIndex((a) => a.id === id)
  if (i >= 0) avisos.splice(i, 1)
}

// ---------- Log de rolagens ----------

/** Log da campanha em uso (ficha de campanha ou página da campanha abertas), lido ao vivo do Firestore. */
export interface LogCampanha {
  titulo: string
  rolagens: Rolagem[]
  carregando: boolean
  /** Quem vê é o mestre (pode rolar em segredo e limpar o log). */
  mestre: boolean
}

export const log = $state({
  aberto: false,
  carregado: false,
  /** Log deste aparelho. */
  rolagens: [] as Rolagem[],
  /** Log da campanha, quando há uma em uso: substitui o deste aparelho na tela e nas rolagens novas. */
  campanha: null as LogCampanha | null,
})

/** Para onde vão as rolagens novas quando há campanha em uso (definido em `campanhaAtiva.svelte.ts`). */
export interface DestinoLog {
  /** Nome usado quando se rola sem ficha aberta (rolagem livre do mestre na página da campanha). */
  nomeSemFicha: string
  /** Quem recebe já mostra o resultado na tela. */
  semAviso?: boolean
  registrar(r: Rolagem): Promise<void>
}

let destino: DestinoLog | null = null

export function usarDestinoLog(d: DestinoLog | null) {
  destino = d
}

export async function carregarLog() {
  if (log.carregado) return
  log.rolagens = await listarRolagens()
  log.carregado = true
}

/** O que acontece quando o resultado aparece; pode somar um texto e um botão ao aviso. */
export type AoParar = () => Pick<Aviso, 'texto' | 'acao' | 'outra' | 'depois'>

/** Definido por `dados3d.svelte.ts`, que depende deste arquivo: joga os dados e depois mostra o resultado. */
let mostrarRolagem = (r: Rolagem, aoParar?: AoParar, _semAviso?: boolean) => avisar({ tipo: 'rolagem', titulo: r.label, rolagem: r, ...aoParar?.() })

export function usarMostrador(m: typeof mostrarRolagem) {
  mostrarRolagem = m
}

export async function registrarRolagem(rolagem: Omit<Rolagem, 'createdAt' | 'sheetId' | 'characterName'>, aoParar?: AoParar) {
  const agente = ficha.agente
  const completa: Rolagem = {
    ...rolagem,
    sheetId: agente?.id ?? '',
    characterName: agente ? agente.info.name || 'Agente sem nome' : (destino?.nomeSemFicha ?? 'Rolagem livre'),
    createdAt: new Date().toISOString(),
  }
  if (!destino?.semAviso || aoParar) mostrarRolagem(completa, aoParar, destino?.semAviso)
  if (destino) {
    try {
      await destino.registrar(completa)
    } catch (e) {
      console.error('Falha ao enviar rolagem para a campanha', e)
      avisar({ tipo: 'erro', titulo: 'A rolagem não foi para a campanha', texto: 'Confira a conexão com a internet.' })
    }
    return
  }
  try {
    const salva = await adicionarRolagem(completa)
    if (log.carregado) {
      log.rolagens.push(salva)
      if (log.rolagens.length > 300) log.rolagens.shift()
    }
  } catch (e) {
    console.error('Falha ao salvar rolagem', e)
  }
}

export async function apagarLog() {
  await limparRolagens()
  log.rolagens = []
}
