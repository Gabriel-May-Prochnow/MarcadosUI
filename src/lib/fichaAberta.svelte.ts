// A ficha aberta: carrega em `ficha`, acompanha o que muda na conta e grava sozinha. Serve à página da ficha e à
// barra "Sua vez" da mesa, que usa a ficha sem mostrar a página.

import { onDestroy, onMount, untrack } from 'svelte'
import { on } from 'svelte/events'
import { podeAdministrar, podeEditar } from './acesso'
import type { ArmazenamentoAgentes } from './armazenamento'
import { ativarCampanha } from './campanhaAtiva.svelte'
import { apiCampanhas, conta, usuarioAcesso } from './conta.svelte'
import type { Agente } from './esquema'
import { ficha } from './estado.svelte'
import { semUso } from './habilidadesClasse'
import { esquecerNaoSalva, guardarNaoSalva, lerNaoSalva, oQueMudou, porCima, recuperar } from './naoSalvas'
import { metaDoAgente } from './nuvemMapeamento'

/** Sem internet a gravação não termina: depois disto, a ficha abre assim mesmo. */
const ESPERA_GRAVAR = 3000

/**
 * Chamar ao criar o componente que mantém a ficha aberta: ela é gravada e fechada quando ele sai.
 * `campanhaPropria`: as rolagens vão para o log da campanha da ficha; na mesa, quem cuida disso é a mesa.
 */
