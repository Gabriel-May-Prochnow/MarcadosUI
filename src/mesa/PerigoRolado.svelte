<script lang="ts">
  // Veneno, doença, lugar perigoso ou ritual que voltou a agir, já rolado para cada um.
  import { perigoDe } from '../lib/perigos'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import LinhasDoPerigo from './LinhasDoPerigo.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  /** Um por vez: o seguinte aparece quando este sai. */
  const atual = $derived(mestre.perigosRolados.find((x) => x.cena === mestre.cenaId))
</script>

{#if atual}
  {#key atual.id}
    <LinhasDoPerigo {mestre} chave={atual.chave} linhas={atual.linhas} titulo="{perigoDe(atual.chave)!.nome}{atual.saida ? ': tentou sair' : ''}" fechar={(_, falharam) => mestre.fecharPerigo(atual, falharam)}>
      {#if atual.saida}<span>{perigoDe(atual.chave)!.lembrete}</span>{/if}
    </LinhasDoPerigo>
  {/key}
{/if}

<style>
  span {
    color: var(--texto-suave);
  }
</style>
