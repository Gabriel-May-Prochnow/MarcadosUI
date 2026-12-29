<script lang="ts">
  // A ficha do personagem no combate, aberta sem aparecer: é por ela que a barra "Sua vez" ataca, conjura e
  // gasta PE. Dá lugar à ficha ao lado do mapa quando esta se abre.
  import { onDestroy, untrack } from 'svelte'
  import type { ArmazenamentoAgentes } from '../lib/armazenamento'
  import { armazenamentoNuvemDaConta, quemSou } from '../lib/conta.svelte'
  import { avisar, usarDestinoLog } from '../lib/estado.svelte'
  import { manterFicha } from '../lib/fichaAberta.svelte'
  import { comInternet } from '../lib/internet.svelte'

  let { id, campanha, falhou = $bindable(false) }: { id: string; campanha: string; falhou?: boolean } = $props()

  let daConta: ArmazenamentoAgentes | undefined
  const preparar = async () => (daConta ??= await armazenamentoNuvemDaConta())
  const conta: ArmazenamentoAgentes = {
    tipo: 'nuvem',
    listar: async () => (await preparar()).listar(),
    obter: (id) => comInternet(async () => (await preparar()).obter(id)),
    salvar: async (agente) => (await preparar()).salvar(agente),
    apagar: async (id) => (await preparar()).apagar(id),
    observar: (id, aoMudar) => daConta?.observar?.(id, aoMudar) ?? (() => {}),
  }
  const aberta = manterFicha(untrack(() => id), conta, { campanhaPropria: false })

  $effect(() => {
    falhou = aberta.estado === 'inexistente'
  })
  $effect(() => {
    if (aberta.salvamento === 'erro') avisar({ tipo: 'erro', titulo: 'O gasto não foi guardado na ficha', texto: aberta.erro })
  })

  let saiu = false
  Promise.all([import('../lib/firebase'), import('../lib/campanhas')]).then(
    ([{ servicos }, { registrarNoLog }]) => {
      // Com a ficha ao lado do mapa aberta neste meio-tempo, o destino é o dela.
      if (!saiu) usarDestinoLog({ nomeSemFicha: 'Mesa', semAviso: true, registrar: (r) => comInternet(() => registrarNoLog(servicos().db, campanha, r, quemSou(), false)) })
    },
    (e) => console.error('Falha ao preparar as rolagens da vez', e),
  )
  onDestroy(() => {
    saiu = true
    usarDestinoLog(null)
  })
</script>