export function manterFicha(id: string, armazenamento: ArmazenamentoAgentes, { campanhaPropria = true, ler = () => armazenamento.obter(id) }: { campanhaPropria?: boolean; ler?: () => Promise<Agente | undefined> } = {}) {
  const naNuvem = armazenamento.tipo === 'nuvem'
  const aberta = $state({
    estado: 'carregando' as 'carregando' | 'pronto' | 'inexistente',
    salvamento: 'salvo' as 'salvo' | 'salvando' | 'erro',
    erro: '',
    dono: true,
  })
  let saiu = false

  /** `updatedAt` da última versão conhecida (carregada, gravada aqui ou recebida ao vivo). */
  let ultimaVersao = ''
  let pararDeAcompanhar: (() => void) | undefined
  /** A ficha como está na conta: o que difere dela é o que falta salvar. */
  let naConta: Agente | null = null
  /** Versões gravadas por esta página: quando voltam da conta, não são novidade. */
  const minhas = new Set<string>()
  const uid = untrack(() => conta.usuario?.uid ?? '')

  function atualizarPermissoes(agente: Agente) {
    if (!naNuvem) return
    // Na nuvem, só grava quem pode editar (as regras recusariam de qualquer jeito).
    ficha.somenteLeitura = !podeEditar(metaDoAgente(agente), usuarioAcesso())
    aberta.dono = podeAdministrar(metaDoAgente(agente), usuarioAcesso())
  }

  // Quem chama recria o componente ({#key}) quando o id muda, então basta carregar ao montar.
  onMount(async () => {
    try {
      // Outra tela que mostrava esta ficha pode ainda estar gravando.
      await Promise.race([ficha.gravacao, new Promise((pronto) => setTimeout(pronto, ESPERA_GRAVAR))])
      const agente = await ler()
      if (saiu) return
      if (agente) atualizarPermissoes(agente)
      const faltou = agente && naNuvem && !ficha.somenteLeitura ? lerNaoSalva(uid, id) : null
      const recuperada = faltou && recuperar(agente!, faltou)
      naConta = agente ?? null
      ficha.agente = recuperada || (agente ?? null)
      ultimaVersao = agente?.updatedAt ?? ''
      // A página fechou antes de salvar: a mudança entra agora e é gravada como qualquer outra.
      if (recuperada) primeiraLeitura = false
      else if (faltou) esquecerNaoSalva(uid, id)
      aberta.estado = agente ? 'pronto' : 'inexistente'
      // Na conta, a ficha acompanha gravações de outras pessoas (o mestre ajustando PV, outra aba...).
      if (agente && armazenamento.observar) pararDeAcompanhar = armazenamento.observar(id, receberDeFora)
    } catch (e) {
      console.error(e)
      aberta.estado = 'inexistente'
    }
  })

  /** Versão nova gravada em outro lugar: entra na tela se não houver alteração local esperando. */
  function receberDeFora(agente: Agente) {
    if (agente.updatedAt === ultimaVersao || minhas.has(agente.updatedAt)) return
    const daqui = pendente ?? (aberta.salvamento === 'erro' ? ($state.snapshot(ficha.agente) as Agente) : null)
    if (daqui && naConta) {
      // Há mudança daqui esperando: ela entra por cima, e o que o outro mudou no resto não se perde.
      const juntas = porCima(agente, oQueMudou(naConta, daqui))
      naConta = agente
      atualizarPermissoes(agente)
      ficha.agente = juntas
      return
    }
    if (aberta.salvamento === 'salvando') return // a gravação que está indo passa por cima
    naConta = agente
    ultimaVersao = agente.updatedAt
    ignorarProxima = true
    atualizarPermissoes(agente)
    ficha.agente = agente
  }

  // Numa ficha de campanha (de que a pessoa participa), as rolagens vão para o log da campanha.
  const campanha = $derived(
    naNuvem && ficha.agente?.campaignId ? conta.campanhas.find((c) => c.id === ficha.agente?.campaignId) : undefined,
  )
  $effect(() => {
    const c = campanha
    // Na mesa, quem cuida do destino das rolagens é o painel.
    if (!c || !campanhaPropria) return
    let cancelado = false
    let desativar: (() => void) | undefined
    untrack(() => ativarCampanha(c)).then((d) => (cancelado ? d() : (desativar = d)))
    return () => {
      cancelado = true
      desativar?.()
    }
  })

  // O mestre pode exigir o teste de Ocultismo na campanha: vale na hora, também com a ficha aberta.
  // Sem internet, fica o que a cópia das campanhas diz.
  $effect(() => {
    const c = campanha
    ficha.testeExigido = !!c?.ritualTest
    if (!c) return
    let parar: (() => void) | undefined
    let cancelado = false
    untrack(() => apiCampanhas())
      .then(({ db, observarCampanha }) => {
        if (cancelado) return
        parar = observarCampanha(db, c.id, (nova) => (ficha.testeExigido = !!nova?.ritualTest), (e) => console.error('Falha ao acompanhar a campanha', e))
      })
      .catch((e) => console.error('Falha ao acompanhar a campanha', e))
    return () => {
      cancelado = true
      parar?.()
      ficha.testeExigido = false
    }
  })

  // Salvamento automático: qualquer alteração no agente agenda uma gravação.
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let primeiraLeitura = true
  /** Cada gravação na conta manda a ficha inteira: vários toques seguidos viram uma só. */
  const ESPERA = naNuvem ? 1200 : 400
  /** Quem não para de mexer também é salvo de tempos em tempos. */
  const ESPERA_MAXIMA = 6000
  let desdeQuando = 0
  let ignorarProxima = false
  let pendente: Agente | null = null

  async function gravar() {
    if (!pendente) return
    clearTimeout(temporizador)
    const agente = pendente
    pendente = null
    minhas.add(agente.updatedAt)
    try {
      await armazenamento.salvar(agente)
      naConta = agente
      if (naNuvem) esquecerNaoSalva(uid, id, agente.updatedAt)
      if (pendente) return
      aberta.salvamento = 'salvo'
      aberta.erro = ''
    } catch (e) {
      console.error(e)
      aberta.salvamento = 'erro'
      aberta.erro = e instanceof Error ? e.message : String(e)
    }
  }

  $effect(() => {
    if (!ficha.agente) return
    const copia = $state.snapshot(ficha.agente) as Agente
    if (primeiraLeitura || ignorarProxima || ficha.somenteLeitura) {
      primeiraLeitura = false
      ignorarProxima = false
      return
    }
    copia.updatedAt = new Date().toISOString()
    ultimaVersao = copia.updatedAt
    if (!pendente) desdeQuando = Date.now()
    pendente = copia
    aberta.salvamento = 'salvando'
    clearTimeout(temporizador)
    temporizador = setTimeout(() => (ficha.gravacao = gravar()), Math.max(0, Math.min(ESPERA, desdeQuando + ESPERA_MAXIMA - Date.now())))
  })

  /** A página foi escondida ou está fechando: grava já, e guarda aqui o que a conta talvez não receba a tempo. */
  function gravarJa() {
    if (!ficha.agente || ficha.somenteLeitura || aberta.salvamento === 'salvo') return
    if (naNuvem && naConta) {
      const agora = pendente ?? ($state.snapshot(ficha.agente) as Agente)
      const mudancas = oQueMudou(naConta, agora)
      if (mudancas.length) guardarNaoSalva(uid, id, { quando: pendente?.updatedAt ?? ultimaVersao, mudancas })
    }
    if (pendente) ficha.gravacao = gravar()
  }
  $effect(() => on(document, 'visibilitychange', () => document.visibilityState === 'hidden' && gravarJa()))
  $effect(() => on(window, 'pagehide', gravarJa))

  onDestroy(() => {
    saiu = true
    pararDeAcompanhar?.()
    clearTimeout(temporizador)
    gravarJa()
    ficha.agente = null
    ficha.somenteLeitura = false
    ficha.modoTeste = false
    ficha.bonusArmado = null
    ficha.bonusPago = null
    ficha.alvoAnalisado = false
    ficha.semCondicoes = []
    ficha.ultimoUso = semUso()
  })

  return {
    get estado() {
      return aberta.estado
    },
    get salvamento() {
      return aberta.salvamento
    },
    get erro() {
      return aberta.erro
    },
    get dono() {
      return aberta.dono
    },
    /** A campanha da ficha, se a pessoa participa dela. */
    get campanha() {
      return campanha
    },
  }
}
