<script lang="ts">
  // Condições ligadas que mudam os testes: já descontadas; tocar deixa de contar (ou volta).
  import { condicoesDaFicha, nomeCondicao } from '../lib/condicoes'
  import { resumoDaCondicao } from '../lib/condicoesNoTeste'
  import { perigoDe } from '../lib/perigos'
  import { ficha } from '../lib/estado.svelte'

  /** No computador, as perícias ficam ao lado da aba e já mostram as condições. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()

  const ligadas = $derived([
    ...condicoesDaFicha(ficha.agente!.conditions).filter(resumoDaCondicao).map((chave) => ({ chave, nome: nomeCondicao(chave), resumo: resumoDaCondicao(chave) })),
    // Espirais da Perdição e outros rituais que pesam nos ataques.
    ...ficha.agente!.hazards.flatMap((h) => (perigoDe(h.key)?.ataque ? [{ chave: h.key, nome: perigoDe(h.key)!.nome, resumo: `−${-perigoDe(h.key)!.ataque!} ${perigoDe(h.key)!.ataque === -1 ? 'dado' : 'dados'} nos ataques` }] : [])),
  ])
  // Condição que acabou e volta depois é outra: conta de novo.
  $effect(() => {
    const ainda = ficha.semCondicoes.filter((c) => ligadas.some((x) => x.chave === c))
    if (ainda.length !== ficha.semCondicoes.length) ficha.semCondicoes = ainda
  })
  const trocar = (c: string) => (ficha.semCondicoes = ficha.semCondicoes.includes(c) ? ficha.semCondicoes.filter((x) => x !== c) : [...ficha.semCondicoes, c])
</script>

{#if ligadas.length}
  <div class="condicoes" class:soNoCelular role="group" aria-label="Condições que mudam os testes">
    {#each ligadas as { chave: c, nome, resumo } (c)}
      {@const vale = !ficha.semCondicoes.includes(c)}
      <button aria-pressed={vale} onclick={() => trocar(c)} title={vale ? 'Já descontado. Tocar para não contar' : 'Tocar para contar'}><b>{nome}</b> {resumo}</button>
    {/each}
  </div>
{/if}

<style>
  .condicoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
  }
  button {
    min-height: 40px;
    padding: 2px var(--space-2);
    font-size: var(--texto-p);
    text-align: left;
    border-color: var(--aviso);
  }
  [aria-pressed='false'] {
    border-color: var(--borda);
    color: var(--texto-suave);
    text-decoration: line-through;
  }
  @media (min-width: 761px) {
    .soNoCelular {
      display: none;
    }
  }
</style>
