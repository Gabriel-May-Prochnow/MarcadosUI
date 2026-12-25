<script lang="ts">
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { avisarJanela, confirmar } from '../lib/dialogos.svelte'
  import { ficha } from '../lib/estado.svelte'
  import { novaArma, novaModificacao, novoAtaque, novoDanoAdicional, novoItem, type Ataque, type Item } from '../lib/esquema'
  import { limitesDaPatente } from '../lib/calculos'
  import { contemTexto, ordenarPorNome } from '../lib/agentes'
  import { expressaoValida } from '../lib/dados'
  import { ELEMENTOS } from '../lib/regras'
  import {
    ALCANCES_ATAQUE,
    ATRIBUTOS,
    CATEGORIAS,
    EMPUNHADURAS,
    LIMITES_CREDITO,
    NOMES_ATRIBUTOS,
    PATENTES,
    PERICIAS,
    PROFICIENCIAS_ARMA,
    TIPOS_ARMA,
    TIPOS_DANO,
    TIPOS_ITEM,
    type TipoItem,
  } from '../lib/regras'
  import Card from '../componentes/Card.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import CampoImagem from '../componentes/CampoImagem.svelte'
  import Catalogo, { type AbaCatalogo } from '../componentes/Catalogo.svelte'
  import {
    ALVOS_MODIFICACAO,
    ITENS,
    MODIFICACOES,
    alvoDoItem,
    aplicarModificacao,
    bonusDeAtaque,
    conflitoModificacao,
    itemDoCatalogo,
    type ItemCatalogo,
    type ModificacaoCatalogo,
  } from '../lib/catalogo'
  import type { Modificacao } from '../lib/esquema'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)
  const inv = $derived(agente.inventory)
  let filtro = $state('')

  const ROMANOS = ['I', 'II', 'III', 'IV'] as const
  const nomeTipo = (k: string) => TIPOS_ITEM.find((t) => t.chave === k)?.nome ?? k

  const itens = $derived(
    ordenarPorNome(
      inv.items.filter((i) => contemTexto(`${i.name} ${i.group} ${i.type}`, filtro)),
      (i) => i.name,
    ),
  )

  function mudarPatente(patente: (typeof PATENTES)[number]) {
    inv.rank = patente
    const limites = limitesDaPatente(patente)
    if (limites) {
      inv.itemLimits.I = limites[0]
      inv.itemLimits.II = limites[1]
      inv.itemLimits.III = limites[2]
      inv.itemLimits.IV = limites[3]
    }
  }

  function definirCargaMax(valor: number) {
    if (!Number.isFinite(valor)) return
    const v = Math.max(0, Math.trunc(valor))
    const padrao = agente.attributes.FOR <= 0 ? 2 : agente.attributes.FOR * 5
    inv.maxLoadOverride = v === padrao ? null : v
  }

  // ---------- Armas e ataques ----------

  /** Ataque da arma equipada. Bônus e danos das modificações do catálogo e o dano extra da própria
   *  arma (armas amaldiçoadas) vêm do item; danos adicionais criados à mão no ataque são mantidos. */
  function ataqueDaArma(item: Item, base: Ataque = novoAtaque()): Ataque {
    const w = item.weapon!
    const bonus = bonusDeAtaque(item.mods)
    return {
      ...base,
      attackBonus: bonus.attackBonus + w.attackBonus,
      attackDice: w.attackDice,
      damageTable: [...w.damageTable],
      extraDamage: bonus.extraDamage,
      additionalDamage: [
        ...base.additionalDamage.filter((d) => !d.id.startsWith('mod-') && !d.id.startsWith('arma-')),
        ...w.additionalDamage.map((d) => ({ ...d, id: d.id.startsWith('arma-') ? d.id : `arma-${d.id}` })),
        ...bonus.additionalDamage,
      ],
      name: item.name,
      skill: w.skill,
      damage: w.damage,
      damageAttr: w.damageAttr,
      damageType: w.damageType,
      critMargin: w.critMargin,
      critMult: w.critMult,
      range: w.range,
      itemId: item.id,
    }
  }

  function alternarEquipar(item: Item) {
    if (item.equipped) {
      item.equipped = false
      agente.attacks = agente.attacks.filter((a) => a.itemId !== item.id)
    } else {
      item.equipped = true
      if (item.weapon) agente.attacks.push(ataqueDaArma($state.snapshot(item) as Item))
    }
  }

  // ---------- Catálogo ----------
  let catalogoAberto = $state(false)
  const naFicha = $derived(new Set(inv.items.map((i) => i.catalogId).filter(Boolean)))

  /** Chips a partir de um campo das entradas que passam no filtro da aba. */
  function chipsPor(filtro: (i: ItemCatalogo) => boolean, campo: (i: ItemCatalogo) => string | undefined) {
    const valores = [...new Set(ITENS.filter(filtro).map(campo).filter((v): v is string => !!v))]
    return valores.map((v) => ({ nome: v, filtro: (i: ItemCatalogo) => campo(i) === v }))
  }
  const ehArma = (i: ItemCatalogo) => i.tipo === 'arma'
  const ehGeral = (i: ItemCatalogo) => i.tipo === 'geral' && i.grupo !== 'Itens paranormais'
  const ehParanormal = (i: ItemCatalogo) => i.tipo === 'geral' && i.grupo === 'Itens paranormais'
  const ehAmaldicoado = (i: ItemCatalogo) => i.tipo === 'amaldicoado'
  const abasCatalogo: AbaCatalogo<ItemCatalogo>[] = [
    {
      nome: 'Armas',
      filtro: ehArma,
      chips: [
        ...['Armas simples', 'Armas táticas', 'Armas pesadas'].map((g) => ({ nome: g, filtro: (i: ItemCatalogo) => i.grupo === g })),
        ...TIPOS_ARMA.map((t) => ({ nome: t, filtro: (i: ItemCatalogo) => i.arma?.tipoArma === t })),
      ],
    },
    { nome: 'Munições', filtro: (i) => i.tipo === 'municao' },
    { nome: 'Proteções', filtro: (i) => i.tipo === 'protecao' },
    { nome: 'Equipamento geral', filtro: ehGeral, chips: chipsPor(ehGeral, (i) => i.grupo) },
    { nome: 'Itens paranormais', filtro: ehParanormal },
    { nome: 'Amaldiçoados', filtro: ehAmaldicoado, chips: chipsPor(ehAmaldicoado, (i) => i.elemento) },
  ]
  function etiquetaItem(i: ItemCatalogo) {
    const partes = [`Cat. ${CATEGORIAS[i.categoria]}`]
    if (i.arma) partes.unshift(i.arma.dano)
    if (i.defesa) partes.unshift(`Defesa +${i.defesa}`)
    if (i.elemento) partes.unshift(i.elemento)
    return partes.join(' · ')
  }

  function usarDoCatalogo(i: ItemCatalogo) {
    rascunho = { ...itemDoCatalogo(i), description: descricaoDe(i.id) }
    editandoId = null
    catalogoAberto = false
  }

  // ---------- Formulário: rascunho do item ----------
  let rascunho = $state<Item | null>(null)
  let editandoId = $state<string | null>(null)

  // ---------- Catálogo de modificações e maldições ----------
  let catalogoModsAberto = $state(false)
  const modPorId = new Map(MODIFICACOES.map((m) => [m.id, m]))
  const alvoMods = $derived(rascunho ? alvoDoItem(rascunho.kind) : null)
  const entradasMods = $derived(alvoMods ? MODIFICACOES.filter((m) => m.alvo === alvoMods) : MODIFICACOES)
  const modsNoItem = $derived(new Set((rascunho?.mods ?? []).map((m) => m.catalogId).filter(Boolean)))
  const nomeAlvo = (a: string) => ALVOS_MODIFICACAO.find((x) => x.chave === a)?.nome ?? a
  function chipsMods(tipo: ModificacaoCatalogo['tipo'], campo: (m: ModificacaoCatalogo) => string | undefined) {
    const valores = [...new Set(entradasMods.filter((m) => m.tipo === tipo).map(campo).filter((v): v is string => !!v))]
    return valores.map((v) => ({ nome: v, filtro: (m: ModificacaoCatalogo) => campo(m) === v }))
  }
  const abasMods: AbaCatalogo<ModificacaoCatalogo>[] = $derived([
    {
      nome: 'Modificações',
      filtro: (m) => m.tipo === 'modificacao',
      chips: alvoMods ? chipsMods('modificacao', (m) => m.restricao) : chipsMods('modificacao', (m) => nomeAlvo(m.alvo)),
    },
    { nome: 'Maldições', filtro: (m) => m.tipo === 'maldicao', chips: chipsMods('maldicao', (m) => m.elemento) },
  ])
  function etiquetaMod(m: ModificacaoCatalogo) {
    const partes = [m.tipo === 'maldicao' ? `Cat. +${m.categoria === 2 ? 'II' : 'I'}` : 'Cat. +I', m.resumo]
    if (m.elemento) partes.unshift(m.elemento)
    if (!alvoMods) partes.unshift(nomeAlvo(m.alvo))
    return partes.join(' · ')
  }
  function usarModDoCatalogo(m: ModificacaoCatalogo) {
    if (!rascunho) return
    const conflito = conflitoModificacao(rascunho.mods, m)
    if (conflito) return void avisarJanela(conflito, 'Não dá para incluir')
    aplicarModificacao(rascunho, m, 1)
    const incluida = rascunho.mods.at(-1)
    if (incluida?.catalogId === m.id) incluida.description = descricaoDe(m.id)
    catalogoModsAberto = false
  }
  function removerMod(m: Modificacao, i: number) {
    const doCatalogo = m.catalogId ? modPorId.get(m.catalogId) : undefined
    if (doCatalogo) aplicarModificacao(rascunho!, doCatalogo, -1)
    else rascunho!.mods.splice(i, 1)
  }

  // ---------- Formulário ----------
  const danoValido = $derived(!rascunho?.weapon || expressaoValida(rascunho.weapon.damage))
  const tabelaValida = $derived(
    !rascunho?.weapon || rascunho.weapon.damageTable.every((e) => !e.trim() || expressaoValida(e)),
  )
  const adicionaisArmaValidos = $derived(
    !rascunho?.weapon || rascunho.weapon.additionalDamage.every((d) => !d.value.trim() || expressaoValida(d.value)),
  )

  function abrirNovo(tipo: TipoItem) {
    const item = novoItem()
    item.kind = tipo
    if (tipo === 'arma') item.weapon = novaArma()
    rascunho = item
    editandoId = null
  }

  function abrirEdicao(item: Item) {
    rascunho = structuredClone($state.snapshot(item)) as Item
    editandoId = item.id
  }

  function mudarTipoArma(tipo: string) {
    const w = rascunho?.weapon
    if (!w) return
    w.weaponType = tipo
    if (tipo === 'Corpo a Corpo') {
      w.skill = 'luta'
      w.damageAttr = 'FOR'
    } else if (tipo === 'Arremesso') {
      w.skill = 'pontaria'
      w.damageAttr = 'FOR'
    } else {
      w.skill = 'pontaria'
      w.damageAttr = null
    }
  }

  function mudarCategoriaDeItem(tipo: TipoItem) {
    if (!rascunho) return
    rascunho.kind = tipo
    if (tipo === 'arma' && !rascunho.weapon) rascunho.weapon = novaArma()
    if (tipo !== 'arma') rascunho.weapon = null
  }

  function salvar() {
    if (!rascunho) return
    const copia = $state.snapshot(rascunho) as Item
    if (copia.weapon) copia.weapon.damageTable = copia.weapon.damageTable.map((e) => e.trim()).filter(Boolean)
    const i = inv.items.findIndex((x) => x.id === editandoId)
    if (i >= 0) inv.items[i] = copia
    else inv.items.push(copia)

    // Mantém o ataque da arma equipada em sincronia com o item.
    const j = agente.attacks.findIndex((a) => a.itemId === copia.id)
    if (j >= 0) {
      if (copia.weapon && copia.equipped) agente.attacks[j] = ataqueDaArma(copia, agente.attacks[j])
      else agente.attacks.splice(j, 1)
    }
    rascunho = null
  }

  async function remover(item: Item) {
    if (!(await confirmar(`Remover "${item.name || 'item sem nome'}" do inventário?`, { botao: 'Remover', perigo: true }))) return
    inv.items = inv.items.filter((x) => x.id !== item.id)
    agente.attacks = agente.attacks.filter((a) => a.itemId !== item.id)
  }
