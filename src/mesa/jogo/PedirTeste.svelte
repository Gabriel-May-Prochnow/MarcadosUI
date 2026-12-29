<script lang="ts" module>
  /** O pedido pela metade continua aqui se o painel fechar. */
  const inicio = () => ({ motivo: '', pericia: 'percepcao', dt: 15 as number | null, verDt: false, ajuste: 0, sucessos: 0 })
  let novo = $state(inicio())
  let escolhidos = $state.raw<string[] | null>(null)
</script>

<script lang="ts">
  // O mestre pede um teste de perícia: os que correm agora, com o resultado de cada um, e o pedido novo.
  import { nomePericia } from '../../lib/regras'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import { COMPLEXIDADES, DTS, FALHAS_DO_ESTENDIDO, fimDoTeste, periciasDoTeste, placar, podeRolar, tituloDoTeste, type PedidoTeste } from '../../lib/mesa/testes'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import Icone from '../../componentes/Icone.svelte'
  import EscolherPericia from './EscolherPericia.svelte'
  import QuemParticipa from './QuemParticipa.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  const jogo = $derived(mestre.jogo)
  let quem = $state<ReturnType<typeof QuemParticipa>>()
  const FINS = { feito: 'Todos rolaram.', sucesso: 'O grupo conseguiu!', falha: 'O grupo falhou.' }
  /** Perícia com que o mestre rola por alguém, quando cada um escolhe a sua. */
  let porEle = $state<Record<string, string>>({})

  const pedido = () => ({ ...novo, motivo: novo.motivo.trim(), sucessos: novo.sucessos || null, fichas: quem!.lista() })
  function limpar() {
    novo.motivo = ''
  }
  const semDt = $derived(!!novo.sucessos && novo.dt === null)
  const vazio = $derived(!mestre.fichas.length || escolhidos?.length === 0)
</script>

