<script lang="ts">
  // Contadores e cronômetros da mesa: criar, mostrar aos jogadores e apagar. Mexer neles é no próprio mapa.
  import { gerarCodigo } from '../../lib/campanhaMapeamento'
  import { LETRAS_CONTADOR, LIMITE_CONTADORES, novoContador, novoCronometro, PARTES_MAX, relogio, faltam } from '../../lib/mesa/contadores'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import Icone from '../../componentes/Icone.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  const jogo = $derived(mestre.jogo)
  let nome = $state('')
  let tipo = $state<'partes' | 'tempo'>('partes')
  let partes = $state(6)
  let minutos = $state(10)

  function criar(e: Event) {
    e.preventDefault()
    const n = nome.trim() || (tipo === 'partes' ? 'Contador' : 'Tempo')
    jogo.mudarContadores([...jogo.contadores, tipo === 'partes' ? novoContador(gerarCodigo(12), n, partes) : novoCronometro(gerarCodigo(12), n, minutos)])
    nome = ''
  }
  const mostrar = (id: string, visivel: boolean) => jogo.mudarContadores(jogo.contadores.map((c) => (c.id === id ? { ...c, visivel } : c)))
</script>

<p class="fraco">Ficam no alto do mapa: o ritual que se completa, o alarme, o tempo até a polícia chegar.</p>
{#if jogo.contadores.length}
  <ul>
    {#each jogo.contadores as c (c.id)}
      <li>
        <span>{c.nome} <small>{c.tipo === 'partes' ? `${c.cheias} de ${c.total}` : relogio(faltam(c, Date.now()))}</small></span>
        <button class="botao-icone" aria-pressed={c.visivel} onclick={() => mostrar(c.id, !c.visivel)} aria-label="{c.visivel ? 'Esconder' : 'Mostrar'} {c.nome} aos jogadores" title={c.visivel ? 'Os jogadores veem. Esconder' : 'Só você vê. Mostrar'}><Icone nome={c.visivel ? 'olho' : 'olho-fechado'} tamanho={16} /></button>
        <button class="botao-icone" onclick={() => jogo.mudarContadores(jogo.contadores.filter((x) => x.id !== c.id))} aria-label="Apagar {c.nome}" title="Apagar"><Icone nome="lixeira" tamanho={14} /></button>
      </li>
    {/each}
  </ul>
{/if}
<form onsubmit={criar}>
  <label>Nome <input bind:value={nome} maxlength={LETRAS_CONTADOR} placeholder={tipo === 'partes' ? 'O ritual se completa' : 'A polícia chega'} autocomplete="off" /></label>
  <div>
    <label>
      Tipo
      <select bind:value={tipo}>
        <option value="partes">Partes</option>
        <option value="tempo">Cronômetro</option>
      </select>
    </label>
    {#if tipo === 'partes'}<label>Quantas <CampoNumero bind:valor={partes} min={2} max={PARTES_MAX} /></label>{:else}<label>Minutos <CampoNumero bind:valor={minutos} min={1} max={1440} /></label>{/if}
  </div>
  <button class="botao-primario" disabled={jogo.contadores.length >= LIMITE_CONTADORES}>Adicionar</button>
</form>

<style>
  form,
  label,
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  label {
    gap: var(--space-1);
    min-width: 0;
  }
  label > :global(:is(input, select)) {
    width: 100%;
    min-width: 0;
    min-height: 40px;
  }
  form div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  li span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0;
  }
  small,
  .fraco {
    color: var(--texto-suave);
  }
</style>
