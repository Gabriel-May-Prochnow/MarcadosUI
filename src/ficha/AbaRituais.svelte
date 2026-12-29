<script lang="ts">
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novoRitual, type Ritual } from '../lib/esquema'
  import { usarRitual } from '../lib/rolagens'
  import { FORMAS_RITUAL as FORMAS, formasDoRitual, NOMES_FORMAS, recursoDoGasto } from '../lib/gasto'
  import { alternarOpcaoDoRitual, contaDoRitual, opcoesDoRitual } from '../lib/conjurar'
  import NestaCena from './NestaCena.svelte'
  import Automaticas from './Automaticas.svelte'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { expressaoValida } from '../lib/dados'
  import { ALCANCES_RITUAL, CUSTO_CIRCULO, ELEMENTOS, EXECUCOES, LIMITE_NOME } from '../lib/regras'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import ModoTeste from './ModoTeste.svelte'
  import MenuTeste from './MenuTeste.svelte'
  import { ritualDoCatalogo, type RitualCatalogo } from '../lib/catalogo'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)
  let filtro = $state('')

  const sigla = $derived(recursoDoGasto(agente).sigla)

  /** Ampliar, Acelerar, Pagar com Vida...: marcadas num ritual, valem para uma conjuração. */
  const opcoes = $derived(opcoesDoRitual(agente))
  let aberto = $state('')
  let marcadas = $state<string[]>([])
  const nomesDasOpcoes = $derived([...new Set(opcoes.map((o) => o.nome))])
  const doRitual = (r: Ritual) => (aberto === r.id ? marcadas : [])
  function abrirOpcoes(r: Ritual) {
    aberto = aberto === r.id ? '' : r.id
    marcadas = []
  }
  async function conjurar(r: Ritual, f: (typeof FORMAS)[number]) {
    if (await usarRitual(r, f, [...doRitual(r)])) marcadas = []
  }
  const precos = (c: { pe: number; pv: number }) => [c.pe || !c.pv ? `${c.pe} ${sigla}` : '', c.pv ? `${c.pv} PV` : ''].filter(Boolean).join(' + ')

  const rituais = $derived(
    ordenarPorNome(
      agente.rituals.list.filter((r) => contemTexto(`${r.name} ${r.element}`, filtro)),
      (r) => r.name,
    ),
  )

  function definirDt(valor: number) {
    if (!Number.isFinite(valor)) return
    const v = Math.trunc(valor)
    agente.rituals.dt = v === calc.dtRituaisCalculada ? null : v
  }

  // ---------- Catálogo ----------
  let catalogoAberto = $state(false)
  const naFicha = $derived(new Set(agente.rituals.list.map((r) => r.catalogId).filter(Boolean)))

  function usarDoCatalogo(r: RitualCatalogo) {
    rascunho = { ...ritualDoCatalogo(r), description: descricaoDe(r.id) }
    editandoId = null
    catalogoAberto = false
  }

  /** Opções de um select, incluindo o valor atual se ele não estiver na lista. */
  const comAtual = (lista: string[], atual: string) => (atual && !lista.includes(atual) ? [...lista, atual] : lista)

  // ---------- Formulário ----------
  let rascunho = $state<Ritual | null>(null)
  let editandoId = $state<string | null>(null)
  const formasValidas = $derived(
    !rascunho || FORMAS.every((f) => !rascunho!.forms[f].trim() || expressaoValida(rascunho!.forms[f])),
  )

  function abrirNovo() {
    rascunho = novoRitual()
    editandoId = null
  }

  function abrirEdicao(r: Ritual) {
    rascunho = structuredClone($state.snapshot(r)) as Ritual
    editandoId = r.id
  }

  function salvar() {
    if (!rascunho) return
    const copia = $state.snapshot(rascunho) as Ritual
    const i = agente.rituals.list.findIndex((r) => r.id === editandoId)
    if (i >= 0) agente.rituals.list[i] = copia
    else agente.rituals.list.push(copia)
    rascunho = null
  }

  async function remover(r: Ritual) {
    if (!(await confirmar(`Remover o ritual "${r.name || 'sem nome'}"?`, { botao: 'Remover', perigo: true }))) return
    agente.rituals.list = agente.rituals.list.filter((x) => x.id !== r.id)
  }
