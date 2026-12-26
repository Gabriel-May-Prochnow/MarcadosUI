<script lang="ts">
  import { podeAumentarAtributo } from '../lib/nivel'
  import { ATRIBUTOS, NOMES_ATRIBUTOS, type Atributo } from '../lib/regras'
  import Contagem from '../criacao/Contagem.svelte'
  import { subida } from './subida.svelte'

  const agente = $derived(subida.agente!)
  const s = $derived(subida.s!)
  const x = $derived(subida.x!)
  const tem = $derived(ATRIBUTOS.reduce((t, a) => t + s.aumentos[a], 0))
  const mudar = (a: Atributo, passo: number) => subida.escolher({ aumentos: { ...s.aumentos, [a]: s.aumentos[a] + passo } })

  const GANHO: Record<Atributo, string> = {
    AGI: 'Aumenta a Defesa',
    FOR: 'Aumenta a carga',
    INT: 'Dá mais uma perícia treinada',
    PRE: 'Aumenta o Esforço, também dos NEX que já passaram',
    VIG: 'Aumenta a Vida, também dos NEX que já passaram',
  }
</script>

<section class="painel">
  <div aria-live="polite"><Contagem {tem} total={x.aumentos.total} um="aumento" varios="aumentos" grande /></div>
  <ul>
    {#each ATRIBUTOS as a (a)}
      <li>
        <div class="nome">
          <strong>{NOMES_ATRIBUTOS[a]}</strong>
          <small>{GANHO[a]}</small>
        </div>
        <button type="button" disabled={!s.aumentos[a]} onclick={() => mudar(a, -1)} aria-label="Tirar aumento de {NOMES_ATRIBUTOS[a]}">−</button>
        <output class:mudou={s.aumentos[a]} aria-label={NOMES_ATRIBUTOS[a]}>{x.atributos[a]}</output>
        <button type="button" disabled={!podeAumentarAtributo(agente, s, a)} onclick={() => mudar(a, 1)} aria-label="Aumentar {NOMES_ATRIBUTOS[a]}">+</button>
      </li>
    {/each}
  </ul>
  <p>Pelo aumento de NEX, um atributo vai até 5.</p>
</section>

<style>
  ul {
    list-style: none;
    margin: var(--space-3) 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    padding: var(--space-3) 0;
    border-top: 1px solid var(--borda);
  }
  .nome {
    flex: 1;
    padding-right: var(--space-3);
  }
  strong {
    display: block;
    font-size: 16px;
  }
  small,
  p {
    color: var(--texto-fraco);
    font-size: var(--texto-p);
  }
  p {
    margin: 0;
  }
  button {
    width: 42px;
    height: 42px;
    padding: 0;
    font-size: 20px;
  }
  output {
    min-width: 48px;
    text-align: center;
    font-size: 24px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .mudou {
    color: var(--sucesso);
  }
</style>
