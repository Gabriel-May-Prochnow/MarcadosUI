<script lang="ts">
  // O que um personagem faz na rodada de perseguição: a ação, a perícia e, se houver, o atalho.
  import { ACOES_CORRIDA, type AcaoCorrida, type EscolhaCorrida } from '../../lib/mesa/perseguicao'
  import { nomePericia } from '../../lib/regras'
  import type { PoderNaCena } from '../../lib/mesa/jogo.svelte'
  import PoderJunto from './PoderJunto.svelte'
  import EscolherPericia from './EscolherPericia.svelte'

  let {
    ficha,
    acoes,
    pericias,
    principal,
    alvos,
    evento,
    da,
    poderes = [],
    enviar,
  }: {
    ficha: { ficha: string; nome: string }
    acoes: AcaoCorrida[]
    /** Que ainda servem no lugar da principal. */
    pericias: string[]
    principal: string
    /** Quem dá para atrapalhar. */
    alvos: { ficha: string; nome: string }[]
    evento: { atalho: boolean; nome: string; teste: string; dt: number } | null
    da?: { chave: string; dados: number; bonus: number; treinada: boolean }[]
    poderes?: PoderNaCena[]
    enviar: (e: EscolhaCorrida) => void
  } = $props()

  let escolhida = $state<AcaoCorrida>('correr')
  const acao = $derived(acoes.includes(escolhida) ? escolhida : 'correr')
  let trocada = $state('')
  const pericia = $derived(pericias.includes(trocada) ? trocada : principal)
  let alvo = $state('')
  let atalho = $state(false)
  let poder = $state(false)
  const quem = $derived(alvos.some((a) => a.ficha === alvo) ? alvo : (alvos[0]?.ficha ?? ''))
</script>

<form aria-label="Ação de {ficha.nome}" onsubmit={(e) => (e.preventDefault(), enviar({ acao, pericia, alvo: acao === 'atrapalhar' ? quem : null, atalho, poder: poder && poderes.some((p) => p.acao === `correr:${acao}`) }))}>
  <div class="acoes" role="group" aria-label="O que {ficha.nome} faz">
    {#each ACOES_CORRIDA.filter((a) => acoes.includes(a.chave)) as a (a.chave)}<button type="button" aria-pressed={acao === a.chave} onclick={() => (escolhida = a.chave)}>{a.nome}</button>{/each}
  </div>
  <small>{ACOES_CORRIDA.find((a) => a.chave === acao)!.explica}</small>
  {#if acao === 'atrapalhar'}
    <label>Quem <select bind:value={() => quem, (v) => (alvo = v)}>{#each alvos as a (a.ficha)}<option value={a.ficha}>{a.nome}</option>{/each}</select></label>
  {/if}
  {#if acao !== 'despistar' && acao !== 'sacrificio'}
    <EscolherPericia rotulo="Com qual perícia" bind:valor={() => pericia, (v) => (trocada = v)} so={pericias} {da} />
    {#if pericia !== principal}<small>Conte ao mestre como usa {nomePericia(pericia)}. Só vale uma vez na perseguição.</small>{/if}
  {/if}
  <PoderJunto {poderes} acao="correr:{acao}" bind:ligado={poder} />
  {#if evento?.atalho && acao !== 'sacrificio'}
    <label class="opcao"><input type="checkbox" bind:checked={atalho} /> <span>Tentar o atalho ({evento.nome.toLowerCase()}): {evento.teste === 'FOR' ? 'Força' : nomePericia(evento.teste)}, DT {evento.dt}. Se passar, +2d20; se não, −2d20.</span></label>
  {/if}
  <button class="botao-primario">Escolher</button>
</form>

<style>
  form,
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .acoes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-1);
  }
  .acoes [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
    background: var(--destaque-fundo);
  }
  small {
    color: var(--texto-suave);
  }
  button,
  select {
    min-height: 40px;
  }
  select {
    width: 100%;
  }
</style>
