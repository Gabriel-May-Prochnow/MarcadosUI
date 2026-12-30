<script lang="ts">
  // O que já aconteceu na perseguição ou na furtividade, do mais novo ao mais antigo.
  import { nomeDaCorrida, type AcaoCorrida } from '../../lib/mesa/perseguicao'

  type Feito = { id: string; rodada: number; nome: string; total: number | null; passou: boolean | null; texto?: string; acao?: AcaoCorrida; nota?: string }
  let { feitos }: { feitos: Feito[] } = $props()
</script>

{#each [...feitos].reverse() as f (f.id)}
  <p><small>R{f.rodada}</small> {f.nome}: {f.acao ? nomeDaCorrida(f.acao).toLowerCase() : f.texto}{#if f.total !== null}, <span class={f.passou ? 'passou' : 'falhou'}>{f.total}, {f.passou ? 'passou' : 'falhou'}</span>{/if}{#if f.nota}<small>{' '}({f.nota})</small>{/if}</p>
{/each}

<style>
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--texto-suave);
  }
  .passou {
    color: var(--sucesso);
  }
  .falhou {
    color: var(--perigo);
  }
</style>
