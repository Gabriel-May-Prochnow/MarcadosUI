<script lang="ts">
  // Músicas, ambientes e efeitos. O mestre escolhe e todos ouvem; cada um tem o próprio volume.
  import type { ItemBiblioteca } from '../lib/mesa/armazenamentoMesa'
  import { confirmar } from '../lib/dialogos.svelte'
  import { contemTexto } from '../lib/agentes'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import ListasMusica from './ListasMusica.svelte'
  import TopoCartao from './TopoCartao.svelte'

  let {
    mestre,
    ocupado,
    tentar,
    fechar,
    volume = $bindable(),
  }: { mestre: SalaMestre | null; ocupado: boolean; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>; fechar: () => void; volume: number } = $props()

  /** Daqui para cima é música ou ambiente, que recomeça sozinho; menos é efeito, que toca uma vez. */
  const SEGUNDOS_EFEITO = 30
  let busca = $state('')
  // svelte-ignore state_referenced_locally
  let parte = $state<'sons' | 'listas'>(mestre?.musicas.listas.length ? 'listas' : 'sons')
  const soltos = $derived(mestre?.sons.filter((s) => !s.papel) ?? [])
  const sons = $derived(mestre?.biblioteca.filter((b) => b.tipo === 'som') ?? [])
  const naTela = $derived(sons.length > 8 && busca ? sons.filter((s) => contemTexto(s.nome, busca)) : sons)
  const noAr = (hash: string) => mestre?.sons.find((s) => s.hash === hash && !s.papel)

  const tempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  function novos(e: Event) {
    const campo = e.currentTarget as HTMLInputElement
    const lista = [...(campo.files ?? [])]
    campo.value = ''
    tentar('Não foi possível abrir o som', async () => {
      for (const f of lista) await mestre!.guardarNaBiblioteca(f, f.name.replace(/\.[^.]+$/, ''), 'som')
    })
  }

  function tocar(s: ItemBiblioteca) {
    if (noAr(s.hash)) mestre!.pararSom(s.hash)
    else tentar('Não foi possível tocar', () => mestre!.tocar(s.hash, (s.duracao ?? Infinity) >= SEGUNDOS_EFEITO))
  }

  async function apagar(s: ItemBiblioteca) {
    if (await confirmar(`Apagar "${s.nome}" da biblioteca?`, { botao: 'Apagar' })) await tentar('Não foi possível apagar', () => mestre!.apagarDaBiblioteca(s.hash))
  }
</script>

<section class="painel cartao-mesa som" class:a-direita={!mestre} aria-label="Som">
  <TopoCartao titulo="Som" {fechar} />
  {#if mestre}
    <div class="partes" role="group" aria-label="Partes do som">
      <button aria-pressed={parte === 'listas'} onclick={() => (parte = 'listas')}>Listas de músicas</button>
      <button aria-pressed={parte === 'sons'} onclick={() => (parte = 'sons')}>Sons soltos</button>
    </div>
  {/if}
  {#if mestre && parte === 'listas'}
    <ListasMusica {mestre} {ocupado} {tentar} />
  {:else if mestre}
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> Abrir músicas e sons
      <input class="sr-only" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" multiple onchange={novos} disabled={ocupado} aria-label="Escolher os sons" />
    </label>
    {#if !sons.length}<p>Todos na mesa ouvem o que você tocar. Os sons ficam guardados neste aparelho.</p>{/if}
    {#if sons.length > 8}<input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar nos sons" />{/if}
    <ul>
      {#each naTela as s (s.hash)}
        {@const ligado = noAr(s.hash)}
        <li>
          <div class="linha">
            <button class="tocar" class:ligado aria-pressed={!!ligado} onclick={() => tocar(s)} disabled={ocupado} aria-label="{ligado ? 'Parar' : 'Tocar'} {s.nome}">
              <Icone nome={ligado ? 'parar' : 'tocar'} tamanho={16} />
              <span>{s.nome}</span>
              {#if s.duracao}<small>{tempo(s.duracao)}</small>{/if}
            </button>
            {#if !ligado}
              <button class="botao-icone" onclick={() => apagar(s)} disabled={ocupado} aria-label="Apagar {s.nome}" title="Apagar da biblioteca"><Icone nome="lixeira" tamanho={14} /></button>
            {/if}
          </div>
          {#if ligado}
            <div class="linha">
              <input type="range" min="0" max="1" step="0.05" value={ligado.volume} oninput={(e) => mestre.mudarSom(s.hash, { volume: e.currentTarget.valueAsNumber })} aria-label="Volume de {s.nome} para todos" title="Volume para todos" />
              <label class="opcao"><input type="checkbox" checked={ligado.repetir} onchange={(e) => mestre.mudarSom(s.hash, { repetir: e.currentTarget.checked })} /> Repetir</label>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if soltos.length > 1}<button onclick={() => soltos.forEach((s) => mestre.pararSom(s.hash))}>Parar tudo</button>{/if}
  {/if}
  <label class="meu">
    Volume só para você
    <input type="range" min="0" max="1" step="0.05" bind:value={volume} />
  </label>
</section>

<style>
  .som {
    width: 300px;
  }
  .partes {
    display: flex;
    gap: var(--space-1);
  }
  .partes button {
    flex: 1;
    min-height: 40px;
    padding: 0 var(--space-2);
  }
  .partes button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .a-direita {
    left: auto;
    right: var(--space-3);
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .arquivo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
    border-radius: var(--raio);
    background: var(--destaque);
    color: var(--sobre-destaque);
    font-weight: 600;
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--texto);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .tocar {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    text-align: left;
  }
  .tocar span {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tocar.ligado {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  small,
  .meu {
    color: var(--texto-suave);
  }
  input[type='range'] {
    flex: 1;
    width: 100%;
    min-width: 0;
    accent-color: var(--destaque);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
</style>
