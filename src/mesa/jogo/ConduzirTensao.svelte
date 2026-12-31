<script lang="ts" module>
  let nova = $state({ tipo: 'perseguicao' as 'perseguicao' | 'furtividade', nome: '', presa: true, dt: 20, duracao: 1, pericia: 'atletismo', dtFurtiva: 15, grupo: false })
  let escolhidos = $state.raw<string[] | null>(null)
</script>

<script lang="ts">
  // Perseguição e furtividade, para o mestre: começar, o que cada um escolheu, o acaso e a rodada.
  import { confirmar } from '../../lib/dialogos.svelte'
  import { doGrupo, podeAgirFurtivo, VISTO_DO_GRUPO } from '../../lib/mesa/furtividade'
  import { acabouACorrida, acoesDaCorrida, correndo, DTS_PERSEGUICAO, DURACOES, MEIOS, nomeDaCorrida, periciaServe } from '../../lib/mesa/perseguicao'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import { nomePericia, PERICIAS } from '../../lib/regras'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import FeitosDaCena from './FeitosDaCena.svelte'
  import PoderesDaCena from './PoderesDaCena.svelte'
  import FormCorrida from './FormCorrida.svelte'
  import FormFurtivo from './FormFurtivo.svelte'
  import Placar from './Placar.svelte'
  import QuemParticipa from './QuemParticipa.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  const cena = $derived(mestre.jogo.tensao)
  const t = $derived(cena.atual)
  let quem = $state<ReturnType<typeof QuemParticipa>>()
  /** Ficha por quem o mestre está escolhendo. */
  let porEle = $state('')
  const periciasDe = (id: string) => Object.entries(mestre.fichas.find((f) => f.id === id)?.pericias ?? {}).map(([chave, p]) => ({ chave, ...p }))

  function comecar() {
    const fichas = quem!.lista()
    const { meta, limite } = DURACOES[nova.duracao]
    if (nova.tipo === 'perseguicao') cena.comecarPerseguicao({ ...nova, meta, limite, fichas })
    else cena.comecarFurtividade({ nome: nova.nome, dt: nova.dtFurtiva, grupo: nova.grupo, fichas })
    nova.nome = ''
  }
  async function encerrar() {
    if (await confirmar(`Encerrar a ${t?.tipo === 'furtividade' ? 'cena de furtividade' : 'perseguição'}?`, { botao: 'Encerrar' })) cena.encerrar()
  }
</script>

