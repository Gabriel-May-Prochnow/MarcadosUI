<script lang="ts">
  // O que alguns rituais pedem depois de conjurados: quanta Vida passar, o teste para dissipar, o destino...
  import { getContext } from 'svelte'
  import { AJUDAS, type ChaveAjuda } from '../lib/ajudas'
  import { nomeCondicao } from '../lib/condicoes'
  import { chaveDoCorpo, chaveDoVaso, DESTINOS, DO_MILAGRE, maximoDaTransfusao, passoDoRitual, rituaisParaDar, VASOS, type Passo } from '../lib/emprestados'
  import type { Agente, Ritual } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import { ritualNoCatalogo } from '../lib/ritualNoCatalogo'
  import { canalizarRitual, comerVasos, curarPorMilagre, dissipar, doarVida, ouvirRitual, teletransportar, trocarComACopia, trocarDeCorpo } from '../lib/rolagens'
  import { ritualDoCatalogo } from '../lib/catalogo'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { PERICIAS } from '../lib/regras'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  let { agente, r }: { agente: Agente; r: Ritual } = $props()
  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const passo = $derived(passoDoRitual(r))
  const chave = $derived(`passo:${passo}` as ChaveAjuda)
  const aliados = $derived(mesa && AJUDAS[chave] ? mesa.aliados(AJUDAS[chave].alcance) : [])
  const podeSerEu = $derived(passo === 'milagre' || passo === 'vampirismo')
  /** '' = eu, só no Milagre e no Vampirismo; 'outra' = alguém fora do mapa. */
  let escolhido = $state<string | null>(null)
  const quem = $derived(escolhido !== null && (escolhido === '' ? podeSerEu : escolhido === 'outra' || aliados.some((a) => a.id === escolhido)) ? escolhido : podeSerEu ? '' : (aliados[0]?.id ?? 'outra'))

  let vida = $state(10)
  const maximo = $derived(maximoDaTransfusao(agente))
  const dar = $derived(rituaisParaDar(agente))
  let qual = $state('')
  const dado = $derived(dar.find((x) => x.id === qual) ?? dar[0])
  let condicao = $state(DO_MILAGRE[0])

  /** Só vai para a ficha de quem está no mapa. */
  const contar = (forca: number, efeito?: string) => quem && quem !== 'outra' && mesa?.ajudar(chave, forca, [quem], efeito)
  function doar() {
    const vai = Math.min(vida, maximo)
    if (doarVida(r, vai)) contar(vai)
  }
  const DIZ: Record<Passo, string> = {
    transfusao: ': até 30 de Vida, 50 na discente e 100 na verdadeira',
    dissipar: ', veja quais rituais acabam',
    canalizar: ', escolha o ritual que a outra pessoa pode usar uma vez',
    teletransporte: ', diga o que você sabe do destino',
    milagre: ', escolha o que curar. Quem é curado faz Fortitude DT 30',
    vampirismo: ', cada pessoa que comer escolhe os vasos. Cada vaso só serve uma vez',
    corpo: ', escreva os atributos do corpo em que você está. Tire em "Nesta cena" ao voltar',
    backup: ', como reação, a até 50 km da cópia',
  }
  // Vampirismo e Passagem de Conhecimento.
  let forma = $state(0)
  let pericia = $state(PERICIAS[0].chave)
  let ouvindo = $state(false)
  let corpo = $state({ FOR: 1, AGI: 1, VIG: 1 })
  function vaso(qual: { dados: string } | { chave: string }) {
    const saiu = comerVasos(r, qual, quem === '')
    if (saiu !== null) contar(Math.max(1, saiu), 'chave' in qual ? qual.chave : undefined)
  }
  const canalizar = () => canalizarRitual(r, dado) && contar(1, ritualNoCatalogo(dado)?.id ?? '')
</script>

