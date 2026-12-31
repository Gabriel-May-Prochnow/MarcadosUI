<script lang="ts">
  import { NEX_TRILHA } from '../lib/catalogo/criacao'
  import {
    circuloMaximo,
    circulosDemais,
    conferirRequisito,
    cotaRituais,
    criacaoDaClasse,
    escolhasEnsinadas,
    montarAgente,
    opcoesDaVaga,
    poderesDaFicha,
    vagasDePoder,
  } from '../lib/criacao'
  import { NEX_AFINIDADE } from '../lib/temas'
  import EscolhaAfinidade from './EscolhaAfinidade.svelte'
  import EscolhasEnsinadas from './EscolhasEnsinadas.svelte'
  import ListaTrilhas from './ListaTrilhas.svelte'
  import RituaisEscolhidos from './RituaisEscolhidos.svelte'
  import TextoPoder from './TextoPoder.svelte'
  import VagasDePoder from './VagasDePoder.svelte'
  import { escolher, rascunho } from './rascunho.svelte'

  const e = $derived(rascunho.e)
  const classe = $derived(criacaoDaClasse(e))
  const vagas = $derived(vagasDePoder(e))
  /** Os da trilha aparecem dentro dela, então não se repetem aqui. */
  const recebidos = $derived(poderesDaFicha(e).filter((p) => !p.vaga && p.poder.tipo !== 'trilha'))
  const agente = $derived(montarAgente(e))
  const ensinadas = $derived(escolhasEnsinadas(e))
  const cota = $derived(cotaRituais(e))
</script>

{#if !classe}
  <p class="painel">Escolha a classe primeiro: os poderes dependem dela. <a href="#/criar/classe">Ir para Classe</a></p>
{/if}

{#if classe && e.nex >= NEX_TRILHA}
  <section class="painel">
    <h2 class="titulo-secao">Trilha</h2>
    <ListaTrilhas classe={e.classe} trilha={e.trilha} nex={e.nex} escolher={(trilha) => escolher({ trilha })} />
  </section>
{/if}

{#if e.nex >= NEX_AFINIDADE}
  <EscolhaAfinidade atual={e.afinidade} explicacao="O tema do site muda junto com a escolha." escolher={(afinidade) => escolher({ afinidade })} />
{/if}

{#if vagas.length}
  <section class="painel">
    <h2 class="titulo-secao">Poderes para escolher</h2>
    <VagasDePoder
      {vagas}
      classe={e.classe}
      escolhidos={e.poderes}
      opcoes={(v) => opcoesDaVaga(e, v)}
      requisito={(p, v) => conferirRequisito(p, e, v)}
      mudar={(poderes) => escolher({ poderes })}
    />
  </section>
{/if}

{#if classe?.rituais && !cota}
  <section class="painel">
    <h2 class="titulo-secao">Rituais</h2>
    <p class="sem-rituais">{e.classe} começa a aprender rituais no NEX 10%.</p>
  </section>
{/if}

{#if cota}
  <RituaisEscolhidos
    escolhidos={e.rituais}
    total={cota.total}
    doCirculo={cota.doCirculo}
    demais={circulosDemais(e).length > 0}
    circuloMaximo={circuloMaximo(e.nex)}
    mudar={(rituais) => escolher({ rituais })}
  />
{/if}

{#if ensinadas.length}
  <EscolhasEnsinadas {agente} abertas={ensinadas} aprendidos={e.aprendidos} mudar={(aprendidos) => escolher({ aprendidos })} />
{/if}

{#if recebidos.length}
  <section class="painel">
    <h2 class="titulo-secao">Você já recebe</h2>
    <div class="recebidos">
      {#each recebidos as r (r.poder.id)}<TextoPoder poder={r.poder} motivo={r.motivo} />{/each}
    </div>
  </section>
{/if}

<style>
  section {
    margin-bottom: var(--space-3);
  }
  .sem-rituais {
    margin: 0;
  }
  .recebidos {
    display: grid;
    gap: var(--space-3);
  }
</style>
