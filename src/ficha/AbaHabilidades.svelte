<script lang="ts">
  import { imagemDaFicha } from '../lib/foto'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novaHabilidade, type Automacao, type Habilidade } from '../lib/esquema'
  import { usarHabilidade } from '../lib/rolagens'
  import { custoDaHabilidade, custoSugerido, recursoDoGasto } from '../lib/gasto'
  import { ondeSeUsa } from '../lib/habilidadesClasse'
  import { acaoDaHabilidade } from '../lib/acoesDeHabilidade'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { ALVOS_AUTOMACAO, ELEMENTOS, LIMITE_NOME, nomePericia } from '../lib/regras'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import AcaoDaHabilidade from './AcaoDaHabilidade.svelte'
  import EscolhaDaHabilidade from './EscolhaDaHabilidade.svelte'
  import NestaCena from './NestaCena.svelte'
  import Automaticas from './Automaticas.svelte'
  import { anotarTreinos, automaticaDe, escolhaDe, ligarAutomatica, NOMES_ESCOLHA, periciaTreinada } from '../lib/habilidadesAutomaticas'
  import ModoTeste from './ModoTeste.svelte'
  import MenuTeste from './MenuTeste.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import CampoImagem from '../componentes/CampoImagem.svelte'
  import Catalogo, { type AbaCatalogo } from '../componentes/Catalogo.svelte'
  import { PODERES, etiquetaPoder, habilidadeDoCatalogo, type PoderCatalogo } from '../lib/catalogo'

  const agente = $derived(ficha.agente!)
  let filtro = $state('')
  const sigla = $derived(recursoDoGasto(agente).sigla)
  /** Quanto gastar quando não é o custo de sempre (habilidades que ficam mais fortes com mais PE). */
  let valores = $state<Record<string, number>>({})

  const habilidades = $derived(
    ordenarPorNome(
      agente.abilities.filter((h) => contemTexto(`${h.title} ${h.element} ${h.description}`, filtro)),
      (h) => h.title,
    ),
  )

  const nomeAlvo = (alvo: string) => ALVOS_AUTOMACAO.find((a) => a.chave === alvo)?.nome ?? alvo

  function descreverAutomacao(a: Automacao) {
    const partes = []
    if (a.perNex) partes.push(`${a.perNex > 0 ? '+' : ''}${a.perNex} por NEX`)
    if (a.flat) partes.push(`${a.flat > 0 ? '+' : ''}${a.flat}`)
    return `${nomeAlvo(a.target)}: ${partes.join(' e ') || '0'}`
  }

  // ---------- Catálogo ----------
  let catalogoAberto = $state(false)
  const naFicha = $derived(new Set(agente.abilities.map((h) => h.catalogId).filter(Boolean)))

  function abaDeClasse(classe: string, nomePoderes: string): AbaCatalogo<PoderCatalogo> {
    const daClasse = PODERES.filter((p) => p.classe === classe)
    const trilhas = [...new Set(daClasse.filter((p) => p.trilha).map((p) => p.trilha!))]
    const chips = [
      { nome: nomePoderes, filtro: (p: PoderCatalogo) => p.tipo === 'classe' },
      { nome: 'Habilidades de classe', filtro: (p: PoderCatalogo) => p.tipo === 'habilidade' },
      ...trilhas.map((t) => ({ nome: t, filtro: (p: PoderCatalogo) => p.trilha === t })),
    ].filter((c) => daClasse.some(c.filtro))
    return { nome: classe, filtro: (p) => p.classe === classe, chips }
  }

  const ELEMENTOS_PODER = ['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Varia']
  const abasCatalogo: AbaCatalogo<PoderCatalogo>[] = [
    abaDeClasse('Combatente', 'Poderes de Combatente'),
    abaDeClasse('Especialista', 'Poderes de Especialista'),
    abaDeClasse('Ocultista', 'Poderes de Ocultista'),
    abaDeClasse('Sobrevivente', 'Poderes de Sobrevivente'),
    // Classes do Homebrews 1.1 (não oficial): só aparecem com esse livro ligado.
    abaDeClasse('Arcano', 'Poderes de Arcano'),
    abaDeClasse('Holista', 'Poderes de Holista'),
    { nome: 'Origens', filtro: (p) => p.tipo === 'origem' },
    {
      nome: 'Poderes Paranormais',
      filtro: (p) => p.tipo === 'paranormal',
      chips: ELEMENTOS_PODER.map((el) => ({ nome: el, filtro: (p: PoderCatalogo) => !!p.elemento?.includes(el) })),
    },
    { nome: 'Poderes Gerais', filtro: (p) => p.tipo === 'geral' },
  ]

  /** Poderes primeiro (por nome); depois as trilhas, cada uma em ordem de NEX/estágio. */
  const ordemPoder = (p: PoderCatalogo) =>
    p.trilha ? `1 ${p.trilha} ${String(p.nex ?? p.estagio ?? 0).padStart(2, '0')}` : `0 ${p.nome}`

  /** Abre o formulário de criação já preenchido com os números do catálogo. */
  function usarDoCatalogo(p: PoderCatalogo) {
    rascunho = { ...habilidadeDoCatalogo(p), description: descricaoDe(p.id) }
    editandoId = null
    catalogoAberto = false
  }

  // ---------- Formulário ----------
  let rascunho = $state<Habilidade | null>(null)
  let editandoId = $state<string | null>(null)

  function abrirNovo() {
    rascunho = novaHabilidade()
    editandoId = null
  }

  function abrirEdicao(h: Habilidade) {
    rascunho = structuredClone($state.snapshot(h)) as Habilidade
    editandoId = h.id
  }

  function salvar() {
    if (!rascunho) return
    const copia = $state.snapshot(rascunho) as Habilidade
    const i = agente.abilities.findIndex((h) => h.id === editandoId)
    if (i >= 0) agente.abilities[i] = copia
    else agente.abilities.push(copia)
    anotarTreinos(agente)
    rascunho = null
  }

  async function remover(h: Habilidade) {
    if (!(await confirmar(`Remover a habilidade "${h.title || 'sem nome'}"?`, { botao: 'Remover', perigo: true }))) return
    agente.abilities = agente.abilities.filter((x) => x.id !== h.id)
  }
