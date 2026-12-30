<script lang="ts">
  // Botões do que a habilidade faz na ficha: curar, dar PE temporários, cortar o dano, valer na cena. Ao lado do
  // mapa, as que ajudam os aliados mostram quem está no alcance e já valem na ficha deles.
  import { getContext } from 'svelte'
  import { ajudaDe, alcanceDaAjuda, type ChaveAjuda } from '../lib/ajudas'
  import { nomeDaHabilidade } from '../lib/efeitoRolagem'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import type { AcaoDaHabilidade, BotaoDaHabilidade } from '../lib/acoesDeHabilidade'
  import { ficha } from '../lib/estado.svelte'
  import type { Habilidade } from '../lib/esquema'
  import { recursoDoGasto } from '../lib/gasto'
  import { nomeBonito } from '../lib/habilidadesAutomaticas'
  import { usarAcao } from '../lib/rolagens'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { h, acao }: { h: Habilidade; acao: AcaoDaHabilidade } = $props()
  const sigla = $derived(recursoDoGasto(ficha.agente!).sigla)
  const nome = $derived(nomeBonito(h) || 'habilidade')
  const custo = (b: BotaoDaHabilidade) => (b.custo ? `${b.custo} ${sigla}` : '')
  let sofrido = $state<number | null>(null)

  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const chave = $derived(nomeDaHabilidade(h) as ChaveAjuda)
  const ajuda = $derived(ajudaDe(chave))
  const aliados = $derived(mesa && ajuda ? mesa.aliados(alcanceDaAjuda(ficha.agente!, chave)) : [])
  /** Quem a pessoa tirou; na que vale para um só, quem escolheu. */
  let fora = $state<string[]>([])
  let um = $state('')
  const escolhidos = $derived(ajuda?.um ? [aliados.find((a) => a.id === um) ?? aliados[0]].flatMap((a) => (a ? [a.id] : [])) : aliados.filter((a) => !fora.includes(a.id)).map((a) => a.id))
  /** O custo por aliado segue quantos estão marcados. */
  const botoes = $derived(aliados.length ? acao.botoes.filter((b) => b.faz !== 'ajuda' || !b.porAliado || b.porAliado === escolhidos.length) : acao.botoes)

  async function usar(b: BotaoDaHabilidade) {
    const para = [...escolhidos]
    // Planejar a Tática não é ajudar ninguém ainda.
    if ((await usarAcao(h, b)) && ajuda && para.length && (b.faz === 'ajuda' || b.faz === 'cena')) mesa?.ajudar(chave, 'forca' in b ? b.forca : 1, para)
  }

  function cortar(e: SubmitEvent, b: BotaoDaHabilidade) {
    e.preventDefault()
    if (!sofrido) return
    usarAcao(h, b, sofrido)
    sofrido = null
  }
</script>

<div class="acao" role="group" aria-label={nome}>
  <small>{acao.dica}</small>
  {#if mesa && ajuda && acao.botoes.some((b) => b.faz === 'ajuda' || b.faz === 'cena')}
    <fieldset>
      <legend>{ajuda.um ? 'Em quem' : 'Quem recebe'}</legend>
      {#each aliados as a (a.id)}
        <label class="aliado">
          {#if ajuda.um}<input type="radio" name="aliado-{h.id}" checked={escolhidos[0] === a.id} onchange={() => (um = a.id)} />
          {:else}<input type="checkbox" checked={!fora.includes(a.id)} onchange={(e) => (fora = e.currentTarget.checked ? fora.filter((x) => x !== a.id) : [...fora, a.id])} />{/if}
          {a.nome}
        </label>
      {:else}<small>Nenhum aliado no alcance.</small>{/each}
    </fieldset>
    {#if aliados.length && !botoes.length}<small>{escolhidos.length ? `No máximo ${acao.botoes.length}, pelo seu Intelecto.` : 'Marque quem recebe.'}</small>{/if}
  {/if}
  <div class="botoes">
    {#each botoes as b (b.rotulo)}
      {#if b.faz === 'metade'}
        <form onsubmit={(e) => cortar(e, b)}>
          <label>Dano sofrido <CampoNumero bind:valor={sofrido} nulo min={0} max={999} aria-label="Dano sofrido, para {nome}" /></label>
          <button disabled={!sofrido}>{b.menos ? `Tirar ${b.menos}` : 'Tirar metade'} <b>{custo(b)}</b></button>
        </form>
      {:else}
        <button onclick={() => usar(b)} aria-label="{nome}: {b.rotulo}{custo(b) ? `, ${custo(b)}` : ''}">
          {#if (b.faz === 'cura' || b.faz === 'rola' || b.faz === 'vida') && b.dados.includes('d')}<Icone nome="d20" tamanho={14} />{/if}
          {b.rotulo}{#if custo(b)} <b>{custo(b)}</b>{/if}
        </button>
      {/if}
    {/each}
  </div>
</div>

<style>
  .acao {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  small {
    padding: 0 var(--space-1);
    color: var(--texto-suave);
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    margin: 0;
    padding: 0 var(--space-1);
    border: 0;
  }
  legend {
    padding: 0;
    font-weight: 600;
  }
  .aliado {
    min-height: 44px;
  }
  .aliado input {
    width: auto;
    min-height: 0;
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    white-space: nowrap;
  }
  form {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  label :global(input) {
    width: 4em;
    min-height: 44px;
  }
</style>
