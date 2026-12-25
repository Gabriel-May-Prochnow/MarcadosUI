<script lang="ts">
  import { CRIACAO_CLASSES } from '../lib/catalogo/criacao'
  import { poderPorId, trilhasDaClasse } from '../lib/criacao'
  import { CLASSES, NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS, nomePericia, type ClasseCalculo } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const classes = $derived<ClasseCalculo[]>([
    ...NOMES_CLASSES_OFICIAIS,
    ...NOMES_CLASSES_HOMEBREW.filter((c) => e.naoOficial || e.classe === c),
  ])

  function textoPericias(classe: ClasseCalculo) {
    const c = CRIACAO_CLASSES[classe]
    if (c.livres === null) return 'À escolha, conforme o PDF'
    const certas = [...c.fixas.map(nomePericia), ...c.opcoes.map((par) => par.map(nomePericia).join(' ou '))]
    return `${certas.length ? `${certas.join(', ')} e mais ` : ''}${c.livres} + Intelecto à escolha`
  }
</script>

<div class="classes">
  {#each classes as classe (classe)}
    {@const c = CLASSES[classe]}
    {@const regra = CRIACAO_CLASSES[classe]}
    {@const escolhida = e.classe === classe}
    <article class:escolhida>
      <button type="button" class="cartao" aria-pressed={escolhida} onclick={() => escolher({ classe })}>
        <span class="topo">
          <strong class="letra-tema">{classe}</strong>
          {#if escolhida}<Icone nome="check" tamanho={22} />{/if}
        </span>
        {#if regra.livres === null}<small class="aviso">Não oficial</small>{/if}
        <span class="resumo">{regra.resumo}</span>
        <span class="numeros">
          <span><b>{c.pvInicial}</b> + VIG <small>Vida</small></span>
          <span><b>{c.peInicial}</b> + PRE <small>Esforço</small></span>
          <span><b>{c.sanInicial}</b> <small>Sanidade</small></span>
        </span>
      </button>
    </article>
  {/each}
</div>

{#if e.classe}
  {@const regra = CRIACAO_CLASSES[e.classe]}
  {@const c = CLASSES[e.classe]}
  <section class="painel detalhes">
    <h2 class="titulo-secao">{e.classe}</h2>
    <dl>
      <dt>Perícias</dt><dd>{textoPericias(e.classe)}</dd>
      {#if regra.proficiencias}<dt>Sabe usar</dt><dd>{regra.proficiencias}</dd>{/if}
      <dt>A cada NEX</dt><dd>+{c.pvPorNex} PV (+ Vigor), +{c.pePorNex} PE (+ Presença), +{c.sanPorNex} SAN</dd>
      <dt>Trilhas</dt><dd>{trilhasDaClasse(e.classe).map((t) => t.nome).join(', ')}</dd>
    </dl>
    <div class="habilidades">
      {#each regra.habilidades.filter(([, nex]) => e.nex >= nex) as [id] (id)}
        <TextoPoder poder={poderPorId(id)!} inteiro />
      {/each}
    </div>
  </section>
{/if}

<style>
  .classes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  article {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
  }
  article.escolhida {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  .cartao {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: 100%;
    height: 100%;
    padding: var(--space-4);
    border: none;
    background: none;
    text-align: left;
  }
  .topo {
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--destaque-forte);
  }
  .topo strong {
    color: var(--texto);
    font-size: calc(24px * var(--escala-titulo));
    line-height: 1.1;
  }
  .aviso {
    color: var(--aviso);
  }
  .resumo {
    color: var(--texto-suave);
    flex: 1;
  }
  .numeros {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
  }
  .numeros b {
    font-size: var(--texto-g);
  }
  .numeros small {
    display: block;
    color: var(--texto-fraco);
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: var(--space-2) var(--space-4);
    margin: 0 0 var(--space-4);
  }
  dt {
    color: var(--texto-fraco);
  }
  dd {
    margin: 0;
  }
  .habilidades {
    display: grid;
    gap: var(--space-3);
  }
  @media (max-width: 600px) {
    dl {
      grid-template-columns: 1fr;
      gap: 0;
    }
    dd {
      margin-bottom: var(--space-2);
    }
  }
</style>
