<script lang="ts">
  // Listas de músicas do mestre: cada uma com as músicas dele ou com um link do YouTube. Dizem o que toca em
  // cada cena e no combate.
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import { contemTexto } from '../lib/agentes'
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import type { ListaMusica } from '../lib/mesa/musica'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { lerYouTube, linkDoYouTube } from '../lib/youtube'
  import Icone from '../componentes/Icone.svelte'

  let { mestre, ocupado, tentar }: { mestre: SalaMestre; ocupado: boolean; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void> } = $props()

  const musicas = $derived(mestre.musicas)
  const listas = $derived([...musicas.listas].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
  const agora = $derived(musicas.daqui)
  const listaDeAgora = $derived(agora && musicas.listas.find((l) => l.id === agora.lista))
  const tema = $derived(musicas.tema && mestre.fichas.find((f) => f.id === musicas.tema!.ficha))
  const sons = $derived(mestre.biblioteca.filter((b) => b.tipo === 'som'))
  const nomeDe = (hash: string) => sons.find((s) => s.hash === hash)?.nome
  /** Lista aberta para arrumar. */
  let aberta = $state('')
  let busca = $state('')

  async function nova() {
    const nome = await perguntar('Nome da lista', '', { titulo: 'Nova lista', botao: 'Criar' })
    if (!nome?.trim()) return
    const id = gerarCodigo(12)
    await tentar('Não foi possível criar a lista', async () => musicas.criar(id, nome))
    aberta = id
  }

  async function doYouTube() {
    const link = await perguntar('Cole o link de um vídeo ou de uma lista do YouTube', '', { titulo: 'Música do YouTube', botao: 'Continuar' })
    if (!link?.trim()) return
    const qual = lerYouTube(link)
    if (!qual) return tentar('Este link não serve', async () => Promise.reject(new Error('Use o link de um vídeo ou de uma lista pública do YouTube.')))
    const nome = await perguntar('Nome para achar depois', '', { titulo: 'Música do YouTube', botao: 'Adicionar' })
    if (nome === null) return
    await tentar('Não foi possível adicionar', async () => musicas.criar(gerarCodigo(12), nome || 'YouTube', linkDoYouTube(qual)))
  }

  async function renomear(l: ListaMusica) {
    const nome = await perguntar('Novo nome', l.nome, { titulo: 'Mudar o nome da lista' })
    if (nome?.trim()) musicas.mudar(l.id, { nome: nome.trim().slice(0, 60) })
  }

  async function apagar(l: ListaMusica) {
    if (await confirmar(`Apagar a lista "${l.nome}"? As músicas continuam em Sons soltos.`, { botao: 'Apagar' })) musicas.apagar(l.id)
  }

  function marcar(l: ListaMusica, hash: string, sim: boolean) {
    musicas.mudar(l.id, { faixas: sim ? [...l.faixas, hash] : l.faixas.filter((h) => h !== hash) })
  }

  function novas(e: Event, id: string) {
    const campo = e.currentTarget as HTMLInputElement
    const arquivos = [...(campo.files ?? [])]
    campo.value = ''
    tentar('Não foi possível abrir a música', async () => {
      for (const f of arquivos) {
        const { hash } = await mestre.guardarNaBiblioteca(f, f.name.replace(/\.[^.]+$/, ''), 'som')
        const l = musicas.listas.find((x) => x.id === id)
        if (l && !l.faixas.includes(hash)) marcar(l, hash, true)
      }
    })
  }

  const resumo = (l: ListaMusica) => {
    if (l.youtube) return 'YouTube'
    const n = musicas.faixasDe(l).length
    return n === 1 ? '1 música' : `${n} músicas`
  }
</script>

{#if listaDeAgora}
  <div class="agora" role="status">
    <strong>{listaDeAgora.nome}</strong>
    {#if !listaDeAgora.youtube}<span>{nomeDe(agora!.ordem[agora!.posicao]) ?? ''}</span>{/if}
    <div class="linha">
      <button onclick={() => musicas.parar()}><Icone nome="parar" tamanho={16} /> Parar</button>
      {#if agora!.ordem.length > 1}<button onclick={() => musicas.avancar()}><Icone nome="chevron" tamanho={16} /> Próxima</button>{/if}
    </div>
  </div>
{/if}
{#if tema}
  <div class="agora" role="status">
    <span>Tema de {tema.nome}</span>
    <button onclick={() => musicas.pararTema()}><Icone nome="parar" tamanho={16} /> Parar o tema</button>
  </div>
{/if}

{#if listas.length}
  <ul>
    {#each listas as l (l.id)}
      {@const ligada = agora?.lista === l.id}
      <li>
        <div class="linha">
          <button class="nome" aria-expanded={aberta === l.id} onclick={() => ((aberta = aberta === l.id ? '' : l.id), (busca = ''))}>
            <span>{l.nome}</span>
            <small>{resumo(l)}</small>
          </button>
          <button class="botao-icone" class:ligada onclick={() => (ligada ? musicas.parar() : musicas.tocar(l.id))} disabled={ocupado || !musicas.serve(l.id)} aria-label="{ligada ? 'Parar' : 'Tocar'} a lista {l.nome}" title={ligada ? 'Parar' : 'Tocar'}>
            <Icone nome={ligada ? 'parar' : 'tocar'} tamanho={16} />
          </button>
        </div>
        {#if aberta === l.id}
          <div class="dentro">
            {#if l.youtube}
              <a href={l.youtube} target="_blank" rel="noopener noreferrer">Ver no YouTube</a>
              <p>Um vídeo pequeno aparece na tela de cada pessoa, e o seu manda em todos: pausar ou pular vale para o grupo.</p>
            {:else}
              <label class="opcao"><input type="checkbox" checked={l.misturar} onchange={(e) => musicas.mudar(l.id, { misturar: e.currentTarget.checked })} /> Tocar misturado</label>
              <label class="arquivo">
                <Icone nome="subir" tamanho={16} /> Adicionar músicas
                <input class="sr-only" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" multiple onchange={(e) => novas(e, l.id)} disabled={ocupado} aria-label="Escolher músicas para {l.nome}" />
              </label>
              {#if sons.length > 8}<input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar nas músicas" />{/if}
              <!-- As da lista primeiro, na ordem em que tocam. -->
              {#each [...l.faixas.flatMap((h) => sons.find((s) => s.hash === h) ?? []), ...sons.filter((s) => !l.faixas.includes(s.hash))].filter((s) => !busca || contemTexto(s.nome, busca)) as s (s.hash)}
                <label class="opcao"><input type="checkbox" checked={l.faixas.includes(s.hash)} onchange={(e) => marcar(l, s.hash, e.currentTarget.checked)} /> <span>{s.nome}</span></label>
              {/each}
            {/if}
            <div class="linha">
              <button onclick={() => renomear(l)}><Icone nome="lapis" tamanho={14} /> Renomear</button>
              <button onclick={() => apagar(l)}><Icone nome="lixeira" tamanho={14} /> Apagar</button>
            </div>
          </div>
        {/if}
      </li>
    {/each}
  </ul>
{:else}
  <p>Junte músicas por clima, como "Investigação" e "Combate". Todos na mesa ouvem.</p>
{/if}
<div class="linha">
  <button class="botao-primario" onclick={nova} disabled={ocupado}><Icone nome="mais" tamanho={16} /> Nova lista</button>
  <button onclick={doYouTube} disabled={ocupado}><Icone nome="link" tamanho={16} /> Do YouTube</button>
</div>

{#if listas.length}
  {#snippet opcoes(nenhuma: string)}
    <option value="">{nenhuma}</option>
    {#each listas as l (l.id)}<option value={l.id}>{l.nome}</option>{/each}
  {/snippet}
  <label>
    Nesta cena toca
    <select value={mestre.musicaDaCena} onchange={(e) => tentar('Não foi possível salvar a cena', () => mestre.escolherMusicaDaCena(e.currentTarget.value))}>{@render opcoes('Nada sozinho')}</select>
  </label>
  <label>
    No combate, em qualquer cena
    <select value={musicas.doCombate} onchange={(e) => musicas.escolherDoCombate(e.currentTarget.value)}>{@render opcoes('A mesma da cena')}</select>
  </label>
  <label>
    Volume da música para todos
    <input type="range" min="0" max="1" step="0.05" value={musicas.volume} oninput={(e) => musicas.mudarVolume(e.currentTarget.valueAsNumber)} />
  </label>
{/if}
{#if mestre.fichas.some((f) => f.tema)}
  <label class="opcao"><input type="checkbox" checked={musicas.temaNoCritico} onchange={(e) => musicas.mudarTemaNoCritico(e.currentTarget.checked)} /> Tocar o tema do personagem no acerto crítico</label>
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
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .linha > button:not(.botao-icone) {
    display: inline-flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .linha > .nome {
    justify-content: space-between !important;
    min-width: 0;
    text-align: left;
  }
  .nome span {
    overflow-wrap: anywhere;
  }
  small {
    flex: none;
    color: var(--texto-suave);
  }
  .ligada {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .agora {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
  }
  .agora > span {
    color: var(--texto-suave);
    overflow-wrap: anywhere;
  }
  .dentro {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) 0 var(--space-2) var(--space-2);
  }
  .opcao {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: var(--space-2);
    min-height: 32px;
    overflow-wrap: anywhere;
  }
  .arquivo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
    border: 1px solid var(--borda-forte, var(--borda));
    border-radius: var(--raio);
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--destaque);
  }
  input[type='range'],
  select {
    width: 100%;
    accent-color: var(--destaque);
  }
</style>