</script>

<div class="topo">
  <label class="dt">
    <span class="rotulo">DT de rituais</span>
    <input
      type="number"
      value={calc.dtRituais}
      onchange={(e) => definirDt(e.currentTarget.valueAsNumber)}
      class:manual={agente.rituals.dt !== null}
      title="Pela regra: 10 + limite de PE ({calc.limitePe}) + PRE ({agente.attributes.PRE}) = {calc.dtRituaisCalculada}"
    />
  </label>
  {#if agente.rituals.dt !== null}
    <button class="botao-icone" onclick={() => (agente.rituals.dt = null)} title="Voltar ao valor calculado">
      <Icone nome="reset" tamanho={16} />
    </button>
  {/if}
  <label class="ocultismo">
    <input
      type="checkbox"
      checked={ficha.testeExigido || agente.optionalRules.ritualTest}
      disabled={ficha.testeExigido}
      onchange={(e) => (agente.optionalRules.ritualTest = e.currentTarget.checked)}
    />
    <span>
      <strong>Teste de Ocultismo ao conjurar</strong>
      <small>{ficha.testeExigido ? 'O mestre exige nesta campanha.' : 'Falhar custa Sanidade.'}</small>
    </span>
  </label>
</div>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Filtrar rituais" bind:value={filtro} />
  <button onclick={() => (catalogoAberto = true)}><Icone nome="livro" tamanho={14} /> Adicionar do catálogo</button>
  <button class="botao-primario" onclick={abrirNovo}><Icone nome="mais" tamanho={14} /> Novo ritual</button>
  <MenuTeste />
</div>
<ModoTeste {sigla} />
<NestaCena soNoCelular />
<Automaticas />

<CatalogoRituais aberto={catalogoAberto} onfechar={() => (catalogoAberto = false)} jaAdicionados={naFicha} onadicionar={usarDoCatalogo} />

<div class="lista">
  {#each rituais as r (r.id)}
    <Card titulo={r.name} elemento={r.element} resumo="{r.circle}º círculo · {precos(contaDoRitual(agente, r, 'normal'))}">
      {#snippet uso()}
        <div class="conjurar">
        {#if opcoes.length}
          <button class="abrir-opcoes" aria-expanded={aberto === r.id} onclick={() => abrirOpcoes(r)} aria-label="{nomesDasOpcoes.join(' ou ')} em {r.name || 'ritual'}">
            <Icone nome="raio" tamanho={16} /> <span>{nomesDasOpcoes.length > 2 ? `${nomesDasOpcoes.slice(0, 2).join(', ')} e mais ${nomesDasOpcoes.length - 2}` : nomesDasOpcoes.join(' ou ')}</span> <span class="seta"><Icone nome="chevron" tamanho={14} /></span>
          </button>
          {#if aberto === r.id}
            <div class="opcoes" role="group" aria-label="Ao conjurar {r.name || 'o ritual'}">
              {#each opcoes as o (o.id)}
                <button aria-pressed={marcadas.includes(o.id)} onclick={() => (marcadas = alternarOpcaoDoRitual(marcadas, o.id))}>
                  <span><strong>{o.rotulo}</strong> <small>{o.dica}</small></span>
                  {#if o.custo}<b>+{o.custo} {sigla}</b>{/if}
                </button>
              {/each}
            </div>
          {/if}
        {/if}
        <div class="formas">
        {#each formasDoRitual(r) as f (f)}
          {@const conta = contaDoRitual(agente, r, f, doRitual(r))}
          {@const custo = precos(conta)}
          {@const efeito = `${r.forms[f]}${conta.dano ? `+${conta.dano}` : ''}`}
          <button
            class="forma"
            onclick={() => conjurar(r, f)}
            aria-label="Usar {r.name || 'ritual'}, forma {NOMES_FORMAS[f]}: {custo}{r.forms[f].trim() ? ` e rolar ${efeito}` : ''}"
          >
            <span class="nome-forma">{NOMES_FORMAS[f]} <b class="custo">{custo}</b></span>
            <span class="efeito">{#if r.forms[f].trim()}<Icone nome="d20" tamanho={14} /> {efeito}{:else}Usar{/if}</span>
          </button>
        {/each}
        </div>
        </div>
      {/snippet}
      {#snippet detalhes()}
        {@const conta = contaDoRitual(agente, r, 'normal')}
        <p class="elemento">{r.element} {r.circle}</p>
        <dl>
          <dt>Custo</dt>
          <dd>{conta.custo} {sigla}</dd>
          {#if conta.dt}<dt>DT</dt><dd>{calc.dtRituais + conta.dt}</dd>{/if}
          {#if conta.automaticos.length}<dt>Já somado</dt><dd>{conta.automaticos.join('; ')}</dd>{/if}
          <dt>Execução</dt><dd>{r.execution}</dd>
          <dt>Alcance</dt><dd>{r.range}</dd>
          {#if r.target}<dt>Alvo</dt><dd>{r.target}</dd>{/if}
          {#if r.area}<dt>Área</dt><dd>{r.area}</dd>{/if}
          {#if r.duration}<dt>Duração</dt><dd>{r.duration}</dd>{/if}
          {#if r.resistance}<dt>Resistência</dt><dd>{r.resistance}</dd>{/if}
          {#if r.effect}<dt>Efeito</dt><dd>{r.effect}</dd>{/if}
        </dl>
        {#if r.description}<p class="texto">{r.description}</p>{/if}
        {#if r.reference}<p class="referencia">{r.reference}</p>{/if}
        {#if r.extraCost.discente}<p><strong>Discente (+{r.extraCost.discente} PE)</strong></p>{/if}
        {#if r.extraCost.verdadeiro}<p><strong>Verdadeiro (+{r.extraCost.verdadeiro} PE)</strong></p>{/if}
      {/snippet}
      {#snippet acoes()}
        <button onclick={() => abrirEdicao(r)}><Icone nome="lapis" tamanho={14} /> Editar</button>
        <button class="botao-perigo" onclick={() => remover(r)}><Icone nome="lixeira" tamanho={14} /> Remover</button>
      {/snippet}
    </Card>
  {:else}
    <p class="vazio">{filtro ? 'Nenhum ritual encontrado.' : 'Nenhum ritual ainda.'}</p>
  {/each}
</div>

<Modal
  aberto={rascunho !== null}
  titulo={editandoId ? 'Editar ritual' : 'Novo ritual'}
  onfechar={() => (rascunho = null)}
  largura="720px"
>
  {#if rascunho}
    <form id="form-ritual" class="grade-form" onsubmit={(e) => (e.preventDefault(), salvar())}>
      <label class="largo">
        <span class="rotulo">Nome</span>
        <input bind:value={rascunho.name} required maxlength={LIMITE_NOME} />
      </label>
      <label>
        <span class="rotulo">Elemento</span>
        <select bind:value={rascunho.element}>
          {#each ELEMENTOS as el (el)}<option>{el}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Círculo</span>
        <select bind:value={rascunho.circle}>
          {#each [1, 2, 3, 4] as c (c)}<option value={c}>{c}º ({CUSTO_CIRCULO[c]} PE)</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Execução</span>
        <select bind:value={rascunho.execution}>
          {#each comAtual(EXECUCOES, rascunho.execution) as ex (ex)}<option>{ex}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Alcance</span>
        <select bind:value={rascunho.range}>
          {#each comAtual(ALCANCES_RITUAL, rascunho.range) as a (a)}<option>{a}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Custo (PE)</span>
        <CampoNumero bind:valor={rascunho.cost} nulo min={0} placeholder="{CUSTO_CIRCULO[rascunho.circle]} (do círculo)" />
      </label>
      <label><span class="rotulo">Alvo</span><input bind:value={rascunho.target} /></label>
      <label><span class="rotulo">Área</span><input bind:value={rascunho.area} /></label>
      <label><span class="rotulo">Duração</span><input bind:value={rascunho.duration} /></label>
      <label><span class="rotulo">Resistência</span><input bind:value={rascunho.resistance} /></label>
      <label class="largo"><span class="rotulo">Efeito</span><input bind:value={rascunho.effect} /></label>
      {#each FORMAS as f (f)}
        <label>
          <span class="rotulo">Dados {NOMES_FORMAS[f]}</span>
          <input
            bind:value={rascunho.forms[f]}
            placeholder="ex.: 3d8+3"
            class:invalido={rascunho.forms[f].trim() && !expressaoValida(rascunho.forms[f])}
          />
        </label>
      {/each}
      <label>
        <span class="rotulo">Custo extra Discente (PE)</span>
        <CampoNumero bind:valor={rascunho.extraCost.discente} min={0} />
      </label>
      <label>
        <span class="rotulo">Custo extra Verdadeiro (PE)</span>
        <CampoNumero bind:valor={rascunho.extraCost.verdadeiro} min={0} />
      </label>
      <label class="largo">
        <span class="rotulo">Referência</span>
        <input bind:value={rascunho.reference} placeholder="Ex.: Livro básico, p. 124" />
      </label>
      <label class="largo">
        <span class="rotulo">Descrição</span>
        <textarea rows="6" bind:value={rascunho.description} placeholder="Escreva com suas palavras o que o ritual faz"></textarea>
      </label>
      {#if !formasValidas}
        <p class="largo erro">Use expressões como 3d8+3 nos campos de dados.</p>
      {/if}
    </form>
  {/if}
  {#snippet rodape()}
    <button onclick={() => (rascunho = null)}>Cancelar</button>
    <button class="botao-primario" type="submit" form="form-ritual" disabled={!formasValidas}>
      {editandoId ? 'Salvar' : 'Adicionar'}
    </button>
  {/snippet}
</Modal>

<style>
  .topo {
    display: flex;
    align-items: flex-end;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .dt {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .dt input {
    width: 5em;
    font-size: var(--texto-g);
    font-weight: 700;
  }
  .ocultismo {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    margin-left: var(--space-3);
    line-height: 1.25;
  }
  .ocultismo input {
    flex: none;
  }
  .ocultismo span {
    display: flex;
    flex-direction: column;
  }
  .ocultismo small {
    color: var(--texto-suave);
  }
  .manual {
    border-color: var(--aviso);
  }
  .barra-ferramentas button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .conjurar {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .formas {
    display: flex;
    gap: 6px;
  }
  .abrir-opcoes {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    text-align: left;
  }
  .abrir-opcoes span:not(.seta) {
    flex: 1;
  }
  .abrir-opcoes :global(svg) {
    flex: none;
  }
  .seta {
    display: inline-grid;
    transform: rotate(-90deg);
    transition: transform 0.15s;
  }
  [aria-expanded='true'] .seta {
    transform: none;
  }
  .opcoes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: 6px;
  }
  .opcoes button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: 48px;
    text-align: left;
    line-height: 1.25;
  }
  .opcoes button span {
    display: flex;
    flex-direction: column;
  }
  .opcoes small {
    color: var(--texto-suave);
  }
  .opcoes b {
    white-space: nowrap;
  }
  .opcoes [aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .forma {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    min-height: 48px;
    padding: 4px 6px;
    line-height: 1.2;
  }
  .nome-forma {
    font-size: 12px;
    color: var(--texto-suave);
  }
  .custo {
    color: var(--texto);
    white-space: nowrap;
  }
  .efeito {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .elemento {
    font-weight: 700;
    color: var(--el, var(--destaque-forte));
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0 0 var(--space-2);
  }
  dt {
    color: var(--texto-fraco);
  }
  dd {
    margin: 0;
    color: var(--texto);
  }
  .texto {
    white-space: pre-wrap;
  }
  .referencia {
    font-size: var(--texto-p);
    color: var(--texto-fraco);
    margin: var(--space-1) 0 0;
  }
  .invalido {
    border-color: var(--perigo);
  }
  .erro {
    color: var(--perigo);
    margin: 0;
  }
</style>
