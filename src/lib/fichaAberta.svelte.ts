// A ficha aberta: carrega em `ficha`, acompanha o que muda na conta e grava sozinha. Serve à página da ficha e à
// barra "Sua vez" da mesa, que usa a ficha sem mostrar a página.

import { onDestroy, onMount, untrack } from 'svelte'
import { podeAdministrar, podeEditar } from './acesso'
import type { ArmazenamentoAgentes } from './armazenamento'
import { ativarCampanha } from './campanhaAtiva.svelte'
import { apiCampanhas, conta, usuarioAcesso } from './conta.svelte'
import type { Agente } from './esquema'
import { ficha } from './estado.svelte'
import { semUso } from './habilidadesClasse'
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
      ficha.agente = agente ?? null
      ultimaVersao = agente?.updatedAt ?? ''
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
    if (agente.updatedAt === ultimaVersao) return
    if (pendente || aberta.salvamento === 'salvando') return // a alteração local vence (grava por cima)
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
  let ignorarProxima = false
  let pendente: Agente | null = null

  async function gravar() {
    if (!pendente) return
    const agente = pendente
    pendente = null
    try {
      await armazenamento.salvar(agente)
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
    pendente = copia
    aberta.salvamento = 'salvando'
    clearTimeout(temporizador)
    temporizador = setTimeout(() => (ficha.gravacao = gravar()), 400)
  })

  onDestroy(() => {
    saiu = true
    pararDeAcompanhar?.()
    clearTimeout(temporizador)
    if (pendente) ficha.gravacao = gravar()
    ficha.agente = null
    ficha.somenteLeitura = false
    ficha.modoTeste = false
    ficha.bonusArmado = null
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