{#if !t}
  <div class="dois" role="group" aria-label="Qual cena">
    <button aria-pressed={nova.tipo === 'perseguicao'} onclick={() => (nova.tipo = 'perseguicao')}>Perseguição</button>
    <button aria-pressed={nova.tipo === 'furtividade'} onclick={() => (nova.tipo = 'furtividade')}>Furtividade</button>
  </div>
  <label>Nome da cena <input bind:value={nova.nome} maxlength="80" placeholder={nova.tipo === 'perseguicao' ? 'Fuga do hospital' : 'Dentro do covil'} autocomplete="off" /></label>
  {#if nova.tipo === 'perseguicao'}
    <label>Os personagens <select bind:value={nova.presa}><option value={true}>Fogem</option><option value={false}>Perseguem</option></select></label>
    <label>Do outro lado <select bind:value={nova.dt}>{#each DTS_PERSEGUICAO as d (d.dt)}<option value={d.dt}>{d.nome}: DT {d.dt}</option>{/each}</select></label>
    <label>Duração <select bind:value={nova.duracao}>{#each DURACOES as d, i (d.nome)}<option value={i}>{d.nome}: {d.meta} sucessos antes de {d.limite} falhas</option>{/each}</select></label>
    <label>Como correm <select bind:value={nova.pericia}>{#each MEIOS as m (m.pericia)}<option value={m.pericia}>{m.nome}: {nomePericia(m.pericia)}</option>{/each}</select></label>
  {:else}
    <label>DT para se esconder e distrair <CampoNumero bind:valor={nova.dtFurtiva} min={5} max={60} /></label>
    <label class="opcao"><input type="checkbox" bind:checked={nova.grupo} /> Contar também o grupo: com {VISTO_DO_GRUPO} somados, todos os que têm visibilidade são vistos</label>
  {/if}
  <QuemParticipa bind:this={quem} {mestre} bind:escolhidos />
  <button class="botao-primario" disabled={!mestre.fichas.length || escolhidos?.length === 0} onclick={comecar}>Começar</button>
{:else if t.tipo === 'perseguicao'}
  {@const fim = acabouACorrida(t)}
  <strong>{t.nome || 'Perseguição'}</strong>
  <small>{fim ? 'Acabou para todos' : `Rodada ${t.rodada}`}, DT {t.dt}, {nomePericia(t.pericia)}</small>
  {#if !fim}
    {#if t.evento}
      <p class="evento">{t.evento.atalho ? 'Atalho' : 'Obstáculo'}: {t.evento.nome.toLowerCase()} ({t.evento.teste === 'FOR' ? 'Força' : nomePericia(t.evento.teste)}, DT {t.evento.dt}). <button disabled={cena.rolando} onclick={() => cena.surgeEvento(null)}>Tirar</button></p>
    {:else}
      <button disabled={cena.rolando} onclick={() => cena.surgeEvento()}>Sortear o que surge no caminho</button>
    {/if}
  {/if}
  <Placar corrida={t}>
    {#snippet depois(q)}
      {@const eu = t.quem.find((x) => x.ficha === q.ficha)}
      {#if eu && !eu.fim}
        <button class="escolha" aria-expanded={porEle === q.ficha} disabled={cena.rolando} onclick={() => (porEle = porEle === q.ficha ? '' : q.ficha)} aria-label="Escolher por {q.nome}">{eu.escolha ? `${nomeDaCorrida(eu.escolha.acao)}${eu.escolha.pericia !== t.pericia ? `, ${nomePericia(eu.escolha.pericia)}` : ''}` : 'Escolher por ele'}</button>
        {#if porEle === q.ficha}
          <div class="form"><FormCorrida ficha={eu} acoes={acoesDaCorrida(t, eu.ficha)} pericias={PERICIAS.map((x) => x.chave).filter((c) => periciaServe(t, c, eu.ficha))} principal={t.pericia} alvos={correndo(t).filter((x) => x !== eu && x.sucessos === eu.sucessos)} evento={t.evento} da={periciasDe(eu.ficha)} poderes={cena.poderesDe([eu.ficha])} enviar={(e) => (cena.correr(eu.ficha, e), (porEle = ''))} /><PoderesDaCena poderes={cena.poderesDe([eu.ficha])} usar={(p) => cena.usarPoder(eu.ficha, p.chave)} /></div>
        {/if}
      {/if}
    {/snippet}
  </Placar>
  {#if fim}
    <button class="botao-primario" onclick={() => cena.encerrar()}>Pronto</button>
  {:else}
    {@const faltam = correndo(t).filter((q) => !q.escolha).length}
    <button class:botao-primario={!faltam} disabled={cena.rolando} onclick={() => cena.resolverPerseguicao()}>{cena.rolando ? 'Rolando…' : faltam ? `Rolar a rodada (${faltam} sem escolher só ${faltam > 1 ? 'correm' : 'corre'})` : 'Rolar a rodada'}</button>
    <button onclick={encerrar}>Encerrar a perseguição</button>
  {/if}
  <FeitosDaCena feitos={t.feitos} />
{:else}
  <strong>{t.nome || 'Furtividade'}</strong>
  <small>Rodada {t.rodada}, DT {t.dt}{t.grupo ? `, grupo em ${doGrupo(t)} de ${VISTO_DO_GRUPO}` : ''}</small>
  {#if t.evento}<p class="evento">{t.evento}</p>{:else}<button onclick={() => cena.surgeAlgoz()}>Sortear o que o algoz faz</button>{/if}
  {#if t.perto}
    <div class="dois"><button class="botao-primario" onclick={() => cena.ficarImovel(true)}>Ficou imóvel: 1d6 mental</button><button onclick={() => cena.ficarImovel(false)}>Foi descoberto</button></div>
  {/if}
  <Placar furtivos={t.quem}>
    {#snippet depois(q)}
      {@const eu = t.quem.find((x) => x.ficha === q.ficha)}
      {#if eu}
        <button class="botao-icone" onclick={() => cena.mudarVisibilidade(q.ficha, -1)} aria-label="Menos visibilidade para {q.nome}">−</button>
        <button class="botao-icone" onclick={() => cena.mudarVisibilidade(q.ficha, 1)} aria-label="Mais visibilidade para {q.nome}">+</button>
        {#if podeAgirFurtivo(t, q.ficha)}<button class="escolha" aria-expanded={porEle === q.ficha} onclick={() => (porEle = porEle === q.ficha ? '' : q.ficha)} aria-label="Escolher por {q.nome}">Agir</button>
        {:else if !eu.visto}<button class="escolha" onclick={() => cena.maisUmaAcao(q.ficha)} aria-label="Mais uma ação para {q.nome}">Mais uma</button>{/if}
        {#if porEle === q.ficha && podeAgirFurtivo(t, q.ficha)}
          <div class="form"><FormFurtivo ficha={eu} grupo={t.quem.filter((x) => !x.visto)} distraiu={t.distraiu} parado={cena.rolando} poderes={cena.poderesDe([q.ficha])} enviar={(acao, alvo, poder) => (void cena.agir(q.ficha, acao, alvo, poder), (porEle = ''))} /><PoderesDaCena poderes={cena.poderesDe([q.ficha])} usar={(p) => cena.usarPoder(q.ficha, p.chave)} /></div>
        {/if}
      {/if}
    {/snippet}
  </Placar>
  <button class:botao-primario={t.quem.every((q) => q.agiu || q.visto)} disabled={cena.rolando} onclick={() => cena.proximaRodada()}>Fim da rodada: ver quem apareceu</button>
  <button onclick={encerrar}>Encerrar a cena</button>
  <FeitosDaCena feitos={t.feitos} />
{/if}

<style>
  .dois {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-1);
  }
  .dois [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
    background: var(--destaque-fundo);
  }
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  label > :is(select, input:not([type='checkbox'])) {
    width: 100%;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .evento {
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--aviso);
    border-radius: var(--raio);
  }
  .form {
    flex: 1 1 100%;
  }
  .escolha {
    padding-inline: var(--space-2);
  }
  small {
    color: var(--texto-suave);
  }
  button {
    min-height: 36px;
  }
</style>
