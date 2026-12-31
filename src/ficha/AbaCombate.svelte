<script lang="ts">
  import { getContext } from 'svelte'
  import { alcanceDoAtaque, MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novoAtaque, novoDanoAdicional, type Ataque } from '../lib/esquema'
  import { passarVeneno, rolarAtaqueDaFicha, rolarLivre } from '../lib/rolagens'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { expressaoValida } from '../lib/dados'
  import { ALCANCES_ATAQUE, ATRIBUTOS, LIMITE_NOME, NOMES_ATRIBUTOS, PERICIAS, TIPOS_DANO, nomePericia } from '../lib/regras'
  import { acoesDoItem, recursoDoGasto } from '../lib/gasto'
  import { ehMunicao } from '../lib/municao'
  import { dados3d } from '../lib/dados3d.svelte'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import AcoesItem from './AcoesItem.svelte'
  import { usosDoItem } from '../lib/usosDeItem'
  import Manobras from './Manobras.svelte'
  import NestaCena from './NestaCena.svelte'
  import BonusGuardados from './BonusGuardados.svelte'
  import GastarMunicao from './GastarMunicao.svelte'
  import UsarNaRolagem from './UsarNaRolagem.svelte'
  import Automaticas from './Automaticas.svelte'
  import CondicoesNoTeste from './CondicoesNoTeste.svelte'
  import { nomesDoUso } from '../lib/habilidadesClasse'
  import { comEfeitos } from '../lib/efeitoRolagem'
  import { descreverEfeito, efeitosNoAtaque, pedeFavorita } from '../lib/habilidadesAutomaticas'
  import { PERIGOS, venenosDeArma } from '../lib/perigos'
  import ModoTeste from './ModoTeste.svelte'

  const agente = $derived(ficha.agente!)
  /** Só existe com a ficha aberta ao lado do mapa. */
  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  let filtro = $state('')
  let parte = $state<'ataques' | 'manobras'>('ataques')
  /** Manobras gastam ações e mudam a cena: não aparecem para quem só lê. */
  const vendo = $derived(ficha.somenteLeitura ? 'ataques' : parte)

  /** Setas, como nas abas do navegador. */
  function trocarComSetas(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    parte = parte === 'ataques' ? 'manobras' : 'ataques'
    ;(e.currentTarget as HTMLElement).querySelector<HTMLElement>(`#parte-${parte}`)?.focus()
  }
  let expressao = $state('')

  const ataques = $derived(
    ordenarPorNome(
      agente.attacks.filter((a) => contemTexto(a.name, filtro)),
      (a) => a.name,
    ),
  )

  const municoes = $derived(ordenarPorNome(agente.inventory.items.filter(ehMunicao), (i) => i.name))

  function rolarExpressaoLivre(e: SubmitEvent) {
    e.preventDefault()
    if (rolarLivre(expressao)) expressao = ''
  }

  // ---------- Formulário ----------
  let rascunho = $state<Ataque | null>(null)
  let editandoId = $state<string | null>(null)
  const danoValido = $derived(!rascunho || expressaoValida(rascunho.damage))
  const extraValido = $derived(!rascunho?.extraDamage.trim() || expressaoValida(rascunho.extraDamage.replace(/^\+/, '')))
  const adicionaisValidos = $derived(
    !rascunho || rascunho.additionalDamage.every((d) => !d.value.trim() || expressaoValida(d.value)),
  )
  const tabelaValida = $derived(!rascunho || rascunho.damageTable.every((e) => !e.trim() || expressaoValida(e)))
  const formularioValido = $derived(danoValido && extraValido && adicionaisValidos && tabelaValida)

  function abrirNovo() {
    rascunho = novoAtaque()
    editandoId = null
  }

  function abrirEdicao(ataque: Ataque) {
    rascunho = structuredClone($state.snapshot(ataque)) as Ataque
    editandoId = ataque.id
  }

  function salvar() {
    if (!rascunho) return
    const copia = $state.snapshot(rascunho) as Ataque
    copia.damageTable = copia.damageTable.map((e) => e.trim()).filter(Boolean)
    const i = agente.attacks.findIndex((a) => a.id === editandoId)
    if (i >= 0) agente.attacks[i] = copia
    else agente.attacks.push(copia)
    rascunho = null
  }

  async function remover(ataque: Ataque) {
    if (!(await confirmar(`Remover o ataque "${ataque.name || 'sem nome'}"?`, { botao: 'Remover', perigo: true }))) return
    agente.attacks = agente.attacks.filter((a) => a.id !== ataque.id)
    if (ataque.itemId) {
      const item = agente.inventory.items.find((i) => i.id === ataque.itemId)
      if (item) item.equipped = false
    }
  }

  const fixo = (lista: ReturnType<typeof efeitosNoAtaque>) => {
    const soma = lista.reduce((t, a) => t + (a.efeito.dano ?? 0), 0)
    return soma ? `${soma > 0 ? '+' : '−'}${Math.abs(soma)}` : ''
  }

  function textoDano(a: Ataque) {
    const attr = a.damageAttr ? `+${a.damageAttr}` : ''
    const extra = a.extraDamage.trim() ? `+${a.extraDamage.trim().replace(/^\+/, '')}` : ''
    const adicionais = a.additionalDamage
      .filter((d) => d.value.trim())
      .map((d) => ` + ${d.value.trim()}${d.damageType ? ` (${d.damageType})` : ''}${d.multipliesOnCrit ? ' ×crít.' : ''}`)
      .join('')
    const base = a.damageTable.length ? `[1d${a.damageTable.length}: ${a.damageTable.join(' / ')}]` : a.damage
    return `${base}${extra}${attr}${adicionais}`
  }
