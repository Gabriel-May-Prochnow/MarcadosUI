<script lang="ts">
  import { rotuloDoNex } from '../lib/sobrevivente'
  import type { Calculado } from '../lib/calculos'
  import { lembretes, pendencias, periciasDaCriacao, poderesDaFicha, treinoDe, itemPorId, ritualPorId } from '../lib/criacao'
  import { PASSOS } from '../lib/criacaoPassos'
  import type { Agente } from '../lib/esquema'
  import { ATRIBUTOS, NOMES_ATRIBUTOS, nomePericia } from '../lib/regras'
  import { nomeTema, temaDaAfinidade } from '../lib/temas'
  import Icone from '../componentes/Icone.svelte'
  import { rascunho } from './rascunho.svelte'

  let { agente, calc }: { agente: Agente; calc: Calculado } = $props()
  const e = $derived(rascunho.e)
  const afinidade = $derived(temaDaAfinidade(agente.affinity))
  const faltam = $derived(pendencias(e))
  const lembrar = $derived(lembretes(e))
  const treinadas = $derived(periciasDaCriacao(e).treinadas)
  const nomePasso = (chave: string) => PASSOS.find((p) => p.chave === chave)!.nome

  const listas = $derived([
    { nome: 'Perícias treinadas', passo: 'pericias', texto: treinadas.map((p) => `${nomePericia(p)} +${treinoDe(e, p, treinadas)}`) },
    { nome: 'Habilidades', passo: 'poderes', texto: poderesDaFicha(e).map((p) => p.poder.nome) },
    { nome: 'Rituais', passo: 'poderes', texto: e.rituais.map((id) => ritualPorId(id)!.nome) },
    { nome: 'Equipamento', passo: 'equipamento', texto: e.itens.map((x) => `${itemPorId(x.id)!.nome}${x.qtd > 1 ? ` (x${x.qtd})` : ''}`) },
  ].filter((l) => l.texto.length))
</script>

{#if faltam.length}
  <section class="painel faltam">
    <h2 class="titulo-secao">Confira antes de criar</h2>
    <ul>
      {#each faltam as p, i (i)}
        <li><a href="#/criar/{p.passo}">{nomePasso(p.passo)}</a> {p.texto}</li>
      {/each}
    </ul>
    <p>Dá para criar assim mesmo e terminar na ficha.</p>
  </section>
{/if}

<section class="painel">
  <h2 class="titulo-secao">{agente.info.name || 'Agente sem nome'}</h2>
  <p class="sub">{[agente.info.class, agente.info.track, agente.info.origin, rotuloDoNex(agente), afinidade && `Afinidade com ${nomeTema(afinidade)}`].filter(Boolean).join(' · ')}</p>
  <div class="numeros">
    <span><b>{calc.pv.max}</b> Vida</span>
    <span><b>{calc.pe.max}</b> Esforço</span>
    <span><b>{calc.san.max}</b> Sanidade</span>
    <span><b>{calc.defesa}</b> Defesa</span>
    {#if e.rituais.length}<span><b>{calc.dtRituais}</b> DT de rituais</span>{/if}
  </div>
  <div class="numeros atributos">
    {#each ATRIBUTOS as a (a)}<span title={NOMES_ATRIBUTOS[a]}><b>{agente.attributes[a]}</b> {a}</span>{/each}
  </div>
  <dl>
    {#each listas as l (l.nome)}
      <dt>{l.nome} <a href="#/criar/{l.passo}" aria-label="Mudar {l.nome}"><Icone nome="lapis" tamanho={14} /></a></dt>
      <dd>{l.texto.join(', ')}</dd>
    {/each}
  </dl>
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
  .faltam p,
  .sub {
    color: var(--texto-suave);
    margin-bottom: var(--space-3);
  }
  .numeros {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
    margin-bottom: var(--space-3);
    color: var(--texto-suave);
  }
  .numeros b {
    font-size: 26px;
    color: var(--texto);
  }
  .atributos b {
    font-size: 20px;
  }
  dt {
    color: var(--texto-fraco);
    font-weight: 600;
  }
  dd {
    margin: 0 0 var(--space-3);
  }
</style>
