<script lang="ts">
  // Quantas ações ainda há neste turno, e as habilidades da ficha que dão mais uma. Atacar, conjurar e andar já
  // descontam; tocar numa delas usa ou devolve.
  import { acaoDaHabilidade } from '../lib/acoesDeHabilidade'
  import { acoesDosEfeitos, acoesQueRestam, marcaDeUso, type TipoDeAcao } from '../lib/acoesDaVez'
  import { comecarVez, daVez, gastarAcao } from '../lib/acoesDaVez.svelte'
  import { nomeDaHabilidade } from '../lib/efeitoRolagem'
  import type { Agente } from '../lib/esquema'
  import { recursoDoGasto } from '../lib/gasto'
  import { nomeBonito } from '../lib/habilidadesAutomaticas'
  import type { Token } from '../lib/mesa/cena'
  import { usarAcao } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'

  let { token, agente, rodada }: { token: Token; agente: Agente; rodada: number } = $props()

  const chave = $derived(`${token.id}:${rodada}`)
  $effect.pre(() => comecarVez(chave))

  // O primeiro passo do turno já gasta a ação de movimento.
  let onde = { chave: '', x: 0, y: 0, andou: false }
  $effect(() => {
    const { x, y } = token
    if (onde.chave !== chave) onde = { chave, x, y, andou: false }
    else if (!onde.andou && (onde.x !== x || onde.y !== y)) {
      onde.andou = true
      gastarAcao('movimento')
    }
  })

  const mais = $derived.by(() => {
    const doRitual = acoesDosEfeitos(agente.scene.effects)
    return { padrao: daVez.mais.padrao + doRitual.padrao, movimento: daVez.mais.movimento + doRitual.movimento }
  })
  const restam = $derived(acoesQueRestam(daVez.gastas, mais, token.condicoes))
  const PILULAS: [TipoDeAcao, string][] = [['padrao', 'Padrão'], ['movimento', 'Movimento']]

  let aberto = $state(false)
  const fontes = $derived.by(() => {
    const vistas = new Set<string>()
    return agente.abilities.flatMap((h) => {
      const nome = nomeDaHabilidade(h)
      if (vistas.has(nome)) return []
      vistas.add(nome)
      return (acaoDaHabilidade(agente, h)?.botoes ?? []).filter((b) => b.ganha).map((b) => ({ h, b, usada: b.limite === 'cena' ? agente.scene.effects.includes(marcaDeUso(nome)) : daVez.usadas.includes(nome) }))
    })
  })
  const tocar = (a: TipoDeAcao) => gastarAcao(a, restam[a] ? 1 : daVez.gastas[a] ? -1 : 0)
</script>

<div class="acoes" role="group" aria-label="Ações deste turno">
  {#each PILULAS as [a, nome] (a)}
    <button class:usada={!restam[a]} onclick={() => tocar(a)} aria-label="{nome}: {restam[a] ? `${restam[a]} para usar` : 'já usada, tocar devolve'}">{nome} <b>{restam[a]}</b></button>
  {/each}
  {#if fontes.length}<button aria-expanded={aberto} onclick={() => (aberto = !aberto)}><Icone nome="mais" tamanho={14} /> Ação</button>{/if}
</div>
{#if restam.motivo}<small class="sem">{restam.motivo}</small>{/if}
{#if aberto && fontes.length}
  <ul>
    {#each fontes as { h, b, usada } (h.id + b.rotulo)}
      <li><button class="fonte" class:usada onclick={() => ((aberto = false), void usarAcao(h, b))}><span>{nomeBonito(h)}</span><small>{b.rotulo}{b.custo ? `, ${b.custo} ${recursoDoGasto(agente).sigla}` : ''}{usada ? (b.limite === 'cena' ? ' · já usada na cena' : ' · já usada na rodada') : ''}</small></button></li>
    {/each}
  </ul>
{/if}

<style>
  .acoes {
    display: flex;
    gap: 6px;
  }
  .acoes button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 var(--space-2);
    white-space: nowrap;
  }
  .usada {
    opacity: 0.6;
  }
  .fonte {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    width: 100%;
    min-height: 44px;
    text-align: left;
  }
</style>