</script>

{#if !ficha.somenteLeitura}
  <div class="partes" role="tablist" tabindex="-1" aria-label="Partes do combate" onkeydown={trocarComSetas}>
    {#each [['ataques', 'Ataques'], ['manobras', 'Manobras']] as const as [chave, nome] (chave)}
      <button id="parte-{chave}" role="tab" aria-selected={vendo === chave} tabindex={vendo === chave ? 0 : -1} onclick={() => (parte = chave)}>{nome}</button>
    {/each}
  </div>
{/if}

{#if vendo === 'ataques'}
<form class="livre" onsubmit={rolarExpressaoLivre}>
  <label class="sr-only" for="expressao-livre">Rolar dados</label>
  <input id="expressao-livre" bind:value={expressao} placeholder="Rolar dados: 2d6+3" autocomplete="off" />
  <button type="submit" title="Rolar"><Icone nome="d20" /></button>
  <button type="button" title="Dados 3D: ligar ou mudar a aparência" aria-label="Dados 3D" onclick={() => (dados3d.escolhendo = true)}>3D</button>
</form>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Filtrar ataques" bind:value={filtro} />
  <button class="botao-primario" onclick={abrirNovo}><Icone nome="mais" tamanho={14} /> Novo ataque</button>
</div>
{/if}

<ModoTeste sigla={recursoDoGasto(agente).sigla} />
<NestaCena soNoCelular />
<BonusGuardados />
<CondicoesNoTeste soNoCelular />
{#if vendo === 'manobras'}
  <Manobras />
{:else}
<Automaticas />
{#if pedeFavorita(agente) && !ficha.somenteLeitura}
  <label class="favorita">
    <span><strong>Arma favorita</strong> <small>Usada pelos poderes da sua trilha.</small></span>
    <select bind:value={agente.classChoices.favoriteWeapon}>
      <option value="">Escolher</option>
      {#each [...new Set([...agente.attacks.map((a) => a.name), agente.classChoices.favoriteWeapon])].filter(Boolean) as nome (nome)}<option>{nome}</option>{/each}
    </select>
  </label>
{/if}

<div class="lista">
  {#each ataques as ataque (ataque.id)}
    {@const veneno = agente.scene.poisons.find((v) => v.attack === ataque.id && PERIGOS[v.key])}
    {@const arma = ataque.itemId ? agente.inventory.items.find((i) => i.id === ataque.itemId) : undefined}
    {@const acoesDaArma = arma ? acoesDoItem(arma) : []}
    {@const usosDaArma = arma ? usosDoItem(agente, arma) : []}
    {@const usos = nomesDoUso(agente, ataque.skill, ataque)}
    {@const automaticos = efeitosNoAtaque(agente, ataque)}
    {@const pronto = comEfeitos(ataque, automaticos.map((a) => a.efeito))}
    {#snippet uso()}
      <div class="usos">
        {#if usos.length}<UsarNaRolagem pericia={ataque.skill} {ataque} />{/if}
        {#if acoesDaArma.length || usosDaArma.length}<AcoesItem item={arma!} acoes={acoesDaArma} />{/if}
      </div>
    {/snippet}
    <Card uso={acoesDaArma.length || usosDaArma.length || usos.length ? uso : undefined} dica={[...usos, ...acoesDaArma.map((a) => a.nome), ...usosDaArma.map((u) => u.rotulo)].join(', ')} titulo={ataque.name} resumo="Dano {textoDano(pronto)}{fixo(automaticos)} · Crítico {pronto.critMargin < 20 ? `${pronto.critMargin}/` : ''}x{pronto.critMult}{veneno ? ` · Veneno: ${PERIGOS[veneno.key].nome}` : ''}">
      {#snippet cabecalho()}
        {@const alcance = alcanceDoAtaque(ataque)}
        {#if mesa?.noMapa && alcance}
          <button class="botao-icone rolar" aria-pressed={mesa.vendo === ataque.id} onclick={() => mesa.verAlcance(alcance, { id: ataque.id, nome: ataque.name })} aria-label="Ver o alcance: {ataque.name}" title="Ver o alcance no mapa">
            <Icone nome="alcance" />
          </button>
        {/if}
        <button class="botao-primario rolar-ataque" onclick={() => rolarAtaqueDaFicha(ataque)} title="Rolar ataque e dano" aria-label="Rolar {ataque.name}">
          <Icone nome="d20" /> Rolar
        </button>
      {/snippet}
      {#snippet detalhes()}
        <dl>
          <dt>Ataque bônus</dt><dd>{ataque.attackBonus >= 0 ? '+' : ''}{ataque.attackBonus}</dd>
          {#if ataque.attackDice}<dt>Dados no ataque</dt><dd>{ataque.attackDice > 0 ? '+' : '−'}{Math.abs(ataque.attackDice)}d20</dd>{/if}
          {#if ataque.damageTable.length}
            <dt>Tabela de dano</dt><dd>1d{ataque.damageTable.length} a cada ataque: {ataque.damageTable.join(' / ')}</dd>
          {/if}
          <dt>Tipo de dano</dt><dd>{ataque.damageType || '-'}</dd>
          <dt>Alcance</dt><dd>{ataque.range}</dd>
          <dt>Perícia</dt><dd>{nomePericia(ataque.skill)}</dd>
          <dt>Atributo de dano</dt><dd>{ataque.damageAttr ? NOMES_ATRIBUTOS[ataque.damageAttr] : 'Nenhum'}</dd>
          {#each automaticos as a (a.nome)}<dt>{a.nome}</dt><dd>{descreverEfeito(a.efeito)} (já somado)</dd>{/each}
          {#each ataque.additionalDamage.filter((d) => d.value.trim()) as d (d.id)}
            <dt>Dano adicional</dt>
            <dd>{d.value}{d.damageType ? ` · ${d.damageType}` : ''}{d.multipliesOnCrit ? ' · multiplica no crítico' : ''}</dd>
          {/each}
        </dl>
        {#if !ficha.somenteLeitura}
          <label class="veneno">Veneno na arma
            <select value={veneno?.key ?? ''} onchange={(e) => passarVeneno(ataque.id, e.currentTarget.value)}>
              <option value="">Nenhum</option>
              {#each venenosDeArma() as [chave, p] (chave)}<option value={chave}>{p.nome}: DT {p.dt}, {p.como.toLowerCase()}</option>{/each}
            </select>
          </label>
        {/if}
        {#if ataque.notes}<p class="notas">{ataque.notes}</p>{/if}
        {#if ataque.itemId}<p class="notas">Gerado pela arma equipada no inventário.</p>{/if}
      {/snippet}
      {#snippet acoes()}
        <button onclick={() => abrirEdicao(ataque)}><Icone nome="lapis" tamanho={14} /> Editar</button>
        <button class="botao-perigo" onclick={() => remover(ataque)}><Icone nome="lixeira" tamanho={14} /> Remover</button>
      {/snippet}
    </Card>
  {:else}
    <p class="vazio">{filtro ? 'Nenhum ataque encontrado.' : 'Nenhum ataque. Crie um ou equipe uma arma no inventário.'}</p>
  {/each}
</div>

{#if municoes.length}
  <section class="municoes">
    <h3 class="titulo-secao">Munição</h3>
    {#each municoes as m (m.id)}<GastarMunicao item={m} comNome />{/each}
  </section>
{/if}
{/if}

<Modal aberto={rascunho !== null} titulo={editandoId ? 'Editar ataque' : 'Novo ataque'} onfechar={() => (rascunho = null)}>
  {#if rascunho}
    <form id="form-ataque" class="grade-form" onsubmit={(e) => (e.preventDefault(), salvar())}>
      <label class="largo">
        <span class="rotulo">Nome</span>
        <input bind:value={rascunho.name} required maxlength={LIMITE_NOME} />
      </label>
      <label>
        <span class="rotulo">Dano</span>
        <input bind:value={rascunho.damage} class:invalido={!danoValido} placeholder="1d12" required />
      </label>
      <label>
        <span class="rotulo">Dano extra</span>
        <input bind:value={rascunho.extraDamage} class:invalido={!extraValido} placeholder="1d6" />
      </label>
      <label>
        <span class="rotulo">Margem de crítico</span>
        <CampoNumero bind:valor={rascunho.critMargin} min={1} max={20} />
      </label>
      <label>
        <span class="rotulo">Multiplicador</span>
        <CampoNumero bind:valor={rascunho.critMult} min={1} max={10} />
      </label>
      <label>
        <span class="rotulo">Ataque bônus</span>
        <CampoNumero bind:valor={rascunho.attackBonus} />
      </label>
      <label>
        <span class="rotulo">Dados no ataque <small>(+/− d20)</small></span>
        <CampoNumero bind:valor={rascunho.attackDice} min={-5} max={5} />
      </label>
      <label class="largo">
        <span class="rotulo">Tabela de dano <small>(opcional: um dano por resultado de 1dN, separados por vírgula)</small></span>
        <input
          value={rascunho.damageTable.join(', ')}
          oninput={(e) => (rascunho!.damageTable = e.currentTarget.value.split(','))}
          class:invalido={!tabelaValida}
          placeholder="2d4, 2d6, 2d8, 2d10, 2d12, 2d20"
        />
      </label>
      <label>
        <span class="rotulo">Tipo de dano</span>
        <select bind:value={rascunho.damageType}>
          <option value="">-</option>
          {#each TIPOS_DANO as t (t)}<option>{t}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Alcance</span>
        <select bind:value={rascunho.range}>
          {#each ALCANCES_ATAQUE as a (a)}<option>{a}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Perícia</span>
        <select bind:value={rascunho.skill}>
          {#each PERICIAS as p (p.chave)}<option value={p.chave}>{p.nome}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Atributo de dano</span>
        <select bind:value={rascunho.damageAttr}>
          <option value={null}>Nenhum</option>
          {#each ATRIBUTOS as a (a)}<option value={a}>{NOMES_ATRIBUTOS[a]}</option>{/each}
        </select>
      </label>
      <fieldset class="largo adicionais">
        <legend class="rotulo">Danos adicionais <small>(somados ao dano; só multiplicam no crítico se marcados)</small></legend>
        {#each rascunho.additionalDamage as d, i (d.id)}
          <div class="adicional">
            <input
              bind:value={d.value}
              placeholder="1d6"
              class:invalido={d.value.trim() !== '' && !expressaoValida(d.value)}
              aria-label="Dano adicional {i + 1}"
            />
            <select bind:value={d.damageType} aria-label="Tipo do dano adicional {i + 1}">
              <option value="">-</option>
              {#each TIPOS_DANO as t (t)}<option>{t}</option>{/each}
            </select>
            <label class="critico" title="Multiplica no crítico">
              <input type="checkbox" bind:checked={d.multipliesOnCrit} /> Crítico
            </label>
            <button
              type="button"
              class="botao-icone"
              onclick={() => rascunho!.additionalDamage.splice(i, 1)}
              aria-label="Remover dano adicional {i + 1}"
            >
              <Icone nome="lixeira" tamanho={14} />
            </button>
          </div>
        {/each}
        <button type="button" onclick={() => rascunho!.additionalDamage.push(novoDanoAdicional())}>
          <Icone nome="mais" tamanho={14} /> Dano adicional
        </button>
      </fieldset>
      <label class="largo">
        <span class="rotulo">Anotações</span>
        <textarea rows="3" bind:value={rascunho.notes}></textarea>
      </label>
      {#if !formularioValido}
        <p class="largo erro">Use expressões como 1d12, 2d6+2 ou 1d8+1d6.</p>
      {/if}
    </form>
  {/if}
  {#snippet rodape()}
    <button onclick={() => (rascunho = null)}>Cancelar</button>
    <button class="botao-primario" type="submit" form="form-ataque" disabled={!formularioValido}>
      {editandoId ? 'Salvar' : 'Adicionar'}
    </button>
  {/snippet}
</Modal>

<style>
  /* Como abas de navegador: a aberta encosta no conteúdo. */
  .partes {
    display: flex;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
    border-bottom: 1px solid var(--borda-forte);
  }
  .partes button {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    margin-bottom: -1px;
    border: 1px solid transparent;
    border-bottom-color: var(--borda-forte);
    border-radius: var(--raio) var(--raio) 0 0;
    background: none;
    color: var(--texto-suave);
  }
  .partes [aria-selected='true'] {
    border-color: var(--borda-forte);
    border-bottom-color: transparent;
    box-shadow: inset 0 3px 0 var(--destaque);
    background: var(--bg-elevado);
    color: var(--texto);
    font-weight: 600;
  }
  .veneno {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .veneno select {
    flex: 1;
    min-width: 0;
    min-height: 40px;
  }
  .livre {
    display: flex;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }
  .livre input {
    flex: 1;
    font-family: var(--fonte-mono);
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
  .municoes {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-4);
  }
  .favorita {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .favorita span {
    display: flex;
    flex-direction: column;
  }
  .favorita small {
    color: var(--texto-suave);
  }
  .favorita select {
    max-width: 55%;
    min-height: 44px;
  }
  .rolar-ataque {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 92px;
    min-height: 44px;
  }
  .usos {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .rolar[aria-pressed='true'],
  .rolar:hover:not(:disabled) {
    color: var(--destaque-forte);
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-1) var(--space-3);
    margin: 0;
  }
  dt {
    color: var(--texto-fraco);
  }
  dd {
    margin: 0;
    color: var(--texto);
  }
  .notas {
    margin-top: var(--space-2);
    white-space: pre-wrap;
  }
  .adicionais {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    border: none;
    padding: 0;
    margin: 0;
  }
  .adicionais small {
    font-weight: 400;
    text-transform: none;
    letter-spacing: 0;
  }
  .adicional {
    display: grid;
    grid-template-columns: 1fr 1fr auto auto;
    gap: var(--space-2);
    align-items: center;
  }
  .critico {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
  }
  .adicionais > button {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .invalido {
    border-color: var(--perigo);
  }
  .erro {
    color: var(--perigo);
    margin: 0;
  }
</style>
