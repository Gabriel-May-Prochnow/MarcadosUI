<script lang="ts">
  // A música tema junto do nome do agente: tocar, trocar e abrir no Spotify.
  import { avisar, ficha } from '../lib/estado.svelte'
  import { temTema } from '../lib/musicaDaFicha'
  import { temaMusical } from '../lib/temaMusical.svelte'
  import Icone from '../componentes/Icone.svelte'
  import JanelaMusica from '../componentes/JanelaMusica.svelte'

  const agente = $derived(ficha.agente!)
  const musica = $derived(agente.music)
  const tocando = $derived(temaMusical.ficha === agente.id)
  const nome = $derived(musica.name || 'Música tema')
  let aberta = $state(false)

  async function tocar() {
    if (tocando) return temaMusical.parar()
    try {
      await temaMusical.tocar($state.snapshot(agente))
    } catch (e) {
      avisar({ tipo: 'erro', titulo: 'A música não tocou', texto: e instanceof Error ? e.message : undefined })
    }
  }
</script>

{#if temTema(musica)}
  <div class="musica">
    {#if musica.clip || musica.youtube}
      <button class="tocar" class:tocando onclick={tocar} aria-pressed={tocando} aria-label="{tocando ? 'Parar' : 'Tocar'} {nome}">
        <Icone nome={tocando ? 'parar' : 'tocar'} tamanho={16} /> <span>{nome}</span>
      </button>
    {/if}
    {#if tocando}
      <input type="range" min="0" max="1" step="0.05" value={temaMusical.volume} oninput={(e) => temaMusical.mudarVolume(e.currentTarget.valueAsNumber)} aria-label="Volume da música" />
    {/if}
    {#if musica.spotify}<a class="spotify" href={musica.spotify} target="_blank" rel="noopener noreferrer">Abrir no Spotify</a>{/if}
    {#if !ficha.somenteLeitura}
      <button class="botao-icone" onclick={() => (aberta = true)} aria-label="Editar a música tema" title="Editar a música tema"><Icone nome="lapis" tamanho={14} /></button>
    {/if}
  </div>
{:else if !ficha.somenteLeitura}
  <button class="nova" onclick={() => (aberta = true)}><Icone nome="som" tamanho={18} /> Adicionar música tema</button>
{/if}
{#if aberta}<JanelaMusica {agente} onfechar={() => (aberta = false)} />{/if}

<style>
  .musica {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    grid-column: 1 / -1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .tocar,
  .nova,
  .spotify {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    max-width: 100%;
  }
  .spotify {
    padding: 0 var(--space-3);
    border: 1px solid var(--borda-forte, var(--borda));
    border-radius: var(--raio);
    color: var(--texto);
    text-decoration: none;
  }
  .tocar span {
    overflow-wrap: anywhere;
    text-align: left;
  }
  .tocando {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  input {
    width: 110px;
    accent-color: var(--destaque);
  }
  .nova {
    position: relative;
    justify-self: start;
    grid-column: 1 / -1;
  }
  @media (max-width: 760px) {
    .nova {
      justify-content: center;
      justify-self: stretch;
      margin-top: var(--space-2);
    }
    :global(.campos:not(.abertos)) .nova {
      display: none;
    }
  }
</style>
