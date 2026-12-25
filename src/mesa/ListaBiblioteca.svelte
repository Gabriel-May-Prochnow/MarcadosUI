<script lang="ts">
  // Mapas, tokens ou pistas guardados, dentro do painel: um clique usa. As pastas são as da janela Organizar.
  import { contemTexto } from '../lib/agentes'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ARRASTO } from '../lib/mesa/biblioteca'
  import type { Guardado, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Miniatura from './Miniatura.svelte'
  import TamanhoToken from './TamanhoToken.svelte'

  let {
    sala,
    tipo,
    ocupado,
    usar,
    tentar,
  }: { sala: SalaMestre; tipo: 'mapa' | 'token' | 'imagem'; ocupado: boolean; usar: (g: Guardado) => void; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void> } = $props()

  /** A partir daqui a lista ganha uma busca. */
  const MUITOS = 8
  let busca = $state('')

  const itens = $derived(sala.guardados(tipo))
  const achados = $derived(busca ? itens.filter((g) => contemTexto(g.nome, busca)) : [])
  const pastas = $derived(tipo === 'imagem' ? [] : sala.pastas[tipo].map((nome) => ({ nome, itens: itens.filter((g) => g.pasta === nome) })).filter((p) => p.itens.length))

  // As miniaturas só são lidas quando o painel abre.
  $effect(() => sala.pedirMiniaturasDe(itens))

  async function apagar(g: Guardado) {
    if (!(await confirmar(`Apagar "${g.nome || 'Sem nome'}" ${g.modelo ? 'dos modelos' : 'da biblioteca deste aparelho'}?`, { botao: 'Apagar', perigo: true }))) return
    tentar('Não foi possível apagar', () => (g.modelo ? sala.apagarModelo(g.id) : sala.apagarDaBiblioteca(g.id)))
  }
</script>

{#snippet linhas(lista: Guardado[])}
  <ul>
    {#each lista as g (g.id)}
      <li draggable={tipo === 'token'} ondragstart={(e) => e.dataTransfer?.setData(ARRASTO, g.id)}>
        <button class="miniatura" onclick={() => usar(g)} disabled={ocupado} title={g.nome} aria-label="Usar {g.nome || 'token sem nome'}"><Miniatura {sala} item={g} inteira={tipo === 'token'} /></button>
        <span class="nome" title={g.nome}>{g.nome || 'Sem nome'}{#if g.modelo}<small>{g.modelo.pv ? `${g.modelo.pv.max} PV` : 'Modelo'}</small>{/if}</span>
        {#if tipo === 'token'}
          <TamanhoToken valor={g.lado} rotulo="Tamanho de {g.nome || 'token sem nome'} ao entrar no mapa" desligado={ocupado} mudar={(n) => tentar('Não foi possível mudar o tamanho', () => sala.mudarLado([g.id], n))} />
        {/if}
        <button class="botao-icone" onclick={() => apagar(g)} disabled={ocupado} aria-label="Apagar {g.nome}" title="Apagar"><Icone nome="lixeira" tamanho={14} /></button>
      </li>
    {/each}
  </ul>
{/snippet}

{#if itens.length > MUITOS}<input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar na biblioteca" />{/if}
{#if busca}
  {@render linhas(achados)}
  {#if !achados.length}<p>Nada com esse nome.</p>{/if}
{:else}
  {#each pastas as p (p.nome)}
    <details>
      <summary>{p.nome} <small>{p.itens.length}</small></summary>
      {@render linhas(p.itens)}
    </details>
  {/each}
  {@render linhas(itens.filter((g) => tipo === 'imagem' || !g.pasta))}
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  ul:empty {
    display: none;
  }
  details ul {
    margin-top: var(--space-2);
    padding-left: var(--space-2);
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--texto-suave);
    font-weight: 400;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  li[draggable='true'] {
    cursor: grab;
  }
  .nome {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nome small {
    display: block;
  }
  .miniatura {
    flex: none;
    display: grid;
    grid-template: 100% / 100%;
    place-items: center;
    width: 56px;
    height: 42px;
    padding: 0;
    overflow: hidden;
  }
  li :global(select) {
    flex: none;
    width: 74px;
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
