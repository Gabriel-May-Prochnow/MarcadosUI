<script lang="ts">
  import { NEX_TRILHA } from '../lib/catalogo/criacao'
  import { TRILHA_DE_FORA, circulosPassados, ehSegundaVez, opcoesDeVaga, requisitoDaVaga, temRitual, trilhaDaFicha } from '../lib/nivel'
  import EscolhaAfinidade from '../criacao/EscolhaAfinidade.svelte'
  import EscolhasEnsinadas from '../criacao/EscolhasEnsinadas.svelte'
  import ListaTrilhas from '../criacao/ListaTrilhas.svelte'
  import RituaisEscolhidos from '../criacao/RituaisEscolhidos.svelte'
  import TextoPoder from '../criacao/TextoPoder.svelte'
  import VagasDePoder from '../criacao/VagasDePoder.svelte'
  import { subida } from './subida.svelte'

  const agente = $derived(subida.agente!)
  const s = $derived(subida.s!)
  const x = $derived(subida.x!)
  const jaTinha = $derived(trilhaDaFicha(agente, s.classe))
  let trocando = $state(false)
  const alternar = (id: string) => subida.escolher({ recusados: s.recusados.includes(id) ? s.recusados.filter((r) => r !== id) : [...s.recusados, id] })
</script>

{#if s.para >= NEX_TRILHA}
  <section class="painel">
    <h2 class="titulo-secao">Trilha</h2>
    {#if jaTinha && !trocando}
      <p class="atual">
        <span>{s.trilha === TRILHA_DE_FORA ? 'A trilha da ficha não está no catálogo, então o que ela dá você adiciona depois, na ficha.' : s.trilha}</span>
        <button type="button" onclick={() => (trocando = true)}>{s.trilha === TRILHA_DE_FORA ? 'Escolher do catálogo' : 'Trocar'}</button>
      </p>
    {:else}
      <ListaTrilhas classe={s.classe} trilha={s.trilha} nex={s.para} escolher={(trilha) => subida.escolher({ trilha })} />
      <label class="fora">
        <input type="checkbox" checked={s.trilha === TRILHA_DE_FORA} onchange={(e) => subida.escolher({ trilha: e.currentTarget.checked ? TRILHA_DE_FORA : '' })} />
        <span>Minha trilha não está aqui</span>
      </label>
    {/if}
  </section>
{/if}

{#if x.escolherAfinidade}
  <EscolhaAfinidade atual={s.afinidade} explicacao="O tema da ficha e o do site mudam junto quando você terminar." escolher={(afinidade) => subida.escolher({ afinidade })} />
{/if}

{#if x.vagas.length}
  <section class="painel">
    <h2 class="titulo-secao">Poderes para escolher</h2>
    <VagasDePoder
      vagas={x.vagas}
      classe={s.classe}
      escolhidos={s.poderes}
      opcoes={(v) => opcoesDeVaga(agente, s, v)}
      requisito={(p, v) => requisitoDaVaga(agente, s, p, v)}
      nota={(p, v) => (ehSegundaVez(agente, s, v, p) ? 'Segunda vez: ganha a Afinidade' : '')}
      mudar={(poderes) => subida.escolher({ poderes })}
    />
  </section>
{/if}

{#if x.rituais.total}
  <RituaisEscolhidos
    escolhidos={s.rituais}
    total={x.rituais.total}
    doCirculo={x.rituais.doCirculo}
    demais={circulosPassados(s, x).length > 0}
    circuloMaximo={x.rituais.circuloMaximo}
    jaTem={(id) => temRitual(agente, id)}
    mudar={(rituais) => subida.escolher({ rituais })}
  />
{/if}

{#if subida.ensinadas.length}
  <EscolhasEnsinadas agente={subida.novo!} abertas={subida.ensinadas} aprendidos={s.aprendidos} mudar={(aprendidos) => subida.escolher({ aprendidos })} />
{/if}

{#if x.recebidos.length}
  <section class="painel">
    <h2 class="titulo-secao">Entram na ficha sem escolher</h2>
    <p class="ajuda">Desmarque o que a ficha já tiver com outro nome.</p>
    <ul>
      {#each x.recebidos as r (r.poder.id)}
        <li>
          <input type="checkbox" checked={!s.recusados.includes(r.poder.id)} onchange={() => alternar(r.poder.id)} aria-label="Adicionar {r.poder.nome}" />
          <TextoPoder poder={r.poder} motivo={r.antigo ? `${r.motivo}, de antes` : r.motivo} />
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section {
    margin-bottom: var(--space-3);
  }
  .atual {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin: 0;
  }
  .atual button {
    flex: none;
  }
  .fora {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    margin-top: var(--space-2);
  }
  .ajuda {
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: start;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  li input {
    width: 20px;
    height: 20px;
    margin: 0;
  }
</style>
