<script lang="ts">
  // As ações de uma criatura para ler, separadas pelo tipo.
  import type { Acao } from '../lib/mesa/cena'
  import { escreverTeste } from '../lib/mesa/ameacas'
  import { porTipo } from '../lib/mesa/criatura'

  let { acoes }: { acoes: Acao[] } = $props()
</script>

{#each porTipo(acoes) as g (g.chave)}
  <div>
    <h4>{g.nome}</h4>
    {#each g.acoes as a (a.id)}
      {@const numeros = [a.teste && escreverTeste(a.teste), a.dano && `dano ${a.dano}`].filter(Boolean).join(', ')}
      <p><strong>{a.nome || 'Ação'}</strong>{#if numeros}{' '}({numeros}){/if}{#if a.texto}. {a.texto}{/if}</p>
    {/each}
  </div>
{/each}

<style>
  h4,
  p {
    margin: 0;
  }
  h4 {
    color: var(--texto-suave);
    font-size: 14px;
  }
  p {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
</style>
