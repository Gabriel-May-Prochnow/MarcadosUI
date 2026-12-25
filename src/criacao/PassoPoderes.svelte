<script lang="ts">
  import { CUSTO_CIRCULO } from '../lib/regras'
  import { NEX_TRILHA } from '../lib/catalogo/criacao'
  import type { PoderCatalogo } from '../lib/catalogo'
  import {
    circuloMaximo,
    circulosDemais,
    conferirRequisito,
    cotaRituais,
    criacaoDaClasse,
    opcoesDaVaga,
    poderPorId,
    poderesDaFicha,
    ritualPorId,
    trilhasDaClasse,
    vagasDePoder,
    type VagaPoder,
  } from '../lib/criacao'
  import { elementoDe, NEX_AFINIDADE } from '../lib/temas'
  import Catalogo, { type AbaCatalogo } from '../componentes/Catalogo.svelte'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import EscolhaAfinidade from './EscolhaAfinidade.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import { mostrarEscolhida } from './mostrar'
  import { alternar, escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const classe = $derived(criacaoDaClasse(e))
  const trilhas = $derived(trilhasDaClasse(e.classe))
  const vagas = $derived(vagasDePoder(e))
  /** Os da trilha aparecem dentro dela, então não se repetem aqui. */
  const recebidos = $derived(poderesDaFicha(e).filter((p) => !p.vaga && p.poder.tipo !== 'trilha'))
  let listaTrilhas: HTMLElement | undefined = $state()
  function usarTrilha(trilha: string) {
    escolher({ trilha })
    mostrarEscolhida(listaTrilhas)
  }

  // ---------- Escolha do poder de uma vaga ----------
  let vagaAberta = $state<VagaPoder | null>(null)
  const opcoes = $derived(vagaAberta ? opcoesDaVaga(e, vagaAberta) : [])
  const abas = $derived.by(() => {
    const todas: AbaCatalogo<PoderCatalogo>[] = [
      { nome: `Poderes de ${e.classe}`, filtro: (p) => p.tipo === 'classe' && p.classe === e.classe },
      { nome: `Poderes de ${classe?.versatilidade}`, filtro: (p) => p.tipo === 'classe' && p.classe !== e.classe },
      { nome: 'Outra trilha', filtro: (p) => p.tipo === 'trilha' },
      { nome: 'Poderes gerais', filtro: (p) => p.tipo === 'geral' },
      {
        nome: vagaAberta?.tipo === 'paranormal' ? 'Paranormais' : 'Paranormais (Transcender)',
        filtro: (p) => p.tipo === 'paranormal',
        chips: ['Conhecimento', 'Energia', 'Morte', 'Sangue'].map((el) => ({ nome: el, filtro: (p: PoderCatalogo) => !!p.elemento?.includes(el) })),
      },
    ]
    return todas.filter((a) => opcoes.some(a.filtro))
  })
  const situacao = (p: PoderCatalogo) => conferirRequisito(p, e, vagaAberta!)
  function etiqueta(p: PoderCatalogo) {
    const partes = [p.tipo === 'trilha' ? p.trilha : p.tipo === 'paranormal' ? p.elemento : '']
    if (p.requisitos) partes.push({ ok: `Pede ${p.requisitos}`, falta: `Falta: ${p.requisitos}`, conferir: `Confira: ${p.requisitos}` }[situacao(p)])
    return partes.filter(Boolean).join(' · ')
  }
  function usar(p: PoderCatalogo) {
    if (!vagaAberta) return
    escolher({ poderes: { ...e.poderes, [vagaAberta.chave]: p.id } })
    vagaAberta = null
  }
  function tirar(chave: string) {
    const { [chave]: _, ...poderes } = e.poderes
    escolher({ poderes })
  }

  // ---------- Rituais ----------
  let rituaisAbertos = $state(false)
  const cota = $derived(cotaRituais(e))
  const rituais = $derived(e.rituais.map((id) => ritualPorId(id)!).sort((a, b) => a.circulo - b.circulo || a.nome.localeCompare(b.nome, 'pt-BR')))
</script>

{#if !classe}
  <p class="painel">Escolha a classe primeiro: os poderes dependem dela. <a href="#/criar/classe">Ir para Classe</a></p>
{/if}

{#if classe && e.nex >= NEX_TRILHA}
  <section class="painel">
    <h2 class="titulo-secao">Trilha</h2>
    <div class="trilhas" bind:this={listaTrilhas}>
      {#each trilhas as t (t.nome)}
        {@const escolhida = t.nome === e.trilha}
        <article class:escolhida>
          <button type="button" aria-pressed={escolhida} onclick={() => usarTrilha(t.nome)}>
            <strong>{t.nome}{#if escolhida}<Icone nome="check" tamanho={18} />{/if}</strong>
            {#if !escolhida}<small>{t.poderes.map((p) => p.nome).join(' · ')}</small>{/if}
          </button>
          {#if escolhida}
            <div class="da-trilha">
              {#each t.poderes as p (p.id)}
                <TextoPoder poder={p} motivo={e.nex >= p.nex! ? `NEX ${p.nex}%` : `Só no NEX ${p.nex}%`} inteiro />
              {/each}
            </div>
          {/if}
        </article>
      {/each}
    </div>
  </section>
{/if}

{#if e.nex >= NEX_AFINIDADE}<EscolhaAfinidade />{/if}

{#if vagas.length}
  <section class="painel">
    <h2 class="titulo-secao">Poderes para escolher</h2>
    <ul class="vagas">
      {#each vagas as v (v.chave)}
        {@const p = poderPorId(e.poderes[v.chave] ?? '')}
        <li>
          <span class="nex">{v.nex}%</span>
          <div class="corpo">
            {#if p}
              <TextoPoder poder={p} motivo={v.titulo} />
              {#if p.requisitos}
                {@const s = conferirRequisito(p, e, v)}
                {#if s !== 'ok'}<p class="requisito">{s === 'falta' ? 'Falta o pré-requisito' : 'Confira o pré-requisito'}: {p.requisitos}</p>{/if}
              {/if}
            {:else}
              <strong>{v.titulo}</strong>
              {#if v.tipo === 'versatilidade'}<small>Um poder da classe ou o primeiro poder de outra trilha</small>{/if}
            {/if}
          </div>
          <button type="button" class:botao-primario={!p} onclick={() => (vagaAberta = v)} aria-label="{p ? 'Trocar' : 'Escolher'}: {v.titulo}, NEX {v.nex}%">{p ? 'Trocar' : 'Escolher'}</button>
          {#if p}
            <button type="button" class="botao-icone" onclick={() => tirar(v.chave)} title="Tirar" aria-label="Tirar {p.nome}"><Icone nome="fechar" tamanho={16} /></button>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if classe?.rituais && !cota}
  <section class="painel">
    <h2 class="titulo-secao">Rituais</h2>
    <p class="sem-rituais">{e.classe} começa a aprender rituais no NEX 10%.</p>
  </section>
{/if}

{#if cota}
  <section class="painel">
    <div class="topo">
      <h2 class="titulo-secao">Rituais</h2>
      <button type="button" class:botao-primario={rituais.length < cota.total} onclick={() => (rituaisAbertos = true)}><Icone nome="mais" tamanho={14} /> Escolher rituais</button>
    </div>
    <p class="conta" class:falta={rituais.length !== cota.total || circulosDemais(e).length > 0} aria-live="polite">
      <b>{Math.abs(cota.total - rituais.length)}</b> {rituais.length > cota.total ? 'a mais' : 'para escolher'}{#each [2, 3, 4] as c (c)}{#if cota.doCirculo[c - 1]}, no máximo {cota.doCirculo[c - 1]} de {c}º círculo{c < 4 ? ' ou maior' : ''}{/if}{/each}
    </p>
    <ul class="rituais">
      {#each rituais as r (r.id)}
        {@const el = elementoDe(r.elemento)}
        <li>
          {#if el}<span style:color="var(--el-{el})"><Simbolo elemento={el} tamanho={18} /></span>{/if}
          <span class="corpo"><strong>{r.nome}</strong> <small>{r.elemento} {r.circulo} · {CUSTO_CIRCULO[r.circulo]} PE</small></span>
          <button type="button" class="botao-icone" onclick={() => escolher({ rituais: alternar(e.rituais, r.id) })} title="Tirar" aria-label="Tirar {r.nome}"><Icone nome="fechar" tamanho={16} /></button>
        </li>
      {/each}
    </ul>
  </section>
{/if}

{#if recebidos.length}
  <section class="painel">
    <h2 class="titulo-secao">Você já recebe</h2>
    <div class="recebidos">
      {#each recebidos as r (r.poder.id)}<TextoPoder poder={r.poder} motivo={r.motivo} />{/each}
    </div>
  </section>
{/if}

{#if vagaAberta}
  <Catalogo
    aberto
    titulo="{vagaAberta.titulo}, NEX {vagaAberta.nex}%"
    onfechar={() => (vagaAberta = null)}
    entradas={opcoes}
    {abas}
    {etiqueta}
    onadicionar={usar}
    comNaoOficiais={!!classe?.versatilidade}
  >
    {#snippet detalhes(p)}
      <dl>
        {#if p.requisitos}<dt>Pré-requisito</dt><dd>{p.requisitos}</dd>{/if}
        {#if p.custo}<dt>Custo</dt><dd>{p.custo}</dd>{/if}
        {#if p.tipo === 'paranormal' && vagaAberta?.tipo !== 'paranormal'}<dt>Preço</dt><dd>Não recebe a Sanidade deste aumento de NEX</dd>{/if}
      </dl>
    {/snippet}
  </Catalogo>
{/if}

<CatalogoRituais
  aberto={rituaisAbertos}
  onfechar={() => (rituaisAbertos = false)}
  jaAdicionados={new Set(e.rituais)}
  circuloMaximo={circuloMaximo(e.nex)}
  onadicionar={(r) => !e.rituais.includes(r.id) && escolher({ rituais: [...e.rituais, r.id] })}
/>

<style>
  section {
    margin-bottom: var(--space-3);
  }
  small {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  .trilhas {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    grid-auto-flow: dense;
    gap: var(--space-2);
  }
  article {
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio);
    background: var(--bg-campo);
    scroll-margin: 90px;
  }
  /* A escolhida ocupa a linha toda e mostra os poderes dentro dela. */
  article.escolhida {
    grid-column: 1 / -1;
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  article button {
    display: grid;
    align-content: start;
    gap: 2px;
    width: 100%;
    height: 100%;
    padding: var(--space-3);
    border: none;
    background: none;
    text-align: left;
  }
  .escolhida button,
  .escolhida button:hover:not(:disabled) {
    height: auto;
    background: none;
  }
  article button strong {
    display: flex;
    justify-content: space-between;
  }
  .da-trilha {
    display: grid;
    gap: var(--space-3);
    margin: 0 var(--space-3);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--borda);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .corpo {
    flex: 1;
    min-width: 0;
  }
  .corpo > strong {
    display: block;
  }
  .rituais .corpo > strong {
    display: inline;
  }
  .nex {
    min-width: 42px;
    font-weight: 700;
    color: var(--texto-suave);
  }
  .requisito {
    margin: var(--space-1) 0 0;
    color: var(--aviso);
  }
  .topo {
    display: flex;
    justify-content: space-between;
    align-items: start;
  }
  .sem-rituais {
    margin: 0;
  }
  .conta {
    color: var(--texto-suave);
  }
  .conta.falta {
    color: var(--aviso);
  }
  .recebidos {
    display: grid;
    gap: var(--space-3);
  }
</style>
