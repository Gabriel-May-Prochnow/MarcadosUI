<script lang="ts">
  // As cenas da campanha: miniatura, busca, pastas e ordem. Tocar abre só para o mestre.
  import { contemTexto } from '../lib/agentes'
  import { perguntar } from '../lib/dialogos.svelte'
  import type { CenaDaLista, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let {
    sala,
    ocupado,
    abrir,
    tentar,
  }: { sala: SalaMestre; ocupado: boolean; abrir: (id: string) => void; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void> } = $props()

  let busca = $state('')
  let levando = $state<string | null>(null)
  let sobre = $state<string | null>(null)
  const nova = '\u0000'

  const pastas = $derived([...new Set(sala.cenas.map((c) => c.pasta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })))
  const achadas = $derived(busca ? sala.cenas.filter((c) => contemTexto(c.nome, busca)) : [])
  const aberta = $derived(sala.cenas.find((c) => c.id === sala.cenaId))
  const daPasta = (pasta: string) => sala.cenas.filter((c) => c.pasta === pasta)
  const irmas = $derived(aberta ? daPasta(aberta.pasta) : [])
  const lugar = $derived(aberta ? irmas.indexOf(aberta) : -1)

  /** O mapa da cena aberta pode ter acabado de mudar. */
  const mapaDe = (c: CenaDaLista) => (c.id === sala.cenaId ? (sala.cena.mapa?.imagem ?? null) : c.mapa)

  const turma = (id: string) => sala.turmas.find((t) => t.cena === id)?.nomes.join(', ')

  $effect(() => sala.pedirMiniaturas(sala.cenas.flatMap((c) => mapaDe(c) ?? [])))

  async function mudarPasta(e: Event & { currentTarget: HTMLSelectElement }) {
    const campo = e.currentTarget
    const id = sala.cenaId
    let pasta = campo.value
    if (pasta === nova) {
      pasta = (await perguntar('Nome da pasta', '', { botao: 'Criar' }))?.trim() ?? ''
      if (!pasta) return void (campo.value = aberta?.pasta ?? '')
    }
    tentar('Não foi possível guardar na pasta', () => sala.mudarPasta(id, pasta))
  }
  const mover = (id: string, para?: string) => para && tentar('Não foi possível mudar a ordem', () => sala.moverCena(id, para))
</script>

{#snippet itens(lista: CenaDaLista[])}
  <ul>
    {#each lista as c (c.id)}
      <li
        class:sobre={sobre === c.id && levando !== c.id}
        ondragover={(e) => {
          if (!levando) return
          e.preventDefault()
          sobre = c.id
        }}
        ondrop={(e) => {
          if (!levando) return
          e.preventDefault()
          mover(levando, c.id)
          levando = sobre = null
        }}
      >
        <button
          class="cena"
          aria-current={c.id === sala.cenaId || undefined}
          disabled={ocupado}
          draggable="true"
          ondragstart={(e) => {
            levando = c.id
            e.dataTransfer?.setData('text/plain', c.nome)
          }}
          ondragend={() => (levando = sobre = null)}
          onclick={() => abrir(c.id)}
        >
          <span class="mini">
            {#if sala.miniaturas[mapaDe(c) ?? '']}<img src={sala.miniaturas[mapaDe(c)!]} alt="" draggable="false" />{:else}<Icone nome="mapa" />{/if}
          </span>
          <span class="nome">{c.nome}{#if sala.cenasNoAr.includes(c.id)}<small>{(sala.dividido && turma(c.id)) || 'Jogadores aqui'}</small>{/if}</span>
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

<div class="cenas" role="group" aria-label="Cenas">
  {#if sala.cenas.length > 6}<input type="search" bind:value={busca} placeholder="Buscar cena" aria-label="Buscar cena" />{/if}
  <div class="lista">
    {#if busca}
      {@render itens(achadas)}
      {#if !achadas.length}<p class="fraco">Nenhuma cena com esse nome.</p>{/if}
    {:else}
      {#each pastas as pasta (pasta)}
        <details open={pasta === aberta?.pasta}>
          <summary>{pasta} <small>{daPasta(pasta).length}</small></summary>
          {@render itens(daPasta(pasta))}
        </details>
      {/each}
      {@render itens(daPasta(''))}
    {/if}
  </div>
  {#if aberta && sala.cenas.length > 1}
    <div class="linha">
      <select value={aberta.pasta} onchange={mudarPasta} disabled={ocupado} aria-label="Pasta desta cena">
        <option value="">Sem pasta</option>
        {#each pastas as p (p)}<option value={p}>{p}</option>{/each}
        <option value={nova}>Nova pasta…</option>
      </select>
      <button class="botao-icone" onclick={() => mover(aberta.id, irmas[lugar - 1]?.id)} disabled={ocupado || lugar < 1} aria-label="Subir esta cena na lista" title="Subir na lista">↑</button>
      <button class="botao-icone" onclick={() => mover(aberta.id, irmas[lugar + 1]?.id)} disabled={ocupado || lugar >= irmas.length - 1} aria-label="Descer esta cena na lista" title="Descer na lista">↓</button>
    </div>
  {/if}
</div>

<style>
  .cenas {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-height: 290px;
    overflow-y: auto;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  details ul {
    margin-top: var(--space-1);
    padding-left: var(--space-3);
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  small {
    color: var(--texto-suave);
    font-weight: 400;
  }
  .cena {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding: var(--space-1);
    border-color: transparent;
    background: transparent;
    text-align: left;
  }
  .cena:hover:not(:disabled) {
    background: var(--bg-hover);
  }
  .cena[aria-current] {
    border-color: var(--destaque);
    background: var(--bg-campo);
  }
  .sobre {
    box-shadow: 0 -2px 0 var(--destaque);
  }
  .mini {
    display: grid;
    place-items: center;
    flex: none;
    width: 60px;
    height: 42px;
    border-radius: var(--raio-p);
    background: var(--bg-campo);
    color: var(--texto-fraco);
    overflow: hidden;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .nome {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .nome small {
    color: var(--destaque-forte);
  }
  .linha {
    display: flex;
    gap: var(--space-1);
  }
  select {
    flex: 1;
    min-width: 0;
  }
  .linha button {
    min-width: 34px;
  }
  .fraco {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
