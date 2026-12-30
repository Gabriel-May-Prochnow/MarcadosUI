<script lang="ts">
  // Manobras de combate, investida e golpe de misericórdia, com o ataque corpo a corpo que a pessoa escolher.
  // Serve à aba Combate e à barra "Sua vez" da mesa.
  import { alcanceDoAtaque } from '../lib/mesa/alcance'
  import { ficha } from '../lib/estado.svelte'
  import type { Ataque } from '../lib/esquema'
  import { MANOBRAS, semArma } from '../lib/manobras'
  import { rolarInvestida, rolarManobra, rolarMisericordia } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'

  let { daMesa = false, dados = 0, desligado = false, aoRolar }: { daMesa?: boolean; /** d20 a mais ou a menos que a mesa já contou. */ dados?: number; desligado?: boolean; aoRolar?: () => void } = $props()

  const agente = $derived(ficha.agente!)
  const dePerto = $derived(agente.attacks.filter((a) => (alcanceDoAtaque(a) ?? (a.skill === 'luta' ? 'toque' : '')) === 'toque').sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')))
  let qual = $state('')
  const arma = $derived(qual === 'nada' ? undefined : (dePerto.find((a) => a.id === qual) ?? dePerto[0]))
  const pronta = $derived(arma && ({ ...arma, attackDice: arma.attackDice + dados } as Ataque))
  const agarrado = $derived(agente.conditions.active.includes('agarrado'))
  const lista = $derived(MANOBRAS.filter((m) => m.chave !== 'soltar' || agarrado))

  function usar(fazer: () => void) {
    fazer()
    aoRolar?.()
  }
</script>

<div class="manobras">
  <label>
    Com
    <select value={arma?.id ?? 'nada'} onchange={(e) => (qual = e.currentTarget.value)}>
      {#each dePerto as a (a.id)}<option value={a.id}>{a.name || 'Ataque'}</option>{/each}
      <option value="nada">Desarmado</option>
    </select>
  </label>
  <ul class="lista">
    {#each lista as m (m.chave)}
      <li>
        <div><strong>{m.nome}</strong> <small>{m.explica}</small></div>
        <button disabled={desligado} onclick={() => usar(() => rolarManobra(m.chave, semArma(m.chave) || !pronta ? ({ attackDice: dados } as Ataque) : pronta, daMesa))} aria-label="Rolar {m.nome}"><Icone nome="d20" tamanho={16} /> Rolar</button>
      </li>
    {/each}
    {#if pronta}
      <li>
        <div><strong>Investida</strong> <small>Ação completa: até o dobro do deslocamento em linha reta, no mínimo 3 m, e ataca com +1d20. Defesa −5 até o seu próximo turno.</small></div>
        <button disabled={desligado} onclick={() => usar(() => rolarInvestida(pronta, daMesa))} aria-label="Rolar Investida"><Icone nome="d20" tamanho={16} /> Rolar</button>
      </li>
      <li>
        <div><strong>Golpe de misericórdia</strong> <small>Ação completa, em alguém indefeso ao seu lado: crítico certo, e um d4 diz se morre na hora.</small></div>
        <button disabled={desligado} onclick={() => usar(() => rolarMisericordia(arma!))} aria-label="Rolar Golpe de misericórdia"><Icone nome="d20" tamanho={16} /> Rolar</button>
      </li>
    {/if}
  </ul>
</div>

<style>
  /* O nome comprido de uma arma não pode alargar a página. */
  .manobras {
    flex: 1;
    min-width: 0;
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  select {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    text-overflow: ellipsis;
  }
  .manobras li > div {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .manobras .lista.lista {
    display: block;
    margin: var(--space-1) 0 0;
    padding: 0;
    list-style: none;
  }
  .manobras li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-block: 6px;
    border-bottom: 1px solid var(--borda);
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  li button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
  }
</style>