{#snippet andamento(t: PedidoTeste)}
  {@const fim = fimDoTeste(t)}
  {@const p = placar(t)}
  <section class="correndo" aria-label="Teste: {tituloDoTeste(t)}">
    <strong>{tituloDoTeste(t)}{t.pericia ? `: ${nomePericia(t.pericia)}` : ''}</strong>
    <small>{[t.dt === null ? 'Sem DT' : `DT ${t.dt}`, t.ajuste ? `${t.ajuste > 0 ? '+' : '−'}${Math.abs(t.ajuste)}d20` : '', t.segredo ? 'só você sabe deste teste' : ''].filter(Boolean).join(', ')}</small>
    {#if t.sucessos !== null}<span>{p.sucessos} de {t.sucessos} sucessos, {p.falhas} de {FALHAS_DO_ESTENDIDO} falhas</span>{/if}
    <ul>
      {#each t.quem as q (q.ficha)}
        {@const jogadas = t.jogadas.filter((j) => j.ficha === q.ficha)}
        <li>
          <span class="nome">{q.nome}</span>
          {#each jogadas as j}<span class={j.passou === null ? '' : j.passou ? 'passou' : 'falhou'}>{j.total}{#if !t.pericia}&nbsp;<small>{nomePericia(j.pericia)}</small>{/if}{j.passou === null ? '' : j.passou ? ', passou' : ', falhou'}</span>{/each}
          {#if jogo.rolando.includes(`${t.id} ${q.ficha}`)}<span class="sem">Rolando…</span>
          {:else if podeRolar(t, q.ficha)}
            {#if !t.pericia}<EscolherPericia rotulo="Perícia" bind:valor={() => porEle[q.ficha] ?? '', (v) => (porEle[q.ficha] = v)} so={periciasDoTeste(t)} />{/if}
            <button disabled={!t.pericia && !periciasDoTeste(t).includes(porEle[q.ficha])} onclick={() => jogo.jogarTeste(t.id, q.ficha, t.pericia || porEle[q.ficha])} aria-label="Rolar por {q.nome}">Rolar por ele</button>
            <button class="botao-icone" onclick={() => jogo.dispensar(t.id, q.ficha)} aria-label="Tirar {q.nome} do teste" title="Tirar do teste"><Icone nome="fechar" tamanho={14} /></button>
          {/if}
        </li>
      {/each}
    </ul>
    {#if fim}<p role="status" class={fim === 'falha' ? 'falhou' : fim === 'sucesso' ? 'passou' : ''}>{FINS[fim]}</p>{/if}
    <button class:botao-primario={!!fim} onclick={() => jogo.encerrarTeste(t.id)}>{fim ? 'Pronto' : 'Encerrar o teste'}</button>
  </section>
{/snippet}

{#each jogo.testes as t (t.id)}{@render andamento(t)}{/each}

<label>O que está em jogo <input bind:value={novo.motivo} maxlength="80" placeholder="Ouvir atrás da porta" autocomplete="off" /></label>
<EscolherPericia rotulo="Perícia" bind:valor={novo.pericia} vazio="Cada um escolhe a sua" />
<div class="dts" role="group" aria-label="Dificuldade">
  <span>DT</span>
  {#each DTS as dt (dt)}<button aria-pressed={novo.dt === dt} onclick={() => (novo.dt = dt)}>{dt}</button>{/each}
  <CampoNumero bind:valor={novo.dt} nulo min={1} max={99} aria-label="DT" placeholder="Sem" />
</div>
<label class="opcao"><input type="checkbox" bind:checked={novo.verDt} disabled={novo.dt === null} /> Mostrar a DT e quem passou</label>
<div class="dois">
  <label>
    Circunstância
    <select bind:value={novo.ajuste}>
      <option value={2}>Muito boa (+2 dados)</option>
      <option value={1}>Boa (+1 dado)</option>
      <option value={0}>Normal</option>
      <option value={-1}>Ruim (−1 dado)</option>
      <option value={-2}>Muito ruim (−2 dados)</option>
    </select>
  </label>
  <label>
    Tipo
    <select bind:value={novo.sucessos}>
      <option value={0}>Um teste para cada um</option>
      {#each COMPLEXIDADES as c (c.nome)}<option value={c.sucessos}>Em grupo: {c.sucessos} sucessos</option>{/each}
    </select>
  </label>
</div>
{#if novo.sucessos}<p class="fraco">{semDt ? 'O teste em grupo precisa de uma DT.' : `O grupo junta os sucessos em rodadas, antes de ${FALHAS_DO_ESTENDIDO} falhas.${novo.pericia ? '' : ' Cada perícia vale uma vez só.'}`}</p>{/if}
<QuemParticipa bind:this={quem} {mestre} bind:escolhidos />
<button class="botao-primario" disabled={vazio || semDt} onclick={() => (jogo.pedirTeste(pedido()), limpar())}><Icone nome="d20" tamanho={16} /> Pedir aos jogadores</button>
<button disabled={vazio || !!novo.sucessos || !novo.pericia} onclick={() => (jogo.rolarEmSegredo(pedido()), limpar())} title="Rola por todos agora, sem eles saberem"><Icone nome="olho-fechado" tamanho={16} /> Rolar por todos em segredo</button>

<style>
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  label > :is(input:not([type='checkbox']), select) {
    width: 100%;
    min-width: 0;
    min-height: 40px;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .dts {
    display: grid;
    grid-template-columns: auto repeat(5, 1fr) 1.4fr;
    align-items: center;
    gap: var(--space-1);
  }
  .dts button {
    min-width: 0;
    padding-inline: 0;
  }
  .dts :global(input) {
    min-width: 0;
  }
  .dts [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
    background: var(--destaque-fundo);
  }
  .dois {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .correndo {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-bottom: var(--space-3);
    border-bottom: 1px solid var(--borda);
    overflow-wrap: anywhere;
  }
  ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    min-height: 32px;
  }
  .nome {
    flex: 1 1 90px;
    min-width: 0;
  }
  p {
    margin: 0;
  }
  small,
  .sem,
  .fraco {
    color: var(--texto-suave);
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou {
    color: var(--perigo);
  }
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 36px;
  }
</style>
