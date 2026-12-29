<script lang="ts">
  // Uma criatura apareceu para os jogadores: o mestre decide se pede o teste de Presença Perturbadora, e a quem.
  import { expressaoValida } from '../lib/dados'
  import { danoParaPD } from '../lib/mesa/presenca'
  import { usaPD, type SalaMestre } from '../lib/mesa/sala.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import CartaoDaVez from './CartaoDaVez.svelte'

  let { mestre, aviso }: { mestre: SalaMestre; aviso: { cena: string; ids: string[] } } = $props()

  const regra = $derived(mestre.criaturasDaPresenca(aviso))
  const quem = $derived(regra ? mestre.quemTesta(aviso.cena, aviso.ids) : [])
  /** O que o mestre digitou no lugar da regra; volta a ela quando aparece mais uma criatura. */
  let dt = $derived(regra?.dt ?? 15)
  let dano = $derived(regra?.dano ?? '')
  /** Quem joga com Determinação tem dados próprios, menores: acompanham o outro campo até o mestre mudar. */
  let danoPD = $derived(danoParaPD(dano))
  /** Quem o mestre marcou ou desmarcou à mão. */
  let trocados = $state<Record<string, boolean>>({})
  const testa = (q: (typeof quem)[number]) => trocados[q.token.id] ?? !(q.imune || q.naoVe)
  const testam = $derived(quem.filter(testa))
  const escolhidos = $derived(testam.map((q) => q.token.id))
  const comPD = $derived(testam.some((q) => usaPD(q.ficha)))
  const soPD = $derived(comPD && testam.every((q) => usaPD(q.ficha)))

  const fechar = () => (mestre.presencaAPedir = null)
</script>

{#if regra}
  <CartaoDaVez nome="Pedir teste de presença" titulo="Presença Perturbadora" {fechar}>
    <p>{regra.criaturas.map((c) => c.nome).join(', ')}{#if regra.criaturas.length > 1}<small class="sem">Vale a de VD mais alto, com +1d6 por criatura a mais.</small>{/if}</p>
    <div class="campos">
      <label>DT de Vontade <CampoNumero bind:valor={dt} min={1} max={999} /></label>
      {#if !soPD}<label>Dano mental{comPD ? ' (Sanidade)' : ''} <input bind:value={dano} autocomplete="off" /></label>{/if}
      {#if comPD}<label>Dano mental (PD) <input bind:value={danoPD} autocomplete="off" /></label>{/if}
    </div>
    <div class="quem">
      {#each quem as q (q.token.id)}
        <label>
          <input type="checkbox" checked={testa(q)} onchange={(e) => (trocados[q.token.id] = e.currentTarget.checked)} />
          <span>{q.token.nome || q.ficha.nome}{#if usaPD(q.ficha)}<small class="sem">Joga com Determinação{q.ficha.contraMedo ? ', +1d20 por Cicatrizes Psicológicas' : ''}</small>{/if}{#if q.imune}<small class="sem">Imune, NEX {q.ficha.nex}%</small>{:else if q.naoVe}<small class="sem">Ainda não vê a criatura</small>{/if}{#if q.ficha.mental}<small class="sem">{q.ficha.mental === Infinity ? 'Imune a dano mental' : `Resistência mental ${q.ficha.mental}`}</small>{/if}{#if !q.ficha.editavel}<small class="sem">A ficha não deixa o mestre mudar: a perda fica para a pessoa anotar</small>{/if}</span>
        </label>
      {:else}
        <p class="sem">Nenhum personagem com ficha nesta cena.</p>
      {/each}
    </div>
    <button class="botao-primario" disabled={!escolhidos.length || !expressaoValida(dano) || (comPD && !expressaoValida(danoPD)) || dt < 1} onclick={() => mestre.pedirPresenca({ ...aviso, dt, dano, danoPD, tokens: escolhidos })}>Pedir o teste</button>
    <button onclick={fechar}>Agora não</button>
  </CartaoDaVez>
{/if}

<style>
  .campos {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .campos label {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .campos :global(input) {
    width: 100%;
    min-height: 40px;
  }
  .quem {
    display: flex;
    flex-direction: column;
  }
  .quem label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  small {
    display: block;
  }
  button {
    flex: none;
    min-height: 44px;
  }
</style>
