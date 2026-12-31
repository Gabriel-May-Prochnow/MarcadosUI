<script lang="ts">
  // O que o item faz ao ser usado e o que faz gastando PE: maldições, modificações e o efeito dos itens amaldiçoados.
  import type { Item } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto, type AcaoDoItem } from '../lib/gasto'
  import { rolarEfeito, usarDoItem, usarItem } from '../lib/rolagens'
  import { pedeSegundo, segundosDoItem, usosDoItem } from '../lib/usosDeItem'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { item, acoes }: { item: Item; acoes: AcaoDoItem[] } = $props()
  const sigla = $derived(ficha.agente ? recursoDoGasto(ficha.agente).sigla : 'PE')
  const usos = $derived(ficha.agente ? usosDoItem(ficha.agente, item) : [])
  const naMesa = $derived(usos.find((u) => u.naMesa))
  const porPe = $derived(usos.find((u) => u.porPe)?.porPe ?? 0)
  const segundos = $derived(pedeSegundo(item) ? segundosDoItem(item) : [])
  let maisDados = $state(0)
  /** Custos escritos na hora, para os que mudam a cada uso. */
  let valores = $state<Record<string, number>>({})
</script>

<div class="acoes-item">
  {#if usos.length}
    <div class="usos">
      {#each usos as u (u.id)}
        <button class="usar" disabled={ficha.somenteLeitura} onclick={() => usarDoItem(item, u, u.porPe ? maisDados : 0)} title={u.dica} aria-label="{item.name}: {u.rotulo}{u.custo ? `, ${u.custo} ${sigla}` : ''}">
          {#if u.dados?.includes('d')}<Icone nome="d20" tamanho={14} />{/if}
          {u.rotulo}{#if u.custo} <b>{u.custo} {sigla}</b>{/if}
        </button>
      {/each}
      {#if porPe}
        <label class="mais">{sigla} a mais, +1 dado cada <CampoNumero bind:valor={() => maisDados, (v) => (maisDados = v ?? 0)} min={0} max={porPe} /></label>
      {/if}
      {#if segundos.length}
        <label class="mais segundo">Segundo efeito
          <select value={item.second} disabled={ficha.somenteLeitura} onchange={(e) => (item.second = e.currentTarget.value)} aria-label="Segundo efeito de {item.name}">
            <option value="">Falta escolher</option>
            {#each segundos as s (s.id)}<option value={s.id}>{s.nome}</option>{/each}
          </select>
        </label>
      {/if}
      {#if naMesa}<small>{naMesa.naMesa!.resiste}. {naMesa.dica}{naMesa.dica ? '.' : ''}</small>{/if}
    </div>
  {/if}
  {#each acoes as a (a.id)}
    {@const custo = a.variavel ? (valores[a.id] ?? a.custo) : a.custo}
    <div class="acao" title={a.resumo}>
      <span class="nome">{a.nome}</span>
      {#if a.dados && !a.cura}
        <button onclick={() => rolarEfeito(a.nome, a.dados)} aria-label="Rolar {a.dados} de {a.nome}, sem gastar"><Icone nome="d20" tamanho={14} /> {a.dados}</button>
      {/if}
      {#if a.variavel}
        <CampoNumero bind:valor={() => custo, (v) => (valores[a.id] = v ?? a.custo)} min={0} max={99} aria-label="{sigla} para usar {a.nome}" />
      {/if}
      <button class="usar" onclick={() => usarItem(item, a, custo)} aria-label="Usar {a.nome}: {custo} {sigla}{a.cura ? ` e recuperar ${a.dados} de Vida` : ''}">
        Usar <b>{custo} {sigla}</b>
      </button>
    </div>
  {/each}
</div>

<style>
  .acoes-item {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .usos {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .usos button {
    flex: 1 1 auto;
    justify-content: center;
    white-space: normal;
  }
  .mais {
    flex-basis: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 0 var(--space-1);
  }
  .segundo select {
    flex: 1;
    min-width: 0;
    min-height: 44px;
  }
  .mais :global(input) {
    width: 3.6em;
    min-height: 44px;
  }
  .usos small {
    flex-basis: 100%;
    padding: 0 var(--space-1);
    color: var(--texto-suave);
  }
  .acao {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .nome {
    flex: 1;
    min-width: 0;
    padding-left: var(--space-2);
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    white-space: nowrap;
  }
  .acao :global(input) {
    width: 3.6em;
    min-height: 44px;
  }
</style>
