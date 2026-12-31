<script lang="ts">
  // O que as habilidades deixam aprender: uma linha por ritual ou poder. Usado na criação e em "Passar de nível".
  import { nomeDaVaga, requisitoEnsinado, serve, type EscolhaAberta, type VagaEnsinada } from '../lib/aprendizados'
  import { poderPorId, ritualPorId } from '../lib/criacao'
  import type { Agente } from '../lib/esquema'
  import EscolherAprendizado from '../componentes/EscolherAprendizado.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { agente, abertas, aprendidos, mudar }: { /** Com o que já foi escolhido. */ agente: Agente; abertas: EscolhaAberta[]; aprendidos: Record<string, string[]>; mudar: (aprendidos: Record<string, string[]>) => void } = $props()

  let aberta = $state.raw<{ x: EscolhaAberta; i: number; vaga: VagaEnsinada } | null>(null)

  /** O escolhido, se ainda serve na vaga. */
  const escolhido = (x: EscolhaAberta, i: number) => {
    const id = aprendidos[x.chave]?.[i] ?? ''
    return id && serve(agente, x.vagas[i], id) ? id : ''
  }
  function por(x: EscolhaAberta, i: number, id: string) {
    mudar({ ...aprendidos, [x.chave]: x.vagas.map((_, n) => (n === i ? id : escolhido(x, n))) })
    aberta = null
  }
</script>

<section class="painel">
  <h2 class="titulo-secao">O que as habilidades ensinam</h2>
  {#each abertas as x (x.chave)}
    <h3>{x.nome}</h3>
    <ul>
      {#each x.vagas as vaga, i (i)}
        {@const id = escolhido(x, i)}
        {@const p = poderPorId(id)}
        {@const nome = p?.nome ?? ritualPorId(id)?.nome}
        <li>
          <span class="corpo">
            {#if nome}<strong>{nome}</strong>{/if}
            <small>{nomeDaVaga(vaga)}{#if p?.requisitos && requisitoEnsinado(agente, p) !== 'ok'} · {requisitoEnsinado(agente, p) === 'falta' ? 'Falta' : 'Confira'}: {p.requisitos}{/if}</small>
          </span>
          <button type="button" class:botao-primario={!nome} onclick={() => (aberta = { x, i, vaga })} aria-label="{nome ? 'Trocar' : 'Escolher'}: {x.nome}, {nomeDaVaga(vaga)}">{nome ? 'Trocar' : 'Escolher'}</button>
          {#if nome}<button type="button" class="botao-icone" onclick={() => por(x, i, '')} title="Tirar" aria-label="Tirar {nome}"><Icone nome="fechar" tamanho={16} /></button>{/if}
        </li>
      {/each}
    </ul>
  {/each}
</section>

<EscolherAprendizado {agente} vaga={aberta?.vaga ?? null} onfechar={() => (aberta = null)} escolher={(id) => aberta && por(aberta.x, aberta.i, id)} />

<style>
  section {
    margin-bottom: var(--space-3);
  }
  h3 {
    margin: var(--space-3) 0 0;
    font-size: 1rem;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .corpo {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  small {
    color: var(--texto-suave);
  }
  li button {
    flex: none;
    min-height: 44px;
  }
</style>