{#if passo}
  <div class="passo" role="group" aria-label="Depois de conjurar {r.name}">
    <small>Depois de conjurar{passo ? DIZ[passo] : ''}</small>
    <div class="linha">
      {#if passo === 'transfusao' || passo === 'canalizar' || podeSerEu}
        <label>Em quem <select bind:value={() => quem, (v) => (escolhido = v)} aria-label="Em quem vai {r.name}">
          {#if podeSerEu}<option value="">Eu</option>{/if}
          {#each aliados as a (a.id)}<option value={a.id}>{a.nome}</option>{/each}
          <option value="outra">Outra pessoa</option>
        </select></label>
      {/if}
      {#if passo === 'transfusao'}
        <label>Vida <CampoNumero bind:valor={vida} min={1} max={Math.max(1, maximo)} aria-label="Vida que você passa" /></label>
        <button disabled={ficha.somenteLeitura || !maximo} onclick={doar}>Passar a Vida</button>
      {:else if passo === 'canalizar'}
        <label>Ritual <select bind:value={() => dado?.id ?? '', (v) => (qual = v)} aria-label="Ritual que você dá">{#each dar as x (x.id)}<option value={x.id}>{x.name}</option>{/each}</select></label>
        <button disabled={ficha.somenteLeitura || !dado} onclick={canalizar}>Dar o ritual</button>
      {:else if passo === 'milagre'}
        <label>Condição <select bind:value={condicao} aria-label="Condição que sai">{#each DO_MILAGRE as c (c)}<option value={c}>{nomeCondicao(c)}</option>{/each}</select></label>
        <button disabled={ficha.somenteLeitura || quem === 'outra'} onclick={() => (quem ? contar(1, condicao) : curarPorMilagre(r, condicao))}>Curar</button>
      {:else if passo === 'vampirismo'}
        <label>Forma <select bind:value={forma} aria-label="Forma de {r.name}"><option value={0}>Normal</option><option value={1}>Discente</option><option value={2}>Verdadeira</option></select></label>
        <button disabled={ficha.somenteLeitura} onclick={() => vaso({ dados: VASOS.paladar[forma] })}>Paladar: {VASOS.paladar[forma]} de Vida</button>
        <button disabled={ficha.somenteLeitura} onclick={() => vaso({ chave: chaveDoVaso('olfato', forma) })}>Olfato: {VASOS.olfato[forma] ? `+${VASOS.olfato[forma]} para rastrear` : 'rastrear sem teste'}</button>
        <button disabled={ficha.somenteLeitura} onclick={() => vaso({ chave: chaveDoVaso('visao', forma) })}>Visão: +{VASOS.visao[forma]} no ataque</button>
        {#if quem === ''}<button disabled={ficha.somenteLeitura} onclick={() => (ouvindo = true)}>Audição: ritual do {forma + 1}º círculo</button>{/if}
        <label>Tato <select bind:value={pericia} aria-label="Perícia dos Vasos do Tato">{#each PERICIAS as p (p.chave)}<option value={p.chave}>{p.nome}</option>{/each}</select></label>
        <button disabled={ficha.somenteLeitura} onclick={() => vaso({ chave: chaveDoVaso('tato', forma, pericia) })}>Tato: {VASOS.tato[forma].grau === 5 ? 'treinado' : 'veterano'} ou +{VASOS.tato[forma].senao}</button>
      {:else if passo === 'corpo'}
        {#each [['FOR', 'Força'], ['AGI', 'Agilidade'], ['VIG', 'Vigor']] as const as [a, nome] (a)}
          <label>{nome} <CampoNumero bind:valor={corpo[a]} min={0} max={9} aria-label="{nome} do outro corpo" /></label>
        {/each}
        <button disabled={ficha.somenteLeitura} onclick={() => trocarDeCorpo(r, chaveDoCorpo(corpo.FOR, corpo.AGI, corpo.VIG))}>Usar o outro corpo</button>
      {:else if passo === 'backup'}
        <button disabled={ficha.somenteLeitura} onclick={() => trocarComACopia(r)}>Trocar de lugar: 2d4 de Sanidade</button>
      {:else if passo === 'dissipar'}
        <button onclick={dissipar}>Testar Ocultismo</button>
      {:else}
        {#each DESTINOS as d (d.dt)}<button onclick={() => teletransportar(r, d.dt)}>{d.rotulo} <b>DT {d.dt}</b></button>{/each}
      {/if}
    </div>
  </div>
{/if}

{#if passo === 'vampirismo'}
  <CatalogoRituais aberto={ouvindo} titulo="Vasos da Audição" verbo="Escolher" onfechar={() => (ouvindo = false)} jaAdicionados={new Set()} onadicionar={(x) => {
    ouvindo = false
    ouvirRitual(r, { ...ritualDoCatalogo(x), description: descricaoDe(x.id) })
  }} />
{/if}

<style>
  .passo {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 6px;
  }
  small {
    color: var(--texto-suave);
  }
  .linha {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  select {
    min-width: 0;
    max-width: 14em;
    min-height: 44px;
  }
  label :global(input) {
    width: 4.5em;
    min-height: 44px;
  }
  button {
    flex: 1 1 auto;
    min-height: 44px;
  }
</style>
