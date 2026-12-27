<script lang="ts">
  // Névoa automática: lê o mapa, mostra as paredes que achou e só as põe na cena quando o mestre confere.
  import { onDestroy, onMount, untrack } from 'svelte'
  import type { Leitura, Passagens } from '../lib/mesa/acharParedes'
  import type { Retangulo } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { apagar, type Borracha } from '../lib/mesa/tracar'
  import TopoCartao from './TopoCartao.svelte'

  interface Props {
    sala: SalaMestre
    fechar: () => void
    /** Abre o painel que continua o trabalho: conferir as paredes ou revelar as salas. */
    seguir: (painel: 'parede' | 'nevoa') => void
  }
  let { sala, fechar, seguir }: Props = $props()

  let andamento = $state(0)
  let erro = $state('')
  let leitura = $state.raw<Leitura | null>(null)
  let quanto = $state(50)
  let passagens = $state<Passagens>('fechada')
  let jeito = $state<'olhos' | 'salas'>('olhos')
  let trocar = $state(true)

  const JEITOS = { olhos: 'Sozinha: cada jogador vê o que o token dele enxerga', salas: 'Por mim: toco em cada sala para revelar' } as const
  const PASSAGENS: Record<Passagens, string> = { fechada: 'Portas fechadas', aberta: 'Portas abertas', vao: 'Vãos livres' }

  /** O que o mestre tirou da proposta; vale também depois de mudar a quantidade. */
  let borrachas = $state.raw<Borracha[]>([])
  const achados = $derived(leitura?.riscos(quanto / 100) ?? [])
  const riscos = $derived(apagar(achados, borrachas))
  const mostrados = $derived(passagens === 'vao' ? riscos.filter((r) => !r.passagem) : riscos)
  const nPassagens = $derived(riscos.filter((r) => r.passagem).length)
  const nParedes = $derived(riscos.length - nPassagens)
  const jaHavia = $derived(leitura ? sala.paredesNosMapas(leitura).length : 0)

  $effect(() => {
    const lista = mostrados
    untrack(() => (sala.proposta = lista))
  })
  let saiu = false
  onDestroy(() => {
    saiu = true
    sala.proposta = null
  })

  /** Toque (retângulo sem tamanho) ou área marcada no mapa. */
  export function tirar(r: Retangulo, folga: number) {
    if (!leitura) return
    borrachas = [...borrachas, Math.max(r.l, r.a) < folga ? { x: r.x + r.l / 2, y: r.y + r.a / 2, folga: folga * 1.5 } : r]
  }

  async function ler() {
    erro = ''
    andamento = 0
    try {
      const l = await sala.lerParedesDosMapas((n) => (andamento = n))
      if (!saiu) leitura = l
    } catch (e) {
      if (!saiu) erro = e instanceof Error ? e.message : 'Não foi possível ler o mapa.'
    }
  }
  onMount(ler)

  function usar() {
    if (!leitura) return
    const fim = sala.usarParedes(leitura, riscos, { passagens, trocar, jeito })
    if (fim === 'mudou') {
      avisar({ tipo: 'info', titulo: 'Os mapas mudaram', texto: 'Lendo de novo, com os mapas como estão agora.' })
      leitura = null
      borrachas = []
      return ler()
    }
    if (fim === 'demais') return avisar({ tipo: 'erro', titulo: 'Não coube', texto: 'São paredes demais para uma cena. Diminua a quantidade ou troque as que já estão nela.' })
    avisar({ tipo: 'info', titulo: 'Névoa pronta', texto: jeito === 'olhos' ? 'O que faltar, desenhe ou apague aqui. Desfazer volta tudo.' : 'Toque numa sala para mostrar aos jogadores. Desfazer volta tudo.' })
    seguir(jeito === 'olhos' ? 'parede' : 'nevoa')
  }
</script>

<section class="painel cartao-mesa automatica" aria-label="Névoa automática">
  <TopoCartao titulo="Névoa automática" {fechar} />
  {#if erro}
    <p class="aviso-visao" role="alert">{erro}</p>
    <button onclick={ler}>Tentar de novo</button>
  {:else if !leitura}
    <p role="status">Lendo o mapa…</p>
    <progress value={andamento} max="1" aria-label="Leitura do mapa"></progress>
    <p class="fraco">A conta é feita neste aparelho; o mapa não sai dele.</p>
  {:else}
    <p role="status">
      {#if !achados.length}Não achei paredes neste mapa.{:else}Achei <b>{nParedes}</b> {nParedes === 1 ? 'parede' : 'paredes'} e <b>{nPassagens}</b> {nPassagens === 1 ? 'passagem' : 'passagens'}. Confira no mapa.{/if}
    </p>
    <label>
      Quantidade de paredes
      <!-- Só ao soltar: refazer os riscos a cada passo travaria o arrasto no celular. -->
      <input type="range" min="0" max="100" step="5" value={quanto} onchange={(e) => (quanto = e.currentTarget.valueAsNumber)} aria-valuetext="{nParedes} paredes" />
      <span class="pontas"><span>Só as certas</span><span>Também as duvidosas</span></span>
    </label>
    {#if achados.length}
      <p class="fraco">Algo não é parede? Toque no risco para tirar, ou arraste em volta de vários.</p>
      {#if borrachas.length}<button onclick={() => (borrachas = borrachas.slice(0, -1))}>Voltar o último que tirei</button>{/if}
      <fieldset>
        <legend>Nas passagens</legend>
        <div class="tres">
          {#each Object.entries(PASSAGENS) as [id, nome] (id)}
            <button aria-pressed={passagens === id} onclick={() => (passagens = id as Passagens)}>{nome}</button>
          {/each}
        </div>
      </fieldset>
      <fieldset>
        <legend>Como a névoa abre</legend>
        {#each Object.entries(JEITOS) as [id, nome] (id)}
          <label class="opcao"><input type="radio" name="jeito-da-nevoa" value={id} bind:group={jeito} /> {nome}</label>
        {/each}
      </fieldset>
      {#if jaHavia}
        <label class="opcao"><input type="checkbox" bind:checked={trocar} /> Trocar as {jaHavia} paredes e portas que já estão {sala.cena.mapas.length ? 'nestes mapas' : 'na cena'}</label>
      {/if}
      <button class="botao-primario" onclick={usar} disabled={!riscos.length}>Usar estas paredes</button>
    {:else}
      <button onclick={() => seguir('parede')}>Desenhar à mão</button>
    {/if}
  {/if}
</section>

<style>
  .automatica {
    width: 290px;
  }
  progress {
    width: 100%;
    accent-color: var(--destaque);
  }
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .pontas {
    display: flex;
    justify-content: space-between;
    color: var(--texto-suave);
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding: var(--space-3) 0 0;
    border: 0;
    border-top: 1px solid var(--borda);
  }
  legend {
    float: left;
    padding: 0;
    font-weight: 600;
  }
  .tres {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: var(--space-2);
  }
  .tres button {
    padding-inline: var(--space-1);
  }
  button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
  .fraco {
    color: var(--texto-suave);
  }
  .aviso-visao {
    color: var(--aviso);
  }
</style>
