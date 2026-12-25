<script lang="ts">
  import { LIMITES_PATENTE, CATEGORIAS, PATENTES } from '../lib/regras'
  import type { ItemCatalogo } from '../lib/catalogo'
  import { itemPorId, resumoEquipamento, semProficiencia } from '../lib/criacao'
  import CatalogoItens from '../componentes/CatalogoItens.svelte'
  import Icone from '../componentes/Icone.svelte'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const eq = $derived(resumoEquipamento(e))
  let aberto = $state(false)
  const ROMANOS = ['I', 'II', 'III', 'IV']
  const equipavel = (i: ItemCatalogo) => !!i.arma || i.tipo === 'protecao'

  function adicionar(i: ItemCatalogo) {
    const tem = e.itens.find((x) => x.id === i.id)
    if (tem) mudar(i.id, { qtd: Math.min(99, tem.qtd + 1) })
    else escolher({ itens: [...e.itens, { id: i.id, qtd: 1, equipado: equipavel(i) }] })
  }
  const mudar = (id: string, m: Partial<(typeof e.itens)[number]>) => escolher({ itens: e.itens.map((x) => (x.id === id ? { ...x, ...m } : x)) })
  function menos(id: string, qtd: number) {
    if (qtd > 1) mudar(id, { qtd: qtd - 1 })
    else escolher({ itens: e.itens.filter((x) => x.id !== id) })
  }
</script>

<section class="painel">
  <div class="topo">
    <label>
      <span class="rotulo">Patente</span>
      <select value={e.patente} onchange={(ev) => escolher({ patente: ev.currentTarget.value as typeof e.patente })}>
        {#each PATENTES.filter((p) => LIMITES_PATENTE[p]) as p (p)}<option>{p}</option>{/each}
      </select>
    </label>
    <div class="limites" aria-live="polite">
      <span><small>Categoria 0</small>sem limite</span>
      {#each eq.limites ?? [] as limite, i (i)}
        {#if limite || eq.porCategoria[i]}
          <span class:passou={eq.porCategoria[i] > limite}><small>Categoria {ROMANOS[i]}</small>{eq.porCategoria[i]} de {limite}</span>
        {/if}
      {/each}
      <span class:passou={eq.carga > eq.cargaMax}><small>Carga</small>{eq.carga} de {eq.cargaMax}</span>
    </div>
    <button type="button" class="botao-primario" onclick={() => (aberto = true)}><Icone nome="mais" tamanho={14} /> Adicionar itens</button>
  </div>

  <ul>
    {#each e.itens as x (x.id)}
      {@const i = itemPorId(x.id)!}
      <li>
        <div class="nome">
          <strong>{i.nome}</strong>
          <small>
            {[
              `Cat. ${CATEGORIAS[i.categoria]}`,
              `${i.espacos} ${i.espacos === 1 ? 'espaço' : 'espaços'}`,
              i.arma && `${i.arma.dano} ${i.arma.tipoDano}`,
              i.defesa && `Defesa +${i.defesa}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
          {#if semProficiencia(e, i)}<small class="passou">{e.classe} não tem proficiência com este item</small>{/if}
        </div>
        <div class="acoes">
          {#if equipavel(i)}
            <label class="equipar"><input type="checkbox" checked={x.equipado} onchange={(ev) => mudar(x.id, { equipado: ev.currentTarget.checked })} /> Equipado</label>
          {/if}
          <div class="passador">
            <button type="button" onclick={() => menos(x.id, x.qtd)} aria-label={x.qtd > 1 ? `Um a menos: ${i.nome}` : `Tirar ${i.nome}`}>
              {#if x.qtd > 1}−{:else}<Icone nome="lixeira" tamanho={16} />{/if}
            </button>
            <output>{x.qtd}</output>
            <button type="button" onclick={() => adicionar(i)} aria-label="Um a mais: {i.nome}">+</button>
          </div>
        </div>
      </li>
    {:else}
      <li class="vazio">Nenhum item ainda. Recruta leva quantos itens de categoria 0 couberem na carga e até 2 de categoria I.</li>
    {/each}
  </ul>
</section>

<CatalogoItens {aberto} onfechar={() => (aberto = false)} jaAdicionados={new Set(e.itens.map((x) => x.id))} onadicionar={adicionar} />

<style>
  .topo {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-3) var(--space-5);
    margin-bottom: var(--space-3);
  }
  select {
    min-height: 38px;
  }
  .limites {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
    font-weight: 650;
  }
  small {
    display: block;
    color: var(--texto-fraco);
    font-size: var(--texto-p);
    font-weight: 400;
  }
  .passou,
  .passou small {
    color: var(--aviso);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .nome {
    flex: 1 1 200px;
  }
  .acoes {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-left: auto;
  }
  .equipar {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 36px;
  }
  .passador {
    display: flex;
    align-items: center;
  }
  .passador button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    font-size: 18px;
  }
  .passador output {
    min-width: 34px;
    text-align: center;
    font-weight: 700;
  }
</style>
