<script lang="ts">
  // Opções das habilidades de classe para uma rolagem: escolher o que usar e rolar já gastando o PE.
  import { onMount, untrack } from 'svelte'
  import type { Ataque } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { ataqueEspecial, contaDoUso, moverBonus, opcoesDeTeste, usoInicial, type Nivel } from '../lib/habilidadesClasse'
  import { rolarAtaqueCom, rolarPericiaCom } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'

  /** `ataque`: a rolagem é dele; sem ele, é um teste da perícia. */
  let { pericia, ataque, aoRolar }: { pericia: string; ataque?: Ataque; aoRolar?: () => void } = $props()

  const agente = $derived(ficha.agente!)
  const especial = $derived(ataque ? ataqueEspecial(agente, pericia) : null)
  const opcoes = $derived(opcoesDeTeste(agente, pericia))
  let uso = $state(untrack(() => usoInicial(ficha.agente!, pericia, !!ataque, ficha.ultimoUso)))
  const conta = $derived(contaDoUso(agente, pericia, uso, !!ataque))
  const recurso = $derived(recursoDoGasto(agente))
  const tem = $derived(Math.max(0, agente.resources[recurso.chave].current))
  const limite = $derived(ficha.calc!.limitePe)
  const usados = $derived(uso.ataque + uso.dano)
  /** Arcano: tudo num lado só, então o outro sempre zera. */
  const cheio = (lado: 'ataque' | 'dano') => !!especial && uso[lado] >= especial.maximo

  // Aberto no fim da tela, o botão de rolar ficaria atrás da barra de baixo.
  let painel: HTMLElement
  onMount(() => painel.scrollIntoView({ block: 'nearest' }))

  function rolar() {
    ficha.ultimoUso = { ...ficha.ultimoUso, ...(ataque && usados ? { ataque: uso.ataque, dano: uso.dano } : {}), ...(uso.perito ? { perito: uso.perito } : {}), ...(uso.treino ? { treino: uso.treino } : {}) }
    if (ataque) rolarAtaqueCom(ataque, { ...uso })
    else rolarPericiaCom(pericia, { ...uso })
    aoRolar?.()
  }
</script>

{#snippet niveis(nome: string, chave: 'perito' | 'treino', lista: Nivel[])}
  <div class="grupo" role="group" aria-label={nome}>
    <span class="nome">{nome}</span>
    <div class="niveis">
      {#each lista as n (n.valor)}
        <button aria-pressed={uso[chave] === n.valor} onclick={() => (uso[chave] = uso[chave] === n.valor ? 0 : n.valor)}>
          <strong>{n.rotulo}</strong><small>{n.custo} {recurso.sigla}</small>
        </button>
      {/each}
    </div>
  </div>
{/snippet}

<div class="usar" bind:this={painel}>
  {#if especial}
    <div class="grupo" role="group" aria-label="Ataque Especial">
      <span class="nome">Ataque Especial <small>até +{especial.maximo * especial.valor}{especial.umLugarSo ? ', só no ataque ou só no dano' : ''}</small></span>
      <div class="lados">
        {#each [{ lado: 'ataque', nome: 'Ataque' }, { lado: 'dano', nome: 'Dano' }] as const as l (l.lado)}
          <div class="lado" class:ligado={uso[l.lado] > 0}>
            <button onclick={() => Object.assign(uso, moverBonus(especial, uso, l.lado, -1))} disabled={!uso[l.lado]} aria-label="Menos {l.nome.toLowerCase()}">−</button>
            <span aria-live="polite"><small>{l.nome}</small><strong>+{uso[l.lado] * especial.valor}</strong></span>
            <button onclick={() => Object.assign(uso, moverBonus(especial, uso, l.lado, 1))} disabled={cheio(l.lado)} aria-label="Mais {l.nome.toLowerCase()}">+</button>
          </div>
        {/each}
      </div>
    </div>
  {/if}
  {#if opcoes.perito.length}{@render niveis('Perito', 'perito', opcoes.perito)}{/if}
  {#if opcoes.treino.length}{@render niveis(opcoes.nomeTreino, 'treino', opcoes.treino)}{/if}
  {#if opcoes.intelecto !== null}
    <div class="grupo" role="group" aria-label="Conhecimento Aplicado">
      <span class="nome">Conhecimento Aplicado</span>
      <div class="niveis">
        <button aria-pressed={uso.intelecto} onclick={() => (uso.intelecto = !uso.intelecto)}>
          <strong>Usar Intelecto ({agente.attributes.INT})</strong><small>{opcoes.intelecto} {recurso.sigla}</small>
        </button>
      </div>
    </div>
  {/if}
  <div class="fim">
    <small class:alerta={conta.custo > tem || (conta.custo > limite && !conta.noMinimo)}>
      Você tem {tem} {recurso.sigla}{#if conta.custo > limite && !conta.noMinimo}. Passa do limite de {limite} por turno{/if}
    </small>
    <button class="botao-primario" onclick={rolar} aria-label="Rolar {ataque?.name ?? 'a perícia'} gastando {conta.custo} {recurso.sigla}">
      <Icone nome="d20" /> Rolar <b>{conta.custo} {recurso.sigla}</b>
    </button>
  </div>
</div>

<style>
  .usar {
    flex: 1;
    min-width: 0;
    scroll-margin: 90px 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: color-mix(in srgb, var(--destaque) 8%, var(--bg-campo));
  }
  .grupo {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .nome {
    font-weight: 600;
  }
  small {
    color: var(--texto-suave);
    font-weight: 400;
  }
  .lados {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .lado {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .lado.ligado {
    border-color: var(--destaque);
  }
  .lado span {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1.2;
  }
  .lado strong {
    font-size: 18px;
    font-variant-numeric: tabular-nums;
  }
  .lado button {
    width: 44px;
    min-height: 48px;
    padding: 0;
    border: none;
    background: none;
    font-size: 22px;
  }
  .niveis {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .niveis button {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 62px;
    min-height: 48px;
    padding: var(--space-1);
    line-height: 1.25;
    background: var(--bg-campo);
  }
  .niveis [aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .fim {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .alerta {
    color: var(--aviso);
  }
  .fim button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    white-space: nowrap;
  }
</style>
