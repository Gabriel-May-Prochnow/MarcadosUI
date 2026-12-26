<script lang="ts">
  // O que falta e o que muda na ficha, antes de gravar.
  import { calcular } from '../lib/calculos'
  import { TRILHA_DE_FORA, lembretesDaSubida, pendenciasDaSubida, trilhaDaFicha } from '../lib/nivel'
  import { PASSOS_NIVEL } from '../lib/nivelPassos'
  import { ATRIBUTOS, NOMES_ATRIBUTOS, PERICIAS } from '../lib/regras'
  import { nomeTema, temaDaAfinidade } from '../lib/temas'
  import { subida } from './subida.svelte'

  const antes = $derived(subida.agente!)
  const depois = $derived(subida.novo!)
  const s = $derived(subida.s!)
  const faltam = $derived(pendenciasDaSubida(antes, s))
  const lembrar = $derived(lembretesDaSubida(s))
  const a = $derived(calcular(antes))
  const d = $derived(calcular(depois))
  const manuais = $derived((['pv', 'san', 'pe', 'pd'] as const).some((r) => a[r].manual))

  const numeros = $derived([
    { nome: 'Vida', de: a.pv.max, para: d.pv.max },
    ...(antes.optionalRules.determination
      ? [{ nome: 'Determinação', de: a.pd.max, para: d.pd.max }]
      : [
          { nome: 'Esforço', de: a.pe.max, para: d.pe.max },
          { nome: 'Sanidade', de: a.san.max, para: d.san.max },
        ]),
    { nome: 'PE por turno', de: a.limitePe, para: d.limitePe },
    { nome: 'Defesa', de: a.defesa, para: d.defesa },
    ...(depois.rituals.list.length ? [{ nome: 'DT de rituais', de: a.dtRituais, para: d.dtRituais }] : []),
  ])
  const afinidade = $derived(antes.affinity ? null : temaDaAfinidade(depois.affinity))
  const listas = $derived(
    [
      { nome: 'Atributos', textos: ATRIBUTOS.filter((k) => depois.attributes[k] !== antes.attributes[k]).map((k) => `${NOMES_ATRIBUTOS[k]} ${depois.attributes[k]}`) },
      { nome: 'Perícias', textos: PERICIAS.filter((p) => depois.skills[p.chave].training !== antes.skills[p.chave].training).map((p) => `${p.nome} +${depois.skills[p.chave].training}`) },
      { nome: 'Trilha', textos: s.trilha && s.trilha !== TRILHA_DE_FORA && s.trilha !== trilhaDaFicha(antes, s.classe) ? [s.trilha] : [] },
      { nome: 'Afinidade', textos: afinidade ? [nomeTema(afinidade)] : [] },
      { nome: 'Habilidades novas', textos: depois.abilities.slice(antes.abilities.length).map((h) => h.title) },
      { nome: 'Rituais novos', textos: depois.rituals.list.slice(antes.rituals.list.length).map((r) => r.name) },
    ].filter((l) => l.textos.length),
  )
  const nomePasso = (chave: string) => PASSOS_NIVEL.find((p) => p.chave === chave)!.nome
</script>

{#if faltam.length}
  <section class="painel faltam">
    <h2 class="titulo-secao">Falta para o NEX {s.para}%</h2>
    <ul>
      {#each faltam as p, i (i)}
        <li><a href="#/nivel/{encodeURIComponent(antes.id)}/{p.passo}">{nomePasso(p.passo)}</a> {p.texto}</li>
      {/each}
    </ul>
    <p>Dá para subir assim mesmo e terminar na ficha.</p>
  </section>
{/if}

<section class="painel">
  <h2 class="titulo-secao">NEX {antes.nex}% → {depois.nex}%</h2>
  <div class="numeros">
    {#each numeros as n (n.nome)}
      <div>
        <span>{n.nome}</span>
        <b>{#if n.de !== n.para}<small>{n.de} →</small>{/if}{n.para}</b>
      </div>
    {/each}
  </div>
  {#if manuais}<p>Os máximos digitados à mão continuam seus: somei só o que este aumento de NEX dá.</p>{/if}
  <dl>
    {#each listas as l (l.nome)}
      <dt>{l.nome}</dt>
      <dd>{l.textos.join(', ')}</dd>
    {/each}
  </dl>
  <p>O que a ficha já tem fica como está.</p>
</section>

{#if lembrar.length}
  <section class="painel">
    <h2 class="titulo-secao">Para lembrar</h2>
    <ul>{#each lembrar as l (l)}<li>{l}</li>{/each}</ul>
  </section>
{/if}

<style>
  section {
    margin-bottom: var(--space-3);
  }
  .faltam {
    --canto: var(--aviso);
  }
  ul {
    margin: 0 0 var(--space-2);
    padding-left: var(--space-4);
  }
  li {
    margin-bottom: var(--space-1);
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  .numeros {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .numeros div {
    display: grid;
  }
  .numeros span {
    color: var(--texto-suave);
  }
  .numeros b {
    font-size: 24px;
    font-variant-numeric: tabular-nums;
  }
  small {
    color: var(--texto-fraco);
    margin-right: var(--space-1);
    font-size: 16px;
    font-weight: 400;
  }
  dl {
    margin: var(--space-3) 0 0;
  }
  dt {
    color: var(--texto-fraco);
    font-weight: 600;
  }
  dd {
    margin: 0 0 var(--space-3);
  }
</style>
