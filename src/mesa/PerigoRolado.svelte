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
    <LinhasDoPerigo {mestre} chave={atual.chave} linhas={atual.linhas} titulo={perigoDe(atual.chave)!.nome} fechar={() => (mestre.perigosRolados = mestre.perigosRolados.filter((x) => x !== atual))} />
  {/key}
{/if}
