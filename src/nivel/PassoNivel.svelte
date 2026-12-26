<script lang="ts">
  // Para qual NEX subir, o que cada um dá e o que parece ter ficado para trás.
  import { nivelDoNex } from '../lib/calculos'
  import { TRILHA_DE_FORA, faltaDeAntes, ganhosDoNex, nexAcima, trilhaDaFicha } from '../lib/nivel'
  import { NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS, type ClasseCalculo } from '../lib/regras'
  import { subida } from './subida.svelte'

  const agente = $derived(subida.agente!)
  const s = $derived(subida.s!)
  const opcoes = $derived(nexAcima(agente.nex))
  const ganhos = $derived(opcoes.filter((n) => n <= s.para).map((nex) => ({ nex, textos: ganhosDoNex(s.classe, nex) })))
  const antes = $derived(faltaDeAntes(agente, s))
  const trilha = $derived(s.trilha === TRILHA_DE_FORA ? agente.info.track || 'fora do catálogo' : s.trilha)

  const mudarClasse = (classe: ClasseCalculo) => subida.escolher({ classe, trilha: trilhaDaFicha(agente, classe) })
</script>

<section class="painel">
  <h2 class="titulo-secao">Subir para qual NEX?</h2>
  <p>{agente.info.name || 'Este agente'} está no NEX {agente.nex}%.</p>
  <div class="opcoes" role="radiogroup" aria-label="NEX novo">
    {#each opcoes as nex (nex)}
      <button type="button" role="radio" aria-checked={s.para === nex} onclick={() => subida.escolher({ para: nex })}>
        <b>{nex}%</b> <small>nível {nivelDoNex(nex)}</small>
      </button>
    {/each}
  </div>
  <div class="classe">
    <label>
      <span class="rotulo">Classe para as contas</span>
      <select value={s.classe} onchange={(e) => mudarClasse(e.currentTarget.value as ClasseCalculo)}>
        {#each NOMES_CLASSES_OFICIAIS as c (c)}<option>{c}</option>{/each}
        <optgroup label="Não oficiais">
          {#each NOMES_CLASSES_HOMEBREW as c (c)}<option>{c}</option>{/each}
        </optgroup>
      </select>
    </label>
    {#if trilha}<p><span class="rotulo">Trilha</span> {trilha}</p>{/if}
  </div>
</section>

<section class="painel">
  <h2 class="titulo-secao">O que você ganha</h2>
  <p>Vida, Esforço e Sanidade sobem em cada NEX. Além disso:</p>
  <dl>
    {#each ganhos as g (g.nex)}
      <dt>{g.nex}%</dt>
      <dd>{g.textos.join(', ') || 'Só os números'}</dd>
    {/each}
  </dl>
</section>

{#if antes.length}
  <section class="painel antes">
    <h2 class="titulo-secao">Parece faltar de antes</h2>
    <p>Pelas regras, um {s.classe} de NEX {agente.nex}% teria mais: {antes.join(', ')}. A conta é pelos nomes da ficha, então confira se falta mesmo.</p>
    <label>
      <input type="checkbox" checked={s.completar} onchange={(e) => subida.escolher({ completar: e.currentTarget.checked })} />
      <span>Escolher isso também agora</span>
    </label>
  </section>
{/if}

<style>
  section {
    margin-bottom: var(--space-3);
  }
  p {
    color: var(--texto-suave);
  }
  .opcoes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: var(--space-2);
  }
  .opcoes button {
    display: grid;
    justify-items: center;
    min-height: 60px;
    padding: var(--space-2);
  }
  .opcoes b {
    font-size: 20px;
  }
  .opcoes button[aria-checked='true'] {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  small {
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  .classe {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-3) var(--space-5);
    margin-top: var(--space-4);
  }
  .classe label {
    display: grid;
    gap: var(--space-1);
  }
  .classe select {
    min-height: 42px;
    min-width: 180px;
  }
  .classe p {
    margin: 0 0 var(--space-2);
    color: var(--texto);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--space-2) var(--space-4);
    margin: 0;
  }
  dt {
    font-weight: 700;
  }
  dd {
    margin: 0;
    color: var(--texto-suave);
  }
  .antes {
    --canto: var(--aviso);
  }
  .antes label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    font-weight: 650;
  }
</style>
