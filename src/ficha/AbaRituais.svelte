<script lang="ts">
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novoRitual, type Ritual } from '../lib/esquema'
  import { NOMES_FORMAS, rolarRitual, type FormaRitual } from '../lib/rolagens'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { expressaoValida } from '../lib/dados'
  import { ALCANCES_RITUAL, CUSTO_CIRCULO, ELEMENTOS, EXECUCOES } from '../lib/regras'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Catalogo, { type AbaCatalogo } from '../componentes/Catalogo.svelte'
  import { RITUAIS, ritualDoCatalogo, type RitualCatalogo } from '../lib/catalogo'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)
  let filtro = $state('')

  const FORMAS: FormaRitual[] = ['normal', 'discente', 'verdadeiro']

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
  const CIRCULOS = [1, 2, 3, 4].map((c) => ({ nome: `${c}º círculo`, filtro: (r: RitualCatalogo) => r.circulo === c }))
  // "Varia" (ex.: Amaldiçoar Arma) aparece em todos os elementos exceto Medo.
  const doElemento = (el: string) => (r: RitualCatalogo) =>
    r.elemento === el || (r.elemento === 'Varia' && el !== 'Medo')
  const abasCatalogo: AbaCatalogo<RitualCatalogo>[] = [
    { nome: 'Todos', filtro: () => true, chips: CIRCULOS },
    ...['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Medo'].map((el) => ({
      nome: el,
      filtro: doElemento(el),
      chips: CIRCULOS,
    })),
  ]
  const etiquetaRitual = (r: RitualCatalogo) => `${r.elemento} ${r.circulo}`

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
</div>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Filtrar rituais" bind:value={filtro} />
  <button onclick={() => (catalogoAberto = true)}><Icone nome="livro" tamanho={14} /> Adicionar do catálogo</button>
  <button class="botao-primario" onclick={abrirNovo}><Icone nome="mais" tamanho={14} /> Novo ritual</button>
</div>

<Catalogo
  aberto={catalogoAberto}
  titulo="Adicionar ritual do catálogo"
  onfechar={() => (catalogoAberto = false)}
  entradas={RITUAIS}
  abas={abasCatalogo}
  etiqueta={etiquetaRitual}
  jaAdicionados={naFicha}
  onadicionar={usarDoCatalogo}
>
  {#snippet detalhes(r)}
    {@const formas = r.formas ?? ['', '', '']}
    {@const extra = r.custoExtra ?? [0, 0]}
    <dl>
      <dt>Custo</dt><dd>{CUSTO_CIRCULO[r.circulo]} PE</dd>
      <dt>Execução</dt><dd>{r.execucao}</dd>
      <dt>Alcance</dt><dd>{r.alcance}</dd>
      {#if r.alvo}<dt>Alvo</dt><dd>{r.alvo}</dd>{/if}
      {#if r.area}<dt>Área</dt><dd>{r.area}</dd>{/if}
      {#if r.efeito}<dt>Efeito</dt><dd>{r.efeito}</dd>{/if}
      {#if r.duracao}<dt>Duração</dt><dd>{r.duracao}</dd>{/if}
      {#if r.resistencia}<dt>Resistência</dt><dd>{r.resistencia}</dd>{/if}
      {#if formas[0]}<dt>Dados</dt><dd>{formas[0]}</dd>{/if}
      {#if extra[0]}<dt>Discente</dt><dd>+{extra[0]} PE{formas[1] ? ` · ${formas[1]}` : ''}</dd>{/if}
      {#if extra[1]}<dt>Verdadeiro</dt><dd>+{extra[1]} PE{formas[2] ? ` · ${formas[2]}` : ''}</dd>{/if}
    </dl>
  {/snippet}
</Catalogo>

<div class="lista">
  {#each rituais as r (r.id)}
    <Card titulo={r.name}>
      {#snippet cabecalho()}
        {#each FORMAS as f (f)}
          {#if r.forms[f].trim()}
            <button class="forma" onclick={() => rolarRitual(r, f)} title="Rolar forma {NOMES_FORMAS[f]}">
              <small>{NOMES_FORMAS[f]}</small>
              <span><Icone nome="d20" tamanho={12} /> {r.forms[f]}</span>
            </button>
          {/if}
        {/each}
      {/snippet}
      {#snippet detalhes()}
        <p class="elemento">{r.element} {r.circle}</p>
        <dl>
          <dt>Custo</dt>
          <dd>{CUSTO_CIRCULO[r.circle]} PE</dd>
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
        <input bind:value={rascunho.name} required />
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
  .manual {
    border-color: var(--pe);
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
  .forma {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 2px var(--space-2);
    line-height: 1.2;
  }
  .forma small {
    font-size: 10px;
    color: var(--texto-fraco);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .forma span {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-family: var(--fonte-mono);
    font-size: var(--texto-p);
  }
  .elemento {
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--san);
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
