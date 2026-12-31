<script lang="ts" module>
  let nova = $state({ nome: '', rodadas: 4, evento: '', tresFalhas: false, horror: false })
  let escolhidos = $state.raw<string[] | null>(null)
</script>

<script lang="ts">
  // A cena de investigação, para o mestre: o que cada um quer fazer, a DT num toque e a pista que ele acha.
  import { confirmar } from '../../lib/dialogos.svelte'
  import { avisar } from '../../lib/estado.svelte'
  import { gerarCodigo } from '../../lib/campanhaMapeamento'
  import { nomePericia } from '../../lib/regras'
  import { acabou, acoesDaInvestigacao, bonusDaAcao, COM_INTELECTO, DT_AJUDAR, DT_COMPLICACAO, DT_INTELECTO, temAlvo, FALHAS_POR_RODADA, nomeDaAcao, podeAgir, rodadasDisponiveis, todosAgiram, URGENCIAS, type AcaoInvestigacao, type FeitoInvestigacao } from '../../lib/mesa/investigacao'
  import { criarCartao, LETRAS_CARTAO, lugarLivre } from '../../lib/mesa/casos'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import Icone from '../../componentes/Icone.svelte'
  import PoderesDaCena from './PoderesDaCena.svelte'
  import FormAcao from './FormAcao.svelte'
  import QuemParticipa from './QuemParticipa.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  const jogo = $derived(mestre.jogo)
  const i = $derived(jogo.investigacao)
  const fim = $derived(!!i && acabou(i))
  let quem = $state<ReturnType<typeof QuemParticipa>>()
  /** DT digitada em cada ação. */
  let outra = $state<Record<string, number | undefined>>({})
  /** Ficha por quem o mestre está escolhendo. */
  let porEle = $state('')
  /** Ação cuja pista está sendo escrita. */
  let pistaDe = $state('')
  let pista = $state('')
  const DTS = [15, 20, 25]

  const alvo = (a: AcaoInvestigacao) => temAlvo(a.tipo) && i?.quem.find((q) => q.ficha === a.alvo)?.nome
  /** Contra uma DT que já se sabe. */
  const dtCerta = (a: AcaoInvestigacao) => (a.tipo === 'ajudar' ? DT_AJUDAR : COM_INTELECTO.includes(a.tipo) ? DT_INTELECTO : a.tipo === 'resolver' ? DT_COMPLICACAO : null)
  const periciasDe = (id: string) => Object.entries(mestre.fichas.find((f) => f.id === id)?.pericias ?? {}).map(([chave, p]) => ({ chave, ...p }))
  const pistasAchadas = $derived(i ? [...i.feitos].reverse() : [])

  function entregar(f: FeitoInvestigacao) {
    const texto = pista.trim()
    if (!texto) return
    if (!jogo.caso) jogo.criarCaso(i!.nome || 'Caso')
    const m = criarCartao(gerarCodigo(12), 'nota', { texto, ...lugarLivre(jogo.caso!) })
    if (!jogo.mudarQuadro(m)) return avisar({ tipo: 'erro', titulo: 'O quadro do caso está cheio' })
    avisar({ tipo: 'info', titulo: `Pista de ${f.nome} no quadro do caso`, texto: 'Todos já podem ler.' })
    pistaDe = pista = ''
  }

  async function encerrar() {
    if (!(await confirmar('Encerrar a investigação? As pistas do quadro continuam.', { botao: 'Encerrar' }))) return
    jogo.acabarInvestigacao()
  }
</script>

