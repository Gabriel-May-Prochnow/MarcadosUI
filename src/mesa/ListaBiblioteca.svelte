<script lang="ts">
  // Mapas, tokens ou pistas guardados, dentro do painel: um clique usa. As pastas são as da janela Organizar;
  // os tokens vêm primeiro pelo tipo (NPCs, Players, Inimigos).
  import { contemTexto } from '../lib/agentes'
  import { confirmar } from '../lib/dialogos.svelte'
  import { ARRASTO, lerPasta, pastaPorExtenso, TIPOS_TOKEN, type TipoToken } from '../lib/mesa/biblioteca'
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
  const grupo = (qual: TipoToken) => {
    const dele = itens.filter((g) => lerPasta(g.pasta).tipo === qual)
    const pastas = sala.pastas[tipo].filter((p) => lerPasta(p).tipo === qual).map((p) => ({ nome: lerPasta(p).nome, itens: dele.filter((g) => g.pasta === p) }))
    return { total: dele.length, pastas: pastas.filter((p) => p.itens.length), soltos: dele.filter((g) => !lerPasta(g.pasta).nome) }
  }
  const tipos = $derived(tipo === 'token' ? TIPOS_TOKEN.map((t) => ({ ...t, ...grupo(t.id) })).filter((t) => t.total) : [])
  const outros = $derived(grupo(''))

  // As miniaturas só são lidas quando o painel abre.
  $effect(() => sala.pedirMiniaturasDe(itens))

  async function apagar(g: Guardado) {
    if (!(await confirmar(`Apagar "${g.nome || 'Sem nome'}" ${g.modelo?.criatura ? 'das suas criaturas' : g.modelo ? 'dos modelos' : 'da biblioteca deste aparelho'}?`, { botao: 'Apagar', perigo: true }))) return
    tentar('Não foi possível apagar', () => (g.modelo ? sala.apagarModelo(g.id) : sala.apagarDaBiblioteca(g.id)))
  }
</script>

{#snippet linhas(lista: Guardado[])}
  <ul>
    {#each lista as g (g.id)}
      {@const onde = busca && pastaPorExtenso(g.pasta)}
      <li draggable={tipo === 'token'} ondragstart={(e) => e.dataTransfer?.setData(ARRASTO, g.id)}>
        <button class="miniatura" onclick={() => usar(g)} disabled={ocupado} title={g.nome} aria-label="Usar {g.nome || 'token sem nome'}"><Miniatura {sala} item={g} inteira={tipo === 'token'} /></button>
        <span class="nome" title={g.nome}>{g.nome || 'Sem nome'}{#if g.modelo}<small>{g.modelo.pv ? `${g.modelo.pv.max} PV` : 'Modelo'}</small>{/if}{#if onde}<small>{onde}</small>{/if}</span>
        {#if tipo === 'token'}
          <TamanhoToken valor={g.lado} rotulo="Tamanho de {g.nome || 'token sem nome'} ao entrar no mapa" desligado={ocupado} mudar={(n) => tentar('Não foi possível mudar o tamanho', () => sala.mudarLado([g.id], n))} />
        {/if}
        <button class="botao-icone" onclick={() => apagar(g)} disabled={ocupado} aria-label="Apagar {g.nome}" title="Apagar"><Icone nome="lixeira" tamanho={14} /></button>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet conteudo({ pastas, soltos }: { pastas: { nome: string; itens: Guardado[] }[]; soltos: Guardado[] })}
  {#each pastas as p (p.nome)}
    <details>
      <summary>{p.nome} <small>{p.itens.length}</small></summary>
      {@render linhas(p.itens)}
    </details>
  {/each}
  {@render linhas(soltos)}
{/snippet}

{#if itens.length > MUITOS}<input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar na biblioteca" />{/if}
{#if busca}
  {@render linhas(achados)}
  {#if !achados.length}<p>Nada com esse nome.</p>{/if}
{:else}
  {#each tipos as t (t.id)}
    <details class="tipo">
      <summary>{t.nome} <small>{t.total}</small></summary>
      <div>{@render conteudo(t)}</div>
    </details>
  {/each}
  {@render conteudo(outros)}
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
  .tipo > div {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-2);
    padding-left: var(--space-2);
    border-left: 2px solid var(--borda);
  }
  /* Os soltos do tipo ficam fora do recuo das pastas. */
  .tipo > div > ul {
    margin-top: 0;
    padding-left: 0;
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
