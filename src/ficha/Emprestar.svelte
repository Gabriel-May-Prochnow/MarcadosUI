<script lang="ts">
  // Uma habilidade, um ritual ou uma perícia de outra pessoa, por um tempo: escolhe no catálogo ou aqui mesmo.
  import { habilidadeDoCatalogo, PODERES, ritualDoCatalogo } from '../lib/catalogo'
  import type { BotaoDaHabilidade } from '../lib/acoesDeHabilidade'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { chaveDosValores, chaveDoTreino, poderesDaTrilha, serveEmprestar, trilhasParaImitar } from '../lib/emprestados'
  import type { Habilidade } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { nomeBonito } from '../lib/habilidadesAutomaticas'
  import { nomePericia, PERICIAS } from '../lib/regras'
  import { emprestar, type Emprestado } from '../lib/rolagens'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import CatalogoPoderes from '../componentes/CatalogoPoderes.svelte'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'

  let { h, b, custo, enviar }: { h: Habilidade; b: Extract<BotaoDaHabilidade, { faz: 'empresta' }>; custo: string; /** Conta ao mestre, quando quem recebe é um aliado do mapa. */ enviar: (efeito: string) => void } = $props()

  const agente = $derived(ficha.agente!)
  const nome = $derived(nomeBonito(h) || 'habilidade')
  const quais = $derived(b.empresta.quais)
  let aberto = $state(false)
  const trilhas = trilhasParaImitar(PODERES)
  let trilha = $state(trilhas[0])
  const pericias = $derived(quais === 'treino' ? PERICIAS.filter((p) => (agente.skills[p.chave]?.training ?? 0) > 0) : PERICIAS)
  let escolhida = $state('')
  const pericia = $derived(pericias.some((p) => p.chave === escolhida) ? escolhida : (pericias[0]?.chave ?? ''))
  let dados = $state(1)
  let bonus = $state(0)

  async function usar(x: Emprestado, efeito = '') {
    aberto = false
    if ((await emprestar(h, b, x)) && b.empresta.outro && efeito) enviar(efeito)
  }
  function tocar() {
    if (quais === 'trilha') return void usar({ nome: trilha, habilidades: poderesDaTrilha(PODERES, trilha).map((p) => ({ ...habilidadeDoCatalogo(p), description: descricaoDe(p.id) })) })
    if (quais === 'treino') {
      const chave = chaveDoTreino(pericia, agente.skills[pericia].training)
      return void usar({ nome: `${nomePericia(pericia)}`, efeito: chave }, chave)
    }
    if (quais === 'pericia') {
      // O efeito guarda a diferença para a perícia da própria ficha.
      const minha = ficha.calc!.pericias[pericia]
      return void usar({ nome: nomePericia(pericia), efeito: chaveDosValores(pericia, dados - minha.valorAtributo, bonus - minha.bonus) })
    }
    aberto = true
  }
</script>

<div class="emprestar">
  {#if quais === 'trilha'}
    <label>Trilha <select bind:value={trilha} aria-label="Trilha para imitar">{#each trilhas as t (t)}<option>{t}</option>{/each}</select></label>
  {:else if quais === 'treino' || quais === 'pericia'}
    <label>Perícia <select bind:value={() => pericia, (v) => (escolhida = v)} aria-label="Perícia para {nome}">{#each pericias as p (p.chave)}<option value={p.chave}>{p.nome}</option>{/each}</select></label>
    {#if quais === 'pericia'}
      <label>Dados <CampoNumero bind:valor={dados} min={-5} max={15} aria-label="Dados da outra pessoa" /></label>
      <label>Bônus <CampoNumero bind:valor={bonus} min={-20} max={60} aria-label="Bônus da outra pessoa" /></label>
    {/if}
  {/if}
  <button disabled={ficha.somenteLeitura || ((quais === 'treino' || quais === 'pericia') && !pericia)} onclick={tocar} aria-label="{nome}: {b.rotulo}{custo ? `, ${custo}` : ''}">{b.rotulo}{#if custo} <b>{custo}</b>{/if}</button>
</div>

{#if quais === 'poder' || quais === 'ensinado'}
  <CatalogoPoderes {aberto} titulo={nome} verbo="Escolher" so={(p) => serveEmprestar(quais, p)} onfechar={() => (aberto = false)} jaAdicionados={new Set()} onadicionar={(p) => usar({ nome: p.nome, habilidades: [{ ...habilidadeDoCatalogo(p), description: descricaoDe(p.id) }] }, p.id)} />
{:else if quais === 'ritual'}
  <CatalogoRituais {aberto} titulo={nome} verbo="Escolher" onfechar={() => (aberto = false)} jaAdicionados={new Set()} onadicionar={(r) => usar({ nome: r.nome, ritual: { ...ritualDoCatalogo(r), description: descricaoDe(r.id) } })} />
{/if}

<style>
  .emprestar {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  select {
    min-height: 44px;
    max-width: 100%;
  }
  label :global(input) {
    width: 4em;
    min-height: 44px;
  }
  button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
  }
</style>
