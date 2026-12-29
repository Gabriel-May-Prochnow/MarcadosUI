<script lang="ts">
  // Dados da mesa: qualquer pessoa rola, com ou sem conta. Quem sorteia é sempre o mestre.
  import { expressaoValida } from '../lib/dados'
  import AtalhoDados from '../componentes/AtalhoDados.svelte'
  import TopoCartao from './TopoCartao.svelte'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, mestre, fechar }: { sala: Sala; mestre: SalaMestre | null; fechar: () => void } = $props()

  const LADOS = [4, 6, 8, 10, 12, 20, 100]
  let dados = $state(1)
  let bonus = $state(0)
  let expressao = $state('')
  let secreta = $state(false)
  const valida = $derived(expressaoValida(expressao))

  function numero(e: Event, min: number, max: number, usar: (n: number) => void) {
    const n = (e.currentTarget as HTMLInputElement).valueAsNumber
    if (Number.isFinite(n)) usar(Math.max(min, Math.min(max, Math.trunc(n))))
  }

  function soma(e: SubmitEvent) {
    e.preventDefault()
    if (valida) sala.rolar({ tipo: 'soma', expressao: expressao.trim() }, secreta)
  }
</script>

<section class="painel cartao-mesa dados" aria-label="Dados">
  <TopoCartao titulo="Dados" {fechar} />
  <AtalhoDados />
  <div class="lados">
    {#each LADOS as n (n)}<button onclick={() => sala.rolar({ tipo: 'soma', expressao: `1d${n}` }, secreta)}>d{n}</button>{/each}
  </div>
  <form onsubmit={soma}>
    <input bind:value={expressao} maxlength="60" placeholder="2d6+3" aria-label="Dados para somar" />
    <button disabled={!valida}>Rolar</button>
  </form>
  <div class="teste">
    <label>Dados <input type="number" min="0" max="20" value={dados} oninput={(e) => numero(e, 0, 20, (n) => (dados = n))} /></label>
    <label>Bônus <input type="number" min="-99" max="99" value={bonus} oninput={(e) => numero(e, -99, 99, (n) => (bonus = n))} /></label>
    <button class="botao-primario" onclick={() => sala.rolar({ tipo: 'teste', dados, bonus }, secreta)}>Teste</button>
  </div>
  <p class="fraco">No teste vale o maior d20. Com 0 dados, rola dois e vale o menor.</p>
  {#if sala.mestre}<label class="opcao"><input type="checkbox" bind:checked={secreta} /> Só eu vejo</label>{/if}
  {#if sala.ultimasRolagens.length}
    <ul>
      {#each sala.ultimasRolagens as r (r.id)}
        <li>
          <span>{r.nome}: {r.titulo}</span> <strong class:critico={r.critico}>{r.resultado}</strong>
          {#if (r.dano || r.ataques) && mestre}<button class="usar" onclick={() => (mestre.separarDano(r, r.dano), fechar())}>Usar como dano</button>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .dados {
    width: 280px;
  }
  .lados {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: var(--space-2);
  }
  .lados button {
    padding-inline: 0;
  }
  form,
  .teste {
    display: flex;
    align-items: end;
    gap: var(--space-2);
  }
  input:not([type='checkbox']) {
    width: 100%;
    min-width: 0;
  }
  .teste label {
    flex: 1;
    color: var(--texto-suave);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .fraco,
  li span {
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  .usar {
    padding: 0 var(--space-2);
    font-size: var(--texto-p);
  }
  .critico {
    color: var(--aviso);
  }
</style>
