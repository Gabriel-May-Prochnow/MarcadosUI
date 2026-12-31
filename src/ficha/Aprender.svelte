<script lang="ts">
  // No cartão da habilidade: o que ela ensina e ainda não está na ficha.
  import { fixosQueFaltam, nomeDaVaga, nomeDoFixo, vagasQueFaltam, type VagaEnsinada } from '../lib/aprendizados'
  import type { Habilidade } from '../lib/esquema'
  import { ficha } from '../lib/estado.svelte'
  import { nomeBonito } from '../lib/habilidadesAutomaticas'
  import { aprender, jaAprendido } from '../lib/rolagens'
  import EscolherAprendizado from '../componentes/EscolherAprendizado.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { h }: { h: Habilidade } = $props()
  const agente = $derived(ficha.agente!)
  const fixos = $derived(fixosQueFaltam(agente, h))
  const vagas = $derived(vagasQueFaltam(agente, h))
  let aberta = $state.raw<VagaEnsinada | null>(null)
  const nome = $derived(nomeBonito(h))
</script>

<div class="aprender" role="group" aria-label="O que {nome} ensina">
  {#if fixos.length}
    <button class="botao-primario" onclick={() => aprender(h)}><Icone nome="mais" tamanho={14} /> Adicionar {fixos.map(nomeDoFixo).join(' e ')}</button>
  {/if}
  {#each vagas as v, i (i)}
    <button class="botao-primario" onclick={() => (aberta = v)}><Icone nome="mais" tamanho={14} /> {nomeDaVaga(v)}</button>
  {/each}
  <button onclick={() => jaAprendido(h)}>Já está na ficha</button>
</div>

<EscolherAprendizado {agente} vaga={aberta} onfechar={() => (aberta = null)} escolher={(id) => ((aberta = null), aprender(h, id))} />

<style>
  .aprender {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  button {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
  }
</style>