</script>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Filtrar habilidades" bind:value={filtro} />
  <button onclick={() => (catalogoAberto = true)}><Icone nome="livro" tamanho={14} /> Adicionar do catálogo</button>
  <button class="botao-primario" onclick={abrirNovo}><Icone nome="mais" tamanho={14} /> Nova habilidade</button>
  <MenuTeste />
</div>
<ModoTeste {sigla} />
<NestaCena soNoCelular />
<Automaticas />

<Catalogo
  aberto={catalogoAberto}
  titulo="Adicionar habilidade do catálogo"
  onfechar={() => (catalogoAberto = false)}
  entradas={PODERES}
  abas={abasCatalogo}
  etiqueta={etiquetaPoder}
  jaAdicionados={naFicha}
  onadicionar={usarDoCatalogo}
  ordem={ordemPoder}
>
  {#snippet detalhes(p)}
    <dl>
      <dt>Tipo</dt><dd>{etiquetaPoder(p)}</dd>
      {#if p.requisitos}<dt>Pré-requisito</dt><dd>{p.requisitos}</dd>{/if}
      {#if p.custo}<dt>Custo</dt><dd>{p.custo}</dd>{/if}
      {#if p.automacao?.length}<dt>Automação</dt><dd>{p.automacao.map((a) => descreverAutomacao({ perNex: 0, flat: 0, ...a })).join(', ')}</dd>{/if}
    </dl>
  {/snippet}
</Catalogo>

<div class="lista">
  {#each habilidades as h (h.id)}
    {@const custo = custoDaHabilidade(h)}
    {@const onde = ondeSeUsa(h)}
    {@const automatica = automaticaDe(h)}
    {@const acao = acaoDaHabilidade(agente, h)}
    {@const pedeEscolha = !!automatica?.escolha && !escolhaDe(h)}
    {#snippet uso()}
      <div class="usos">
        {#if pedeEscolha}<EscolhaDaHabilidade {h} tipo={automatica!.escolha!} />{/if}
        {#if acao}<AcaoDaHabilidade {h} {acao} />{/if}
      </div>
    {/snippet}
    <Card titulo={h.title} elemento={h.element} resumo={pedeEscolha ? NOMES_ESCOLHA[automatica!.escolha!][1] : ''} dica={acao && !ficha.somenteLeitura ? 'Abra para usar' : ''} uso={(acao || pedeEscolha) && !ficha.somenteLeitura ? uso : undefined}>
      {#snippet cabecalho()}
        {#if h.automation.length || (automatica && h.automatic)}
          <span class="auto" title="Altera números da ficha automaticamente"><Icone nome="raio" tamanho={16} /></span>
        {/if}
        {#if onde}
          <small class="onde">Use em <b>{onde}</b></small>
        {:else if custo && !acao}
          <button class="usar" onclick={() => usarHabilidade(h)} aria-label="Usar {h.title || 'habilidade'}: {custo} {sigla}">Usar <b>{custo} {sigla}</b></button>
        {/if}
      {/snippet}
      {#snippet detalhes()}
        {#if imagemDaFicha(h.image)}<img class="ilustracao" src={imagemDaFicha(h.image)} alt="" />{/if}
        {#if h.element}<span class="tag">{h.element}</span>{/if}
        {#if h.description}<p class="texto">{h.description}</p>{/if}
        {#if h.reference}<p class="referencia">{h.reference}</p>{/if}
        {#if automatica?.escolha && !pedeEscolha}<EscolhaDaHabilidade {h} tipo={automatica.escolha} />{/if}
        {#if automatica && !automatica.cena}
          <label class="ligar">
            <input type="checkbox" checked={!!h.automatic} disabled={ficha.somenteLeitura} onchange={(e) => ligarAutomatica(agente, h, e.currentTarget.checked)} />
            <span><strong>Somar sozinha</strong> <small>{automatica.resumo}</small></span>
          </label>
          {#if h.automatic && periciaTreinada(h)}
            <label class="ligar">
              <input type="checkbox" checked={h.trained === false} disabled={ficha.somenteLeitura} onchange={(e) => (h.trained = !e.currentTarget.checked)} />
              <span><strong>Já era treinado antes</strong> <small>Sem marcar, o treino em {nomePericia(periciaTreinada(h))} veio deste poder</small></span>
            </label>
          {/if}
        {/if}
        {#if custo}
          <form class="outro" onsubmit={(e) => (e.preventDefault(), usarHabilidade(h, valores[h.id] ?? custo))}>
            <label>Gastar outro valor <CampoNumero bind:valor={() => valores[h.id] ?? custo, (v) => (valores[h.id] = v ?? custo)} min={0} max={99} /> {sigla}</label>
            <button>Usar</button>
          </form>
        {/if}
        {#if h.automation.length}
          <ul class="automacoes">
            {#each h.automation as a, i (i)}<li><Icone nome="raio" tamanho={12} /> {descreverAutomacao(a)}</li>{/each}
          </ul>
        {/if}
      {/snippet}
      {#snippet acoes()}
        <button onclick={() => abrirEdicao(h)}><Icone nome="lapis" tamanho={14} /> Editar</button>
        <button class="botao-perigo" onclick={() => remover(h)}><Icone nome="lixeira" tamanho={14} /> Remover</button>
      {/snippet}
    </Card>
  {:else}
    <p class="vazio">{filtro ? 'Nenhuma habilidade encontrada.' : 'Nenhuma habilidade ainda.'}</p>
  {/each}
</div>

<Modal
  aberto={rascunho !== null}
  titulo={editandoId ? 'Editar habilidade' : 'Nova habilidade'}
  onfechar={() => (rascunho = null)}
>
  {#if rascunho}
    <form id="form-habilidade" class="grade-form" onsubmit={(e) => (e.preventDefault(), salvar())}>
      <label class="largo">
        <span class="rotulo">Nome</span>
        <input bind:value={rascunho.title} required maxlength={LIMITE_NOME} placeholder="Dica: prefixos como “NEX 40% - ” ajudam a ordenar" />
      </label>
      <label>
        <span class="rotulo">Elemento / tag</span>
        <input bind:value={rascunho.element} list="lista-elementos" />
        <datalist id="lista-elementos">
          {#each ELEMENTOS as el (el)}<option value={el}></option>{/each}
        </datalist>
      </label>
      <label>
        <span class="rotulo">Referência</span>
        <input bind:value={rascunho.reference} placeholder="Ex.: Livro básico, p. 25" />
      </label>
      <label>
        <span class="rotulo">Custo para usar (PE)</span>
        <CampoNumero bind:valor={rascunho.cost} nulo min={0} max={99} placeholder={custoSugerido(rascunho) ? `${custoSugerido(rascunho)} (do catálogo ou da descrição)` : 'Não gasta'} />
      </label>
      <div class="largo"><CampoImagem bind:valor={rascunho.image} rotulo="Imagem da habilidade" /></div>
      <label class="largo">
        <span class="rotulo">Descrição</span>
        <textarea rows="6" bind:value={rascunho.description} placeholder="Escreva com suas palavras o que a habilidade faz"></textarea>
      </label>

      <fieldset class="largo">
        <legend class="rotulo">Automação</legend>
        <p class="dica">Soma valores aos números calculados da ficha. Ex.: “+2 PV por NEX”.</p>
        {#each rascunho.automation as a, i (i)}
          <div class="linha-auto">
            <select bind:value={a.target} aria-label="Campo alterado">
              {#each ALVOS_AUTOMACAO as alvo (alvo.chave)}<option value={alvo.chave}>{alvo.nome}</option>{/each}
            </select>
            <label><CampoNumero bind:valor={a.perNex} inteiro={false} aria-label="Por NEX" /> por NEX</label>
            <label>+ <CampoNumero bind:valor={a.flat} inteiro={false} aria-label="Fixo" /> fixo</label>
            <button
              type="button"
              class="botao-icone botao-perigo"
              onclick={() => rascunho!.automation.splice(i, 1)}
              aria-label="Remover automação"
            >
              <Icone nome="lixeira" tamanho={14} />
            </button>
          </div>
        {/each}
        <button type="button" onclick={() => rascunho!.automation.push({ target: 'pv.max', perNex: 0, flat: 0 })}>
          <Icone nome="mais" tamanho={14} /> Adicionar automação
        </button>
      </fieldset>
    </form>
  {/if}
  {#snippet rodape()}
    <button onclick={() => (rascunho = null)}>Cancelar</button>
    <button class="botao-primario" type="submit" form="form-habilidade">{editandoId ? 'Salvar' : 'Adicionar'}</button>
  {/snippet}
</Modal>

<style>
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
  .auto {
    color: var(--aviso);
    display: inline-grid;
  }
  .usos {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .onde {
    color: var(--texto-suave);
    white-space: nowrap;
  }
  .ligar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-2);
    min-height: 44px;
  }
  .ligar span {
    display: flex;
    flex-direction: column;
  }
  .ligar small {
    color: var(--texto-suave);
  }
  .usar {
    min-height: 44px;
    white-space: nowrap;
  }
  .outro {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .outro label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .outro :global(input) {
    width: 4em;
  }
  .tag {
    display: inline-block;
    font-size: var(--texto-p);
    font-weight: 700;
    color: var(--el, var(--destaque-forte));
    margin-bottom: var(--space-2);
  }
  .texto {
    white-space: pre-wrap;
  }
  .referencia {
    font-size: var(--texto-p);
    color: var(--texto-fraco);
    margin: var(--space-1) 0 0;
  }
  .ilustracao {
    float: right;
    width: 72px;
    height: 72px;
    object-fit: cover;
    border-radius: var(--raio);
    margin: 0 0 var(--space-2) var(--space-2);
  }
  .automacoes {
    list-style: none;
    padding: 0;
    margin: var(--space-2) 0 0;
    color: var(--aviso);
    font-size: var(--texto-p);
  }
  fieldset {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    align-items: flex-start;
  }
  .dica {
    font-size: var(--texto-p);
    color: var(--texto-fraco);
    margin: 0;
  }
  .linha-auto {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .linha-auto label {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .linha-auto :global(input) {
    width: 4em;
  }
  fieldset > button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
</style>