{#if !i}
  <p class="fraco">Em cada rodada, cada personagem escolhe uma ação e manda para você. Você escolhe a DT e o teste rola sozinho.</p>
  <label>Lugar ou assunto <input bind:value={nova.nome} maxlength="80" placeholder="Casa abandonada" autocomplete="off" /></label>
  <label>
    Urgência
    <select bind:value={nova.rodadas}>
      {#each URGENCIAS as u (u.nome)}<option value={u.rodadas}>{u.nome}: {u.rodadas} rodadas</option>{/each}
    </select>
  </label>
  <label>O que acontece quando o tempo acabar <textarea rows="2" maxlength="300" bind:value={nova.evento} placeholder="Só você lê"></textarea></label>
  <label class="opcao"><input type="checkbox" bind:checked={nova.tresFalhas} /> Cada {FALHAS_POR_RODADA} falhas tiram uma rodada</label>
  <label class="opcao"><input type="checkbox" bind:checked={nova.horror} /> Com as ações e os eventos do Sobrevivendo ao Horror</label>
  <QuemParticipa bind:this={quem} {mestre} bind:escolhidos />
  <button class="botao-primario" disabled={!mestre.fichas.length || escolhidos?.length === 0} onclick={() => (jogo.comecarInvestigacao({ ...nova, fichas: quem!.lista() }), (nova.nome = nova.evento = ''))}>Começar a investigação</button>
{:else}
  <div class="rodada">
    <strong>{i.nome || 'Investigação'}</strong>
    <span>{fim ? 'O tempo acabou' : `Rodada ${i.rodada} de ${rodadasDisponiveis(i)}`}</span>
    <button class="botao-icone" onclick={() => jogo.mudarRodadas(i.rodadas - 1)} disabled={i.rodadas < 2} aria-label="Uma rodada a menos" title="Uma rodada a menos">−</button>
    <button class="botao-icone" onclick={() => jogo.mudarRodadas(i.rodadas + 1)} aria-label="Uma rodada a mais" title="Uma rodada a mais"><Icone nome="mais" tamanho={14} /></button>
  </div>
  {#if i.tresFalhas && i.falhas}<small>{i.falhas} {i.falhas === 1 ? 'falha' : 'falhas'} ao procurar pistas</small>{/if}
  {#if i.metodo}<small>{i.metodo} (Método Investigativo): já com uma rodada a mais</small>{/if}
  {#if i.horror && !fim}
    {#each i.imprevistos ?? [] as x, n (n)}
      <section class="pedido imprevisto" aria-label={x.nome}>
        <strong>{x.nome}</strong>
        <span>{x.resultado || x.texto}{x.d === 3 && x.feito ? ' Resolvido.' : ''}</span>
        <div class="lado">
          {#if (x.d === 2 || x.d === 5) && !x.feito}<button class="botao-primario" onclick={() => jogo.rolarEvento(x.d)}>Rolar por todos</button>{/if}
          <button onclick={() => jogo.tirarEvento(x.d)}>{x.d === 7 || x.feito ? 'Fechar' : 'Tirar'}</button>
        </div>
      </section>
    {/each}
    {#if i.sorteada !== i.rodada}<button onclick={() => jogo.sortearEvento()}>Sortear o evento da rodada</button>{/if}
  {/if}
  {#if fim}
    <p class="acabou" role="status">{i.evento || 'O tempo acabou. Conte o que acontece agora.'}</p>
    <button class="botao-primario" onclick={encerrar}>Encerrar a investigação</button>
  {/if}

  {#each i.pedidos as a (a.id)}
    {@const pronta = jogo.naFicha[a.id]}
    {@const bonus = bonusDaAcao(i, a)}
    {@const motivos = jogo.motivosDaAcao(a)}
    {@const certa = dtCerta(a)}
    <section class="pedido" aria-label="{a.nome}: {nomeDaAcao(a.tipo)}">
      <strong>{a.nome}: {nomeDaAcao(a.tipo).toLowerCase()}{alvo(a) ? ` (${alvo(a)})` : ''}</strong>
      {#if a.pericia}<span>{nomePericia(a.pericia)}{bonus ? `, com +${bonus} do que os outros prepararam` : ''}</span>{/if}
      {#if a.poder}<span>Sem Tempo, Irmão: passa sem rolar, e surge mais um evento.</span>{/if}
      {#if motivos.length}<small>{motivos.join('; ')}</small>{/if}
      {#if a.como}<q>{a.como}</q>{/if}
      {#if jogo.rolando.includes(a.id)}
        <span class="fraco">Rolando…</span>
      {:else}
        {#if pronta}<span>Já rolou na ficha: <strong>{pronta.total}</strong>{bonus ? ', com o bônus' : ''}</span>{/if}
        {#if a.poder || (!a.pericia && !COM_INTELECTO.includes(a.tipo))}
          <button class="botao-primario" onclick={() => jogo.resolverAcao(a.id, null)}>Feito</button>
        {:else if certa}
          <button class="botao-primario" onclick={() => jogo.resolverAcao(a.id, certa)}>{pronta ? 'Usar' : 'Rolar'}, DT {certa}</button>
        {:else}
          <div class="dts" role="group" aria-label="{pronta ? 'Comparar com' : 'Rolar contra'} a DT">
            <span>DT</span>
            {#each DTS as dt (dt)}<button class="botao-primario" onclick={() => jogo.resolverAcao(a.id, dt)} aria-label="Rolar contra DT {dt}">{dt}</button>{/each}
            <input type="number" min="1" max="99" aria-label="Outra DT" placeholder="Outra" bind:value={outra[a.id]} onkeydown={(e) => e.key === 'Enter' && outra[a.id] && jogo.resolverAcao(a.id, outra[a.id]!)} />
            {#if outra[a.id]}<button onclick={() => jogo.resolverAcao(a.id, outra[a.id]!)}>Rolar</button>{/if}
          </div>
        {/if}
        <div class="lado">
          {#if a.pericia && !a.poder}<button onclick={() => jogo.resolverAcao(a.id, null)} title="A ação se gasta, sem dados">Sem teste</button>{/if}
          <button onclick={() => jogo.devolverAcao(a.id)} title="A pessoa escolhe outra coisa">Devolver</button>
        </div>
      {/if}
    </section>
  {/each}

  {#if !fim}
    <ul>
      {#each i.quem as q (q.ficha)}
        {@const espera = i.pedidos.some((p) => p.ficha === q.ficha)}
        <li>
          <span class="nome">{q.nome}</span>
          {#if espera}<small>espera você</small>
          {:else if podeAgir(i, q.ficha)}<button onclick={() => (porEle = porEle === q.ficha ? '' : q.ficha)} aria-expanded={porEle === q.ficha} aria-label="Escolher por {q.nome}">Escolher por ele</button>
          {:else}<small>já agiu</small><button onclick={() => jogo.maisUmaAcao(q.ficha)} aria-label="Mais uma ação para {q.nome}">Mais uma ação</button>{/if}
        </li>
        {#if porEle === q.ficha && podeAgir(i, q.ficha)}
          <li><FormAcao ficha={q} aliados={i.quem.filter((x) => x.ficha !== q.ficha)} pericias={periciasDe(q.ficha)} bonus={bonusDaAcao(i, { ficha: q.ficha, tipo: 'procurar' })} acoes={acoesDaInvestigacao(i)} interrupcao={!!i.imprevistos?.some((x) => x.d === 3 && !x.feito)} poderes={jogo.poderes(q.ficha)} enviar={(a) => (jogo.pedirAcao(a), (porEle = ''))} /></li>
        {/if}
        {#if jogo.poderes(q.ficha).some((p) => !p.acao)}<li><PoderesDaCena poderes={jogo.poderes(q.ficha)} usar={(p) => jogo.usarPoder(q.ficha, p.chave)} /></li>{/if}
      {/each}
    </ul>
    <button class:botao-primario={todosAgiram(i)} onclick={() => jogo.proximaRodada()}>{i.rodada >= rodadasDisponiveis(i) ? 'Acabou o tempo' : 'Próxima rodada'}</button>
  {/if}

  {#if pistasAchadas.length}
    <h3>O que já aconteceu</h3>
    <ul>
      {#each pistasAchadas as f (f.id)}
        <li class="feito">
          <span><small>R{f.rodada}</small> {f.nome}: {nomeDaAcao(f.tipo).toLowerCase()}{f.pericia ? ` com ${nomePericia(f.pericia)}` : ''}{#if f.total !== null}, <span class={f.passou ? 'passou' : 'falhou'}>{f.total}, {f.passou ? 'passou' : 'falhou'}</span>{/if}{#if f.nota}<small>{' '}({f.nota})</small>{/if}</span>
          {#if !['facilitar', 'ajudar', 'resolver'].includes(f.tipo)}<button onclick={() => (pistaDe = pistaDe === f.id ? '' : f.id)} aria-expanded={pistaDe === f.id}><Icone nome="dossie" tamanho={14} /> Dar uma pista</button>{/if}
          {#if pistaDe === f.id}
            <form onsubmit={(e) => (e.preventDefault(), entregar(f))}>
              <textarea rows="3" maxlength={LETRAS_CARTAO} bind:value={pista} aria-label="A pista" placeholder="O que {f.nome} descobriu"></textarea>
              <button class="botao-primario" disabled={!pista.trim()}>Colocar no quadro do caso</button>
            </form>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if !fim}<button onclick={encerrar}>Encerrar a investigação</button>{/if}
{/if}

<style>
  label:not(.opcao),
  form,
  .pedido {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  form {
    flex: 1 1 100%;
  }
  :is(label, form) > :is(input:not([type='checkbox']), select, textarea) {
    width: 100%;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .pedido {
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    overflow-wrap: anywhere;
  }
  .imprevisto {
    border-color: var(--aviso);
  }
  q {
    color: var(--texto-suave);
  }
  .rodada {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
  }
  .rodada strong {
    flex: 1 1 100%;
    overflow-wrap: anywhere;
  }
  .rodada span {
    flex: 1;
  }
  .dts {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .dts > :is(button, input) {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: var(--space-1);
  }
  .lado {
    display: flex;
    gap: var(--space-2);
  }
  .lado button {
    flex: 1;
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
  }
  li > :global(form) {
    flex: 1 1 100%;
  }
  .nome,
  .feito > span {
    flex: 1 1 100px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  h3,
  p {
    margin: 0;
  }
  h3 {
    font-size: var(--texto-m);
  }
  small,
  .fraco {
    color: var(--texto-suave);
  }
  .acabou {
    padding: var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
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
    gap: var(--space-1);
    min-height: 36px;
  }
</style>
