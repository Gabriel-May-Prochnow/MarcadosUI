<script lang="ts">
  // No painel Área: o que a área de um ritual faz, e os botões para agir agora em quem está dentro.
  import type { Efeito } from '../lib/mesa/cena'
  import { atingidosPelaArea, escolheNaArea } from '../lib/mesa/areas'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { areaDoRitual } from '../lib/rituaisDeArea'
  import QuemEAfetado from './QuemEAfetado.svelte'

  let { mestre, area }: { mestre: SalaMestre; area: Efeito } = $props()

  const regra = $derived(areaDoRitual(area.ritual!.id, area.ritual!.forma))
  const dentro = $derived(atingidosPelaArea(mestre.cena, area))

  async function agir(partes?: { partes: string; lembrete?: string; acaba?: boolean }) {
    const quem = dentro
    const catalogo = quem.some((t) => t.ameaca) ? await import('../lib/catalogo/ameacas').then((m) => m.AMEACAS, () => null) : null
    mestre.agirArea(area, quem, catalogo, mestre.cenaId, partes)
    if (partes?.acaba) mestre.apagarArea(area.id)
  }
</script>

<details>
  <summary>Sobre {area.nome}</summary>
  {#if area.ritual!.lembrete}<p>{area.ritual!.lembrete}</p>{/if}
  {#if escolheNaArea(area)}<QuemEAfetado {mestre} {area} />
  {:else}<p>{dentro.length ? `Dentro: ${dentro.map((t) => t.nome || 'token sem nome').join(', ')}.` : 'Ninguém dentro.'}</p>{/if}
  {#if area.ritual!.chave}<button disabled={!dentro.length} onclick={() => agir()}>Agir agora</button>{/if}
  {#if regra?.botao}{@const b = regra.botao}<button disabled={!dentro.length} onclick={() => agir(b)}>{b.nome}</button>{/if}
</details>

<style>
  summary {
    cursor: pointer;
    min-height: 32px;
    align-content: center;
  }
  p {
    margin: 0 0 var(--space-1);
    color: var(--texto-suave);
  }
  button {
    min-height: 44px;
  }
</style>
