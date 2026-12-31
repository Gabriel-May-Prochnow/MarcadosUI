<script lang="ts">
  // A janela do catálogo certa para uma vaga: só o que ela aceita, com o pré-requisito conferido na etiqueta.
  import { conheceRitual, nomeDaVaga, requisitoEnsinado, serve, temPoder, type VagaEnsinada } from '../lib/aprendizados'
  import { PODERES, RITUAIS } from '../lib/catalogo'
  import type { Agente } from '../lib/esquema'
  import CatalogoPoderes from './CatalogoPoderes.svelte'
  import CatalogoRituais from './CatalogoRituais.svelte'

  let { agente, vaga, onfechar, escolher }: { agente: Agente; /** null = fechada. */ vaga: VagaEnsinada | null; onfechar: () => void; escolher: (id: string) => void } = $props()

  const tem = $derived(new Set(!vaga ? [] : vaga.tipo === 'ritual' ? RITUAIS.filter((r) => conheceRitual(agente, r.id)).map((r) => r.id) : PODERES.filter((p) => temPoder(agente, p.id)).map((p) => p.id)))
</script>

{#if vaga?.tipo === 'ritual'}
  <CatalogoRituais aberto titulo={nomeDaVaga(vaga)} verbo="Escolher" so={(r) => serve(agente, vaga, r.id)} jaAdicionados={tem} {onfechar} onadicionar={(r) => !tem.has(r.id) && escolher(r.id)} />
{:else if vaga}
  <CatalogoPoderes aberto titulo={nomeDaVaga(vaga)} verbo="Escolher" so={(p) => serve(agente, vaga, p.id)} requisito={(p) => requisitoEnsinado(agente, p)} jaAdicionados={tem} {onfechar} onadicionar={(p) => !tem.has(p.id) && escolher(p.id)} />
{/if}