</script>

<div class="grade-topo">
  <label>
    <span class="rotulo">Pontos de prestígio</span>
    <CampoNumero bind:valor={inv.prestige} min={0} />
  </label>
  <label>
    <span class="rotulo">Patente</span>
    <select value={inv.rank} onchange={(e) => mudarPatente(e.currentTarget.value as (typeof PATENTES)[number])}>
      {#each PATENTES as p (p)}<option>{p}</option>{/each}
    </select>
  </label>
  <label>
    <span class="rotulo">Limite de crédito</span>
    <select bind:value={inv.creditLimit}>
      {#each LIMITES_CREDITO as c (c)}<option>{c}</option>{/each}
    </select>
  </label>
  <div class="carga" class:excesso={calc.sobrecarregado}>
    <span class="rotulo">Carga</span>
    <div>
      <strong>{calc.cargaAtual}</strong> /
      <input
        type="number"
        value={calc.cargaMax}
        onchange={(e) => definirCargaMax(e.currentTarget.valueAsNumber)}
        class:manual={inv.maxLoadOverride !== null}
        title="Pela regra: FOR × 5 (mínimo 2)"
        aria-label="Carga máxima"
      />
    </div>
  </div>
</div>

<table class="limites">
  <thead>
    <tr><th></th>{#each ROMANOS as r (r)}<th>{r}</th>{/each}</tr>
  </thead>
  <tbody>
    <tr>
      <th>Limite</th>
      {#each ROMANOS as r (r)}
        <td><CampoNumero bind:valor={inv.itemLimits[r]} min={0} aria-label="Limite categoria {r}" /></td>
      {/each}
    </tr>
    <tr>
      <th>No inventário</th>
      {#each ROMANOS as r, i (r)}
        <td class:excesso={calc.itensPorCategoria[i] > inv.itemLimits[r]}>{calc.itensPorCategoria[i]}</td>
      {/each}
    </tr>
  </tbody>
</table>

<div class="novo">
  <button class="botao-primario" onclick={() => (catalogoAberto = true)}>
    <Icone nome="livro" tamanho={12} /> Adicionar do catálogo
  </button>
  <span class="rotulo">Novo</span>
  {#each TIPOS_ITEM as t (t.chave)}
    <button onclick={() => abrirNovo(t.chave)}><Icone nome="mais" tamanho={12} /> {t.nome}</button>
  {/each}
</div>

<Catalogo
  aberto={catalogoAberto}
  titulo="Adicionar item do catálogo"
  onfechar={() => (catalogoAberto = false)}
  entradas={ITENS}
  abas={abasCatalogo}
  etiqueta={etiquetaItem}
  jaAdicionados={naFicha}
  onadicionar={usarDoCatalogo}
>
  {#snippet detalhes(i)}
    <dl>
      <dt>Grupo</dt><dd>{i.grupo}</dd>
      <dt>Categoria</dt><dd>{CATEGORIAS[i.categoria]}</dd>
      <dt>Espaços</dt><dd>{i.espacos}</dd>
      {#if i.elemento}<dt>Elemento</dt><dd>{i.elemento}</dd>{/if}
      {#if i.defesa}<dt>Defesa</dt><dd>+{i.defesa}</dd>{/if}
      {#if i.arma}
        <dt>Arma</dt><dd>{i.arma.proficiencia} · {i.arma.tipoArma} · {i.arma.empunhadura}</dd>
        <dt>Dano</dt><dd>{i.arma.dano}{i.arma.danoSecundario ? ` / ${i.arma.danoSecundario}` : ''} {i.arma.tipoDano}</dd>
        <dt>Crítico</dt><dd>{i.arma.critico[0]} / x{i.arma.critico[1]}</dd>
        <dt>Alcance</dt><dd>{i.arma.alcance}</dd>
        {#if i.arma.municao}<dt>Munição</dt><dd>{i.arma.municao}</dd>{/if}
      {/if}
    </dl>
  {/snippet}
</Catalogo>

<input class="filtro" type="search" placeholder="Filtrar itens" bind:value={filtro} />

<div class="lista">
  {#each itens as item (item.id)}
    <Card titulo={item.qty > 1 ? `${item.name} (x${item.qty})` : item.name}>
      {#snippet cabecalho()}
        {#if item.weapon}
          <span class="resumo">{item.weapon.damage} · x{item.weapon.critMult}</span>
          <button
            class="equipar"
            class:equipado={item.equipped}
            onclick={() => alternarEquipar(item)}
            title={item.equipped ? 'Desequipar (remove o ataque do Combate)' : 'Equipar (cria um ataque no Combate)'}
          >
            {item.equipped ? 'Equipado' : 'Equipar'}
          </button>
        {/if}
        {#if item.mods.length}<span class="resumo" title="Modificações e maldições">+{item.mods.length} mod.</span>{/if}
        <span class="resumo">Cat. <strong>{CATEGORIAS[item.category]}</strong></span>
        <span class="resumo">Esp. <strong>{item.spaces}</strong></span>
      {/snippet}
      {#snippet detalhes()}
        <dl>
          <dt>Tipo</dt><dd>{nomeTipo(item.kind)}{item.type ? ` · ${item.type}` : ''}</dd>
          {#if item.group}<dt>Grupo</dt><dd>{item.group}</dd>{/if}
          {#if item.defense}<dt>Defesa</dt><dd>+{item.defense}</dd>{/if}
          {#if item.weapon}
            <dt>Arma</dt>
            <dd>{item.weapon.proficiency} · {item.weapon.weaponType} · {item.weapon.grip}</dd>
            <dt>Dano</dt>
            <dd>
              {item.weapon.damage}{item.weapon.secondaryDamage ? ` / ${item.weapon.secondaryDamage}` : ''}
              {item.weapon.damageType}
              {#each item.weapon.additionalDamage as d (d.id)} + {d.value} {d.damageType}{d.multipliesOnCrit ? ' (multiplica no crítico)' : ''}{/each}
            </dd>
            {#if item.weapon.damageTable.length}
              <dt>Tabela de dano</dt><dd>1d{item.weapon.damageTable.length}: {item.weapon.damageTable.join(' / ')}</dd>
            {/if}
            {#if item.weapon.attackBonus || item.weapon.attackDice}
              <dt>Ataque</dt>
              <dd>
                {item.weapon.attackBonus ? `${item.weapon.attackBonus > 0 ? '+' : ''}${item.weapon.attackBonus}` : ''}
                {item.weapon.attackDice ? `${item.weapon.attackDice > 0 ? '+' : '−'}${Math.abs(item.weapon.attackDice)}d20` : ''}
              </dd>
            {/if}
            <dt>Crítico</dt><dd>{item.weapon.critMargin} / x{item.weapon.critMult}</dd>
            <dt>Alcance</dt><dd>{item.weapon.range}</dd>
            {#if item.weapon.ammunition}<dt>Munição</dt><dd>{item.weapon.ammunition}</dd>{/if}
          {/if}
        </dl>
        {#if item.image}<img class="ilustracao" src={item.image} alt="" />{/if}
        {#if item.description}<p class="texto">{item.description}</p>{/if}
        {#if item.reference}<p class="referencia">{item.reference}</p>{/if}
        {#if item.mods.length}
          <ul class="mods">
            {#each item.mods as m (m.id)}
              <li class:maldicao={m.kind === 'maldicao'}>
                <strong>{m.name || 'Sem nome'}</strong>
                <span class="tipo-mod">{m.kind === 'maldicao' ? 'Maldição' : 'Modificação'}{m.element ? ` · ${m.element}` : ''}</span>
                {#if m.reference}<span class="tipo-mod">{m.reference}</span>{/if}
                {#if m.description}<p class="texto">{m.description}</p>{/if}
              </li>
            {/each}
          </ul>
        {/if}
      {/snippet}
      {#snippet acoes()}
        <button onclick={() => abrirEdicao(item)}><Icone nome="lapis" tamanho={14} /> Editar</button>
        <button class="botao-perigo" onclick={() => remover(item)}><Icone nome="lixeira" tamanho={14} /> Remover</button>
      {/snippet}
    </Card>
  {:else}
    <p class="vazio">{filtro ? 'Nenhum item encontrado.' : 'Inventário vazio.'}</p>
  {/each}
</div>

<Modal
  aberto={rascunho !== null}
  titulo={editandoId ? 'Editar item' : `Novo item: ${nomeTipo(rascunho?.kind ?? '')}`}
  onfechar={() => (rascunho = null)}
  largura="720px"
>
  {#if rascunho}
    <form id="form-item" class="grade-form" onsubmit={(e) => (e.preventDefault(), salvar())}>
      <label class="largo">
        <span class="rotulo">Nome</span>
        <input bind:value={rascunho.name} required />
      </label>
      <label>
        <span class="rotulo">Tipo de item</span>
        <select value={rascunho.kind} onchange={(e) => mudarCategoriaDeItem(e.currentTarget.value as TipoItem)}>
          {#each TIPOS_ITEM as t (t.chave)}<option value={t.chave}>{t.nome}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Categoria</span>
        <select bind:value={rascunho.category}>
          {#each CATEGORIAS as c, i (c)}<option value={i}>{c}</option>{/each}
        </select>
      </label>
      <label>
        <span class="rotulo">Espaços</span>
        <CampoNumero bind:valor={rascunho.spaces} min={0} inteiro={false} step="0.5" />
      </label>
      <label>
        <span class="rotulo">Quantidade</span>
        <CampoNumero bind:valor={rascunho.qty} min={1} />
      </label>
      <label><span class="rotulo">Grupo</span><input bind:value={rascunho.group} placeholder="Ex.: Armas simples" /></label>
      <label><span class="rotulo">Subtipo</span><input bind:value={rascunho.type} /></label>
      {#if rascunho.kind === 'protecao'}
        <label>
          <span class="rotulo">Bônus na Defesa</span>
          <CampoNumero bind:valor={rascunho.defense} min={0} />
        </label>
      {/if}
      <label><span class="rotulo">Referência</span><input bind:value={rascunho.reference} placeholder="Ex.: Livro básico, p. 56" /></label>

      {#if rascunho.weapon}
        {@const w = rascunho.weapon}
        <h3 class="largo titulo-secao separador">Arma</h3>
        <label>
          <span class="rotulo">Proficiência</span>
          <select bind:value={w.proficiency}>
            {#each PROFICIENCIAS_ARMA as p (p)}<option>{p}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Tipo</span>
          <select value={w.weaponType} onchange={(e) => mudarTipoArma(e.currentTarget.value)}>
            {#each TIPOS_ARMA as t (t)}<option>{t}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Empunhadura</span>
          <select bind:value={w.grip}>
            {#each EMPUNHADURAS as e (e)}<option>{e}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Dano</span>
          <input bind:value={w.damage} class:invalido={!danoValido} required />
        </label>
        <label><span class="rotulo">Dano secundário</span><input bind:value={w.secondaryDamage} /></label>
        <label>
          <span class="rotulo">Margem de crítico</span>
          <CampoNumero bind:valor={w.critMargin} min={1} max={20} />
        </label>
        <label>
          <span class="rotulo">Multiplicador</span>
          <CampoNumero bind:valor={w.critMult} min={1} max={10} />
        </label>
        <label>
          <span class="rotulo">Tipo de dano</span>
          <select bind:value={w.damageType}>
            <option value="">-</option>
            {#each TIPOS_DANO as t (t)}<option>{t}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Alcance</span>
          <select bind:value={w.range}>
            {#each ALCANCES_ATAQUE as a (a)}<option>{a}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Perícia do ataque</span>
          <select bind:value={w.skill}>
            {#each PERICIAS as p (p.chave)}<option value={p.chave}>{p.nome}</option>{/each}
          </select>
        </label>
        <label>
          <span class="rotulo">Atributo de dano</span>
          <select bind:value={w.damageAttr}>
            <option value={null}>Nenhum</option>
            {#each ATRIBUTOS as a (a)}<option value={a}>{NOMES_ATRIBUTOS[a]}</option>{/each}
          </select>
        </label>
        <label><span class="rotulo">Munição</span><input bind:value={w.ammunition} /></label>
        <label>
          <span class="rotulo">Bônus no ataque</span>
          <CampoNumero bind:valor={w.attackBonus} />
        </label>
        <label>
          <span class="rotulo">Dados no ataque <small>(+/− d20)</small></span>
          <CampoNumero bind:valor={w.attackDice} min={-5} max={5} />
        </label>
        <label class="largo">
          <span class="rotulo">Tabela de dano <small>(opcional: o ataque rola 1dN e usa o dano sorteado)</small></span>
          <input
            value={w.damageTable.join(', ')}
            oninput={(e) => (w.damageTable = e.currentTarget.value.split(','))}
            class:invalido={!tabelaValida}
            placeholder="2d4, 2d6, 2d8, 2d10, 2d12, 2d20"
          />
        </label>
        <fieldset class="largo adicionais-arma">
          <legend class="rotulo">Danos adicionais da arma <small>(vão para o ataque ao equipar)</small></legend>
          {#each w.additionalDamage as d, i (d.id)}
            <div class="adicional-arma">
              <input
                bind:value={d.value}
                placeholder="1d6"
                class:invalido={d.value.trim() !== '' && !expressaoValida(d.value)}
                aria-label="Dano adicional da arma {i + 1}"
              />
              <select bind:value={d.damageType} aria-label="Tipo do dano adicional da arma {i + 1}">
                <option value="">-</option>
                {#each TIPOS_DANO as t (t)}<option>{t}</option>{/each}
              </select>
              <label class="critico" title="Multiplica no crítico">
                <input type="checkbox" bind:checked={d.multipliesOnCrit} /> Crítico
              </label>
              <button
                type="button"
                class="botao-icone"
                onclick={() => w.additionalDamage.splice(i, 1)}
                aria-label="Remover dano adicional da arma {i + 1}"
              >
                <Icone nome="lixeira" tamanho={14} />
              </button>
            </div>
          {/each}
          <button type="button" onclick={() => w.additionalDamage.push(novoDanoAdicional())}>
            <Icone nome="mais" tamanho={14} /> Dano adicional
          </button>
        </fieldset>
      {/if}

      <div class="largo"><CampoImagem bind:valor={rascunho.image} rotulo="Imagem do item" /></div>
      <label class="largo">
        <span class="rotulo">Descrição</span>
        <textarea rows="5" bind:value={rascunho.description} placeholder="Escreva com suas palavras o que o item faz"></textarea>
      </label>

      <fieldset class="largo editor-mods">
        <legend class="rotulo">Modificações e maldições</legend>
        {#each rascunho.mods as m, i (m.id)}
          <div class="mod">
            <input bind:value={m.name} placeholder="Nome" aria-label="Nome da modificação {i + 1}" />
            <select bind:value={m.kind} aria-label="Tipo da modificação {i + 1}">
              <option value="modificacao">Modificação</option>
              <option value="maldicao">Maldição</option>
            </select>
            <select bind:value={m.element} aria-label="Elemento da modificação {i + 1}">
              <option value="">-</option>
              {#each ELEMENTOS as el (el)}<option>{el}</option>{/each}
            </select>
            <button
              type="button"
              class="botao-icone botao-perigo"
              onclick={() => removerMod(m, i)}
              aria-label="Remover modificação {i + 1}"
            >
              <Icone nome="lixeira" tamanho={14} />
            </button>
            {#if m.catalogId && modPorId.get(m.catalogId)}
              {@const c = modPorId.get(m.catalogId)!}
              <p class="info-mod">{c.resumo}{c.restricao ? ` · ${c.restricao}` : ''} · {m.reference}</p>
            {/if}
            <textarea rows="2" bind:value={m.description} placeholder="Efeito (com suas palavras)" aria-label="Efeito da modificação {i + 1}"></textarea>
          </div>
        {/each}
        <div class="botoes-mods">
          <button type="button" class="botao-primario" onclick={() => (catalogoModsAberto = true)}>
            <Icone nome="livro" tamanho={14} /> Do catálogo
          </button>
          <button type="button" onclick={() => rascunho!.mods.push(novaModificacao())}>
            <Icone nome="mais" tamanho={14} /> Adicionar à mão
          </button>
        </div>
        <p class="nota-mods">
          Do catálogo, a categoria (+I por modificação; maldição +II a primeira, +I as seguintes) e os números
          fixos (espaço, Defesa, crítico) são ajustados no item; ao remover, voltam. Bônus de ataque e de dano
          entram no ataque da arma equipada. Maldições de elementos opressores não podem ficar juntas.
        </p>
      </fieldset>
    </form>
  {/if}
  {#snippet rodape()}
    <button onclick={() => (rascunho = null)}>Cancelar</button>
    <button class="botao-primario" type="submit" form="form-item" disabled={!danoValido || !tabelaValida || !adicionaisArmaValidos}>
      {editandoId ? 'Salvar' : 'Adicionar'}
    </button>
  {/snippet}
</Modal>

<Catalogo
  aberto={catalogoModsAberto}
  titulo={alvoMods ? `Modificações e maldições: ${nomeAlvo(alvoMods)}` : 'Modificações e maldições'}
  onfechar={() => (catalogoModsAberto = false)}
  entradas={entradasMods}
  abas={abasMods}
  etiqueta={etiquetaMod}
  jaAdicionados={modsNoItem}
  onadicionar={usarModDoCatalogo}
>
  {#snippet detalhes(m)}
    <dl>
      <dt>Tipo</dt><dd>{m.tipo === 'maldicao' ? 'Maldição' : m.paranormal ? 'Modificação paranormal' : 'Modificação'} · {nomeAlvo(m.alvo)}</dd>
      {#if m.elemento}<dt>Elemento</dt><dd>{m.elemento}</dd>{/if}
      <dt>Categoria</dt><dd>{m.tipo === 'maldicao' ? '+II (primeira maldição) ou +I' : '+I'}</dd>
      {#if m.restricao}<dt>Restrição</dt><dd>{m.restricao}</dd>{/if}
      {#if m.regraOpcional}<dt>Regra</dt><dd>Só com a regra opcional de contagem de munição</dd>{/if}
      {#if m.incompativel}<dt>Não combina com</dt><dd>{m.incompativel.map((id) => modPorId.get(id)?.nome).join(', ')}</dd>{/if}
      <dt>Efeito</dt><dd>{m.resumo}</dd>
    </dl>
  {/snippet}
</Catalogo>

<style>
  .grade-topo {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .grade-topo label,
  .carga {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .grade-topo :global(input),
  .grade-topo select {
    width: 100%;
  }
  .carga div {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--texto-g);
  }
  .carga input {
    width: 3.5em;
  }
  .excesso,
  .excesso strong {
    color: var(--perigo);
  }
  .manual {
    border-color: var(--aviso);
  }
  .limites {
    border-collapse: collapse;
    margin-bottom: var(--space-3);
  }
  .limites th {
    font-size: var(--texto-p);
    font-weight: 500;
    color: var(--texto-fraco);
    text-align: left;
    padding: 2px var(--space-2) 2px 0;
  }
  .limites thead th {
    text-align: center;
  }
  .limites td {
    text-align: center;
    padding: 2px var(--space-1);
    font-weight: 600;
  }
  .limites :global(input) {
    width: 3em;
    text-align: center;
  }
  .novo {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
  }
  .novo button {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: var(--texto-p);
  }
  .novo .botao-primario {
    margin-right: var(--space-3);
  }
  .filtro {
    margin-bottom: var(--space-3);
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
  .equipar {
    font-size: var(--texto-p);
    padding: 2px var(--space-2);
  }
  .equipado {
    background: var(--destaque-fundo);
    border-color: var(--destaque);
    color: var(--destaque-forte);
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
  .ilustracao {
    float: right;
    width: 72px;
    height: 72px;
    object-fit: cover;
    border-radius: var(--raio);
    margin: 0 0 var(--space-2) var(--space-2);
  }
  .mods {
    list-style: none;
    padding: 0;
    margin: var(--space-2) 0 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    clear: both;
  }
  .mods li {
    border-left: 3px solid var(--destaque);
    padding-left: var(--space-2);
  }
  .mods li.maldicao {
    border-left-color: var(--perigo);
  }
  .mods .texto {
    margin: var(--space-1) 0 0;
  }
  .tipo-mod {
    margin-left: var(--space-2);
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .editor-mods {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .mod {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr auto;
    gap: var(--space-2);
  }
  .mod textarea {
    grid-column: 1 / -1;
  }
  .botoes-mods {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .botoes-mods button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .info-mod,
  .nota-mods {
    grid-column: 1 / -1;
    margin: 0;
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .separador {
    margin: var(--space-2) 0 0;
    padding-top: var(--space-3);
    border-top: 1px solid var(--borda);
  }
  .invalido {
    border-color: var(--perigo);
  }
  .adicional-arma {
    display: grid;
    grid-template-columns: 1fr 1fr auto auto;
    gap: var(--space-2);
    align-items: center;
    margin-bottom: var(--space-2);
  }
  .adicionais-arma {
    border: 0;
    padding: 0;
    margin: 0;
  }
  .critico {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
  }
</style>
