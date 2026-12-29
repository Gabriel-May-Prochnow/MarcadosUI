<script lang="ts" module>
  /** O que está sendo escrito continua aqui se o painel fechar antes de anotar. */
  let trecho = $state('')
</script>

<script lang="ts">
  // Diário do grupo, separado por sessão (todos leem; o mestre edita e os jogadores acrescentam), e as
  // anotações só do mestre. Anotar é digitar e Enter, com o mapa à vista.
  import { onMount } from 'svelte'
  import { porSessao } from '../lib/mesa/diario'
  import type { TestePreparado } from '../lib/mesa/testesPreparados'
  import { LETRAS_DIARIO, LETRAS_TRECHO } from '../lib/mesa/protocolo'
  import Icone from '../componentes/Icone.svelte'
  import Anotacao from './Anotacao.svelte'
  import PrepararTeste from './jogo/PrepararTeste.svelte'
  import Pistas from './Pistas.svelte'
  import TopoCartao from './TopoCartao.svelte'
  import type { Sala, SalaJogador, SalaMestre } from '../lib/mesa/sala.svelte'

  let { sala, mestre, jogador, verPista, abrirQuadro, ajustarTeste, fechar }: { sala: Sala; mestre: SalaMestre | null; jogador: SalaJogador | null; verPista: (hash: string) => void; /** Sem ele, ainda não há quadro. */ abrirQuadro?: () => void; /** Leva o teste pronto ao painel Testes. */ ajustarTeste: (t: TestePreparado) => void; fechar: () => void } = $props()

  let onde = $state<'notas' | 'diario'>('notas')
  let editando = $state(false)
  let campo: HTMLTextAreaElement
  const aberto = $derived(mestre && onde === 'notas' ? mestre.notas : sala.diario)
  const sessoes = $derived(porSessao(aberto).reverse())

  // No celular, abrir o teclado sozinho esconderia o que a pessoa veio ler.
  onMount(() => {
    if (matchMedia('(pointer: fine)').matches) campo.focus()
  })

  function anotar() {
    const texto = trecho.trim()
    if (!texto) return
    if (jogador) jogador.escreverNoDiario(texto)
    else mestre!.anotar(onde, onde === 'notas' ? `${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ${texto}` : texto)
    trecho = ''
  }
</script>

<section class="painel cartao-mesa diario" aria-label="Diário">
  <TopoCartao titulo="Diário" {fechar} />
  {#if abrirQuadro}<button onclick={abrirQuadro}><Icone nome="dossie" tamanho={16} /> Quadro do caso</button>{/if}
  {#if mestre}
    <div class="onde" role="group" aria-label="Qual diário">
      <button aria-pressed={onde === 'notas'} onclick={() => (onde = 'notas')}>Só para você</button>
      <button aria-pressed={onde === 'diario'} onclick={() => (onde = 'diario')}>Do grupo</button>
    </div>
  {/if}
  <form
    onsubmit={(e) => {
      e.preventDefault()
      anotar()
    }}
  >
    <label>
      {mestre ? 'Nota rápida' : 'Acrescentar ao diário'}
      <textarea
        rows="2"
        maxlength={LETRAS_TRECHO}
        bind:value={trecho}
        bind:this={campo}
        title="Enter anota, Shift+Enter pula uma linha"
        onkeydown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
          e.preventDefault()
          anotar()
        }}
      ></textarea>
    </label>
    <button disabled={!trecho.trim()}>{mestre ? 'Anotar' : 'Acrescentar'}</button>
  </form>
  {#if mestre && onde === 'notas'}<PrepararTeste adicionar={(escrito) => mestre.anotar('notas', escrito)} />{/if}
  {#if mestre && editando}
    <label>
      {onde === 'notas' ? 'Só para você' : 'Diário do grupo'}
      <textarea
        rows="14"
        maxlength={LETRAS_DIARIO}
        value={aberto}
        oninput={(e) => (onde === 'notas' ? mestre.mudarNotas(e.currentTarget.value) : mestre.mudarDiario(e.currentTarget.value))}
      ></textarea>
    </label>
    <button onclick={() => (editando = false)}>Pronto</button>
  {:else}
    {#each sessoes as s, i (sessoes.length - i)}
      <details open={i === 0}>
        <summary>{s.titulo || 'Sem data'}</summary>
        {#if mestre && onde === 'notas'}<div class="notas"><Anotacao texto={s.texto} {mestre} ajustar={ajustarTeste} /></div>{:else}<p class="texto">{s.texto}</p>{/if}
      </details>
    {:else}
      <p class="fraco">Nada anotado ainda. Cada dia de jogo ganha o seu título com a data.</p>
    {/each}
    {#if mestre}<button onclick={() => (editando = true)}>Editar tudo</button>{/if}
  {/if}
  {#if mestre && onde === 'diario'}<p class="fraco">Os jogadores leem na mesa e podem acrescentar.</p>{/if}
  {#if !mestre || onde === 'diario'}<Pistas {sala} {mestre} {jogador} ver={verPista} />{/if}
</section>

<style>
  .diario {
    width: min(400px, calc(100vw - 2 * var(--space-3)));
  }
  label,
  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  section > button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .onde {
    display: flex;
    gap: var(--space-2);
  }
  .onde button {
    flex: 1;
  }
  .onde [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  label,
  .fraco {
    color: var(--texto-suave);
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  .notas {
    margin-top: var(--space-2);
  }
  .texto {
    margin: var(--space-2) 0 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
