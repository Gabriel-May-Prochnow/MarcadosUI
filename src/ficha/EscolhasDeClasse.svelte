<script lang="ts">
  // As perícias de Perito e os atributos do Estudo Individual. Fora da edição, só aparece se falta escolher.
  import { ficha } from '../lib/estado.svelte'
  import { LIMITE_PERITO, limiteDoEstudo, periciasDoPerito, podeSerDoPerito, temEstudo, temPerito } from '../lib/habilidadesClasse'
  import { ATRIBUTOS, PERICIAS } from '../lib/regras'

  let { editando, aoEditar }: { editando: boolean; aoEditar: () => void } = $props()

  const agente = $derived(ficha.agente!)
  const doPerito = $derived(periciasDoPerito(agente))
  const treinadas = $derived(PERICIAS.filter((p) => podeSerDoPerito(agente, p.chave) || doPerito.includes(p.chave)))
  const limite = $derived(limiteDoEstudo(agente))
  const listas = $derived([
    ...(temPerito(agente)
      ? [{ nome: 'Perito', limite: LIMITE_PERITO, oque: ['perícia', 'perícias'], marcadas: doPerito, opcoes: treinadas, mudar: (l: string[]) => (agente.classChoices.expertSkills = l), vazio: 'Treine uma perícia primeiro (Luta e Pontaria não valem).' }]
      : []),
    ...(temEstudo(agente)
      ? [{ nome: 'Estudo Individual', limite, oque: ['atributo', 'atributos'], marcadas: agente.classChoices.studyAttributes as string[], opcoes: ATRIBUTOS.map((a) => ({ chave: a as string, nome: a as string })), mudar: (l: string[]) => (agente.classChoices.studyAttributes = ATRIBUTOS.filter((a) => l.includes(a))), vazio: '' }]
      : []),
  ])
  const falta = (l: (typeof listas)[number]) => l.limite - l.marcadas.length

  function alternar(l: (typeof listas)[number], chave: string) {
    l.mudar(l.marcadas.includes(chave) ? l.marcadas.filter((c) => c !== chave) : [...l.marcadas, chave])
  }
</script>

{#each listas as l (l.nome)}
  {#if editando}
    <div class="escolha" role="group" aria-label={l.nome}>
      <span><strong>{l.nome}</strong> <small class:alerta={falta(l) < 0}>{falta(l) > 0 ? `falta escolher ${falta(l)}` : falta(l) < 0 ? `${-falta(l)} a mais` : 'tudo escolhido'}</small></span>
      <div class="opcoes">
        {#each l.opcoes as o (o.chave)}
          <button aria-pressed={l.marcadas.includes(o.chave)} onclick={() => alternar(l, o.chave)}>{o.nome}</button>
        {:else}
          <small>{l.vazio}</small>
        {/each}
      </div>
    </div>
  {:else if falta(l) > 0 && !ficha.somenteLeitura}
    <div class="aviso">
      <span><strong>{l.nome}:</strong> escolha {falta(l)} {l.oque[+(falta(l) > 1)]}.</span>
      <button onclick={aoEditar} aria-label="Escolher para {l.nome}">Escolher</button>
    </div>
  {/if}
{/each}

<style>
  .escolha {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
  }
  small {
    color: var(--texto-suave);
  }
  .alerta {
    color: var(--aviso);
  }
  .opcoes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .opcoes button {
    min-height: 40px;
  }
  .opcoes [aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .aviso {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  .aviso button {
    min-height: 44px;
  }
</style>
