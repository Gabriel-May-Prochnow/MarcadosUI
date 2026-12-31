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
  import type { ItemCatalogo } from '../lib/catalogo'
  import { CATEGORIAS } from '../lib/regras'
  import { serveNaHora } from '../lib/itemNaHora'
  import { criarNaHora, usarAcao } from '../lib/rolagens'
  import Emprestar from './Emprestar.svelte'
  import CatalogoItens from '../componentes/CatalogoItens.svelte'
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

  /** O item que surge na hora: o botão que abriu o catálogo e, na troca, o que sai. */
  let escolhendo = $state<Extract<BotaoDaHabilidade, { faz: 'item' }> | null>(null)
  let sai = $state('')
  const itens = $derived(ficha.agente!.inventory.items)
  const trocado = $derived(itens.find((i) => i.id === sai) ?? itens[0])
  function adicionar(i: ItemCatalogo) {
    if (escolhendo) void criarNaHora(h, escolhendo, i, escolhendo.item.troca ? trocado?.id : '')
    escolhendo = null
  }

  async function usar(b: BotaoDaHabilidade) {
    if (b.faz === 'item') return void (escolhendo = b)
    const para = [...escolhidos]
    // Planejar a Tática não é ajudar ninguém ainda.
    if ((await usarAcao(h, b)) && ajuda && para.length && (b.faz === 'ajuda' || (b.faz === 'cena' && !b.chave))) mesa?.ajudar(chave, 'forca' in b ? b.forca : 1, para)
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
  {#if mesa && ajuda && acao.botoes.some((b) => b.faz === 'ajuda' || (b.faz === 'cena' && !b.chave) || (b.faz === 'empresta' && b.empresta.outro))}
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
  {#if acao.botoes.some((b) => b.faz === 'item' && b.item.troca)}
    <label class="troca">Sai <select value={trocado?.id} onchange={(e) => (sai = e.currentTarget.value)} aria-label="Item que sai">
      {#each itens as i (i.id)}<option value={i.id}>{i.name || 'Item'} (cat. {CATEGORIAS[i.category]}, {i.spaces} esp.)</option>{/each}
    </select></label>
  {/if}
  <div class="botoes">
    {#each botoes as b (b.rotulo)}
      {#if b.faz === 'metade'}
        <form onsubmit={(e) => cortar(e, b)}>
          <label>Dano sofrido <CampoNumero bind:valor={sofrido} nulo min={0} max={999} aria-label="Dano sofrido, para {nome}" /></label>
          <button disabled={!sofrido}>{b.menos ? `Tirar ${b.menos}` : 'Tirar metade'} <b>{custo(b)}</b></button>
        </form>
      {:else if b.faz === 'empresta'}
        <Emprestar {h} {b} custo={[custo(b), b.san && `${b.san} SAN`].filter(Boolean).join(' e ')} enviar={(efeito) => escolhidos.length && mesa?.ajudar(chave, 1, [...escolhidos], efeito)} />
      {:else}
        <button disabled={b.faz === 'item' && (ficha.somenteLeitura || (b.item.troca && !trocado))} onclick={() => usar(b)} aria-label="{nome}: {b.rotulo}{custo(b) ? `, ${custo(b)}` : ''}">
          {#if (b.faz === 'cura' || b.faz === 'rola' || b.faz === 'vida') && b.dados.includes('d')}<Icone nome="d20" tamanho={14} />{/if}
          {b.rotulo}{#if custo(b)} <b>{custo(b)}</b>{/if}
        </button>
      {/if}
    {/each}
  </div>
</div>
{#if escolhendo}
  {@const b = escolhendo}
  <CatalogoItens aberto titulo={nome} so={(i) => serveNaHora(b.item, i, trocado)} onfechar={() => (escolhendo = null)} jaAdicionados={new Set()} onadicionar={adicionar} />
{/if}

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
  .troca {
    padding: 0 var(--space-1);
  }
  .troca select {
    flex: 1;
    min-width: 0;
    min-height: 44px;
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
