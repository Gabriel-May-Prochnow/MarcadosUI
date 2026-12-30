<script lang="ts">
  import { ficha } from '../lib/estado.svelte'
  import Icone from '../componentes/Icone.svelte'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)

  /** Resistências que as habilidades dão, já contadas pela mesa. */
  const dasHabilidades = $derived([...calc.resistencias, ...(calc.mental ? [`Mental ${calc.mental}`] : [])])

  function inteiro(valor: number) {
    return Number.isFinite(valor) ? Math.trunc(valor) : 0
  }
</script>

<section class="painel">
  <div class="principal">
    <div class="escudo" title="Defesa">
      <Icone nome="escudo" tamanho={88} />
      <span>{calc.defesa}</span>
    </div>
    <div class="formula">
      <span class="rotulo">Defesa</span>
      <div class="conta">
        10 + AGI ({agente.attributes.AGI}) +
        <label>
          <input
            type="number"
            value={agente.defense.equip}
            oninput={(e) => (agente.defense.equip = inteiro(e.currentTarget.valueAsNumber))}
          />
          <small>Equip.</small>
        </label>
        +
        <label>
          <input
            type="number"
            value={agente.defense.other}
            oninput={(e) => (agente.defense.other = inteiro(e.currentTarget.valueAsNumber))}
          />
          <small>Outros</small>
        </label>
      </div>
    </div>
    <div class="secundarios">
      <label title="Pela regra: bônus de Fortitude ({calc.bloqueioCalculado})">
        <span class="rotulo">Bloqueio</span>
        <input
          type="number"
          value={calc.bloqueio}
          class:manual={agente.defense.blockOverride !== null}
          onchange={(e) => {
            const v = e.currentTarget.valueAsNumber
            if (Number.isFinite(v)) agente.defense.blockOverride = Math.trunc(v) === calc.bloqueioCalculado ? null : Math.trunc(v)
          }}
        />
      </label>
      <label title="Pela regra: bônus de Reflexos, mínimo 0 ({calc.esquivaCalculada})">
        <span class="rotulo">Esquiva</span>
        <input
          type="number"
          value={calc.esquiva}
          class:manual={agente.defense.evadeOverride !== null}
          onchange={(e) => {
            const v = e.currentTarget.valueAsNumber
            if (Number.isFinite(v)) agente.defense.evadeOverride = Math.trunc(v) === calc.esquivaCalculada ? null : Math.trunc(v)
          }}
        />
      </label>
    </div>
  </div>

  <div class="textos">
    <label>
      <span class="rotulo">Proteção</span>
      <input class="campo-linha" bind:value={agente.protection} />
    </label>
    <label>
      <span class="rotulo">Resistências</span>
      <input class="campo-linha" bind:value={agente.resistances} />
      {#if dasHabilidades.length}<small class="somado">Das habilidades: {dasHabilidades.join(', ')}</small>{/if}
    </label>
    <label>
      <span class="rotulo">Proficiências</span>
      <input class="campo-linha" bind:value={agente.proficiencies} />
    </label>
  </div>
</section>

<style>
  .principal {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: var(--space-3);
    align-items: center;
  }
  .escudo {
    position: relative;
    display: grid;
    place-items: center;
    color: var(--destaque-forte);
  }
  .escudo span {
    position: absolute;
    font-family: var(--fonte-titulo);
    font-size: calc(30px * var(--escala-titulo));
    font-weight: var(--peso-titulo);
    font-variant-numeric: lining-nums;
    color: var(--texto);
  }
  .conta {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--space-1);
    color: var(--texto-suave);
    margin-top: var(--space-1);
  }
  .conta label {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .conta input {
    width: 3em;
    text-align: center;
  }
  small {
    font-size: 11px;
    color: var(--texto-fraco);
  }
  .secundarios {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    text-align: center;
  }
  .secundarios label {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .secundarios input {
    width: 3.4em;
    text-align: center;
    font-size: var(--texto-g);
    font-weight: 700;
  }
  .manual {
    border-color: var(--aviso);
  }
  .textos {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .somado {
    color: var(--texto-suave);
  }
</style>
