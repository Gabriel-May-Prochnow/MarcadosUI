<script lang="ts">
  import { CRIACAO_CLASSES } from '../lib/catalogo/criacao'
  import { poderPorId, trilhasDaClasse } from '../lib/criacao'
  import { CLASSES, NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS, nomePericia, type ClasseCalculo } from '../lib/regras'
  import { TRILHAS_SOBREVIVENTE } from '../lib/sobreviventeSubir'
  import Icone from '../componentes/Icone.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import { mostrarEscolhida } from './mostrar'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const naoOficial = (c: ClasseCalculo) => (NOMES_CLASSES_HOMEBREW as readonly string[]).includes(c)
  let lista: HTMLElement | undefined = $state()
  const classes = $derived<ClasseCalculo[]>([
    ...NOMES_CLASSES_OFICIAIS,
    'Sobrevivente',
    ...NOMES_CLASSES_HOMEBREW.filter((c) => e.naoOficial || e.classe === c),
  ])

  function usar(classe: ClasseCalculo) {
    escolher({ classe })
    mostrarEscolhida(lista)
  }

  function textoPericias(classe: ClasseCalculo) {
    const c = CRIACAO_CLASSES[classe]
    const certas = [...c.fixas.map(nomePericia), ...c.opcoes.map((par) => par.map(nomePericia).join(' ou '))]
    return `${certas.length ? `${certas.join(', ')} e mais ` : ''}${c.livres} + Intelecto à escolha`
  }
</script>

<div class="classes" bind:this={lista}>
  {#each classes as classe (classe)}
    {@const c = CLASSES[classe]}
    {@const regra = CRIACAO_CLASSES[classe]}
    {@const escolhida = e.classe === classe}
    <article class:escolhida>
      <button type="button" class="cartao" aria-pressed={escolhida} onclick={() => usar(classe)}>
        <span class="topo">
          <strong class="letra-tema">{classe}</strong>
          {#if escolhida}<Icone nome="check" tamanho={22} />{/if}
        </span>
        {#if classe === 'Sobrevivente'}<small class="aviso">NEX 0%, do Sobrevivendo ao Horror</small>{/if}
        {#if naoOficial(classe)}<small class="aviso">Não oficial</small>{/if}
        <span class="resumo">{regra.resumo}</span>
        <span class="numeros">
          <span><b>{c.pvInicial}</b> + VIG <small>Vida</small></span>
          <span><b>{c.peInicial}</b> + PRE <small>Esforço</small></span>
          <span><b>{c.sanInicial}</b> <small>Sanidade</small></span>
        </span>
      </button>
      {#if escolhida}
        <div class="detalhes">
          <dl>
            <dt>Perícias</dt><dd>{textoPericias(classe)}</dd>
            {#if regra.proficiencias}<dt>Sabe usar</dt><dd>{regra.proficiencias}</dd>{/if}
            {#if classe === 'Sobrevivente'}
              <dt>A cada estágio</dt><dd>+2 PV, +1 PE, +2 SAN. São cinco, um por missão, e se sobe na própria ficha</dd>
              <dt>Trilhas</dt><dd>{TRILHAS_SOBREVIVENTE.join(', ')}, no 2º estágio</dd>
              <dt>Depois</dt><dd>Com treinamento, vira combatente, especialista ou ocultista no NEX 5%</dd>
            {:else}
              <dt>A cada NEX</dt><dd>+{c.pvPorNex} PV (+ Vigor), +{c.pePorNex} PE (+ Presença), +{c.sanPorNex} SAN</dd>
              <dt>Trilhas</dt><dd>{trilhasDaClasse(classe).map((t) => t.nome).join(', ')}</dd>
            {/if}
          </dl>
          <div class="habilidades">
            {#each regra.habilidades.filter(([, nex]) => e.nex >= nex) as [id] (id)}
              <TextoPoder poder={poderPorId(id)!} inteiro />
            {/each}
          </div>
        </div>
      {/if}
    </article>
  {/each}
</div>

<style>
  .classes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
  article {
    flex: 1 1 240px;
    scroll-margin: 90px;
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-elevado);
  }
  /* A escolhida ocupa a linha toda e mostra os detalhes dentro dela. */
  article.escolhida {
    flex-basis: 100%;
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
  .escolhida .cartao {
    height: auto;
  }
  /* No celular o toque deixa a cor de passar o mouse, que partia o cartão em dois. */
  .escolhida .cartao,
  .escolhida .cartao:hover:not(:disabled) {
    background: none;
  }
  .detalhes {
    margin: 0 var(--space-4);
    padding: var(--space-4) 0;
    border-top: 1px solid var(--borda);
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
