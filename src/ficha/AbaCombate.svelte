<script lang="ts">
  import { confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novoAtaque, novoDanoAdicional, type Ataque } from '../lib/esquema'
  import { rolarAtaqueDaFicha, rolarLivre } from '../lib/rolagens'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { expressaoValida } from '../lib/dados'
  import { ALCANCES_ATAQUE, ATRIBUTOS, NOMES_ATRIBUTOS, PERICIAS, TIPOS_DANO, nomePericia } from '../lib/regras'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  const agente = $derived(ficha.agente!)
  let filtro = $state('')
  let expressao = $state('')

  const ataques = $derived(
    ordenarPorNome(
      agente.attacks.filter((a) => contemTexto(a.name, filtro)),
      (a) => a.name,
    ),
  )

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
  const formularioValido = $derived(danoValido && extraValido && adicionaisValidos)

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

  function textoDano(a: Ataque) {
    const attr = a.damageAttr ? `+${a.damageAttr}` : ''
    const extra = a.extraDamage.trim() ? `+${a.extraDamage.trim().replace(/^\+/, '')}` : ''
    const adicionais = a.additionalDamage
      .filter((d) => d.value.trim())
      .map((d) => ` + ${d.value.trim()}${d.damageType ? ` (${d.damageType})` : ''}`)
      .join('')
    return `${a.damage}${extra}${attr}${adicionais}`
  }
</script>

<form class="livre" onsubmit={rolarExpressaoLivre}>
  <label class="sr-only" for="expressao-livre">Rolar dados</label>
  <input id="expressao-livre" bind:value={expressao} placeholder="Rolar dados: 2d6+3" autocomplete="off" />
  <button type="submit" title="Rolar"><Icone nome="d20" /></button>
</form>

<div class="barra-ferramentas">
  <input class="filtro" type="search" placeholder="Filtrar ataques" bind:value={filtro} />
  <button class="botao-primario" onclick={abrirNovo}><Icone nome="mais" tamanho={14} /> Novo ataque</button>
</div>

<div class="lista">
  {#each ataques as ataque (ataque.id)}
    <Card titulo={ataque.name}>
      {#snippet cabecalho()}
        <span class="resumo">Dano: <strong>{textoDano(ataque)}</strong></span>
        <span class="resumo">Crítico: <strong>{ataque.critMargin < 20 ? `${ataque.critMargin}/` : ''}x{ataque.critMult}</strong></span>
        <button class="botao-icone rolar" onclick={() => rolarAtaqueDaFicha(ataque)} title="Rolar ataque e dano">
          <Icone nome="d20" />
        </button>
      {/snippet}
      {#snippet detalhes()}
        <dl>
          <dt>Ataque bônus</dt><dd>{ataque.attackBonus >= 0 ? '+' : ''}{ataque.attackBonus}</dd>
          <dt>Tipo de dano</dt><dd>{ataque.damageType || '-'}</dd>
          <dt>Alcance</dt><dd>{ataque.range}</dd>
          <dt>Perícia</dt><dd>{nomePericia(ataque.skill)}</dd>
          <dt>Atributo de dano</dt><dd>{ataque.damageAttr ? NOMES_ATRIBUTOS[ataque.damageAttr] : 'Nenhum'}</dd>
          {#each ataque.additionalDamage.filter((d) => d.value.trim()) as d (d.id)}
            <dt>Dano adicional</dt><dd>{d.value}{d.damageType ? ` · ${d.damageType}` : ''}</dd>
          {/each}
        </dl>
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

<Modal aberto={rascunho !== null} titulo={editandoId ? 'Editar ataque' : 'Novo ataque'} onfechar={() => (rascunho = null)}>
  {#if rascunho}
    <form id="form-ataque" class="grade-form" onsubmit={(e) => (e.preventDefault(), salvar())}>
      <label class="largo">
        <span class="rotulo">Nome</span>
        <input bind:value={rascunho.name} required />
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
        <legend class="rotulo">Danos adicionais <small>(somados ao dano, não multiplicam no crítico)</small></legend>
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
  .resumo {
    font-size: var(--texto-p);
    color: var(--texto-suave);
    white-space: nowrap;
  }
  .resumo strong {
    color: var(--texto);
  }
  .rolar:hover:not(:disabled) {
    color: var(--destaque);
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
    grid-template-columns: 1fr 1fr auto;
    gap: var(--space-2);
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
