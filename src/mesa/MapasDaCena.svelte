<script lang="ts">
  // Mapas da cena aberta, no painel Mapa: escolher um, mudar o tamanho, girar, trazer para cima, mandar para baixo e tirar.
  import { avisar } from '../lib/estado.svelte'
  import { mapasDa, redimensionarMapa, type Cena, type MapaNaCena } from '../lib/mesa/cena'
  import { empilharMapa, girarMapa, mudarMapa, tirarMapa, type LugarDoMapa } from '../lib/mesa/mapas'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Miniatura from './Miniatura.svelte'

  let { sala, escolhido = $bindable() }: { sala: SalaMestre; /** null = nenhum, entre vários. */ escolhido: string | null } = $props()

  /** De cima para baixo, como aparecem empilhados. */
  const mapas = $derived(mapasDa(sala.cena).reverse())
  const mapa = $derived(mapas.length === 1 ? mapas[0] : mapas.find((m) => m.id === escolhido))
  const lado = $derived(sala.cena.grade.tamanho)
  let proporcao = $state(true)
  let levar = $state(true)

  const itemDe = (m: MapaNaCena) => sala.biblioteca.find((b) => b.hash === m.imagem)
  const guardado = (m: MapaNaCena) => ({ id: m.id, nome: itemDe(m)?.nome ?? 'Mapa', pasta: '', imagem: m.imagem, video: m.video, lado: 1 })

  $effect(() => {
    if (mapas.length > 1) sala.pedirMiniaturas(mapas.filter((m) => !m.video).map((m) => m.imagem))
  })

  function alterar(fazer: (c: Cena) => boolean) {
    let coube = true
    sala.alterar((c) => (coube = fazer(c)))
    if (!coube) avisar({ tipo: 'erro', titulo: 'Não cabe', texto: 'Os mapas juntos ficariam grandes demais.' })
  }

  /** Mapa puxado ou arrastado na mesa, ou com o tamanho digitado. */
  export function mudar(id: string, lugar: Partial<LugarDoMapa>) {
    if (mapas.length === 1) return sala.alterar((c) => redimensionarMapa(c, lugar.largura ?? mapas[0].largura, lugar.altura ?? mapas[0].altura))
    alterar((c) => mudarMapa(c, id, lugar, levar))
  }

  /** Lado digitado em quadrados; com a proporção mantida, o outro acompanha. */
  function digitar(e: Event, qual: 'largura' | 'altura') {
    const campo = e.currentTarget as HTMLInputElement
    const n = campo.valueAsNumber
    if (!mapa) return
    if (n >= 0.5 && n <= 2000) {
      const f = (n * lado) / mapa[qual]
      if (proporcao) mudar(mapa.id, { largura: mapa.largura * f, altura: mapa.altura * f })
      else mudar(mapa.id, { [qual]: n * lado })
    }
    // Vazio, fora do limite ou recusado: volta o que vale.
    campo.value = String(quadrados(mapa[qual]))
  }

  function tirar(m: MapaNaCena) {
    sala.alterar((c) => tirarMapa(c, m.id))
    escolhido = null
    avisar({ tipo: 'info', titulo: 'Mapa tirado da cena', texto: 'Ele continua guardado. Use Desfazer para voltar.' })
  }

  const quadrados = (n: number) => Number((n / lado).toFixed(2))
</script>

{#snippet ajustes(m: MapaNaCena)}
  <div class="linha">
    <label>Largura <input type="number" min="0.5" step="any" value={quadrados(m.largura)} onchange={(e) => digitar(e, 'largura')} /></label>
    <label>Altura <input type="number" min="0.5" step="any" value={quadrados(m.altura)} onchange={(e) => digitar(e, 'altura')} /></label>
  </div>
  <p class="fraco">Em quadrados. Também dá para puxar o canto do mapa.</p>
  <label class="opcao"><input type="checkbox" bind:checked={proporcao} /> Manter a proporção</label>
{/snippet}

{#if mapas.length > 1}
  <h3>Mapas desta cena</h3>
  <ul>
    {#each mapas as m (m.id)}
      <li>
        <button class="um" aria-pressed={m.id === mapa?.id} onclick={() => (escolhido = m.id === escolhido ? null : m.id)}>
          <span class="figura"><Miniatura {sala} item={guardado(m)} /></span>
          <span>{guardado(m).nome}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#if mapa}
    <div class="ajustes">
      <p class="fraco">Arraste o mapa na mesa para mudar de lugar.{#if sala.cena.grade.encaixar}<span class="so-mouse">{' '}Com Shift, ele não encaixa na grade.</span>{/if}</p>
      <label class="opcao"><input type="checkbox" bind:checked={levar} /> Levar junto o que está em cima dele</label>
      <div class="linha quebra">
        <button onclick={() => alterar((c) => girarMapa(c, mapa.id, levar))}>Girar</button>
        <button onclick={() => sala.alterar((c) => empilharMapa(c, mapa.id, true))} disabled={mapa === mapas[0]}>Trazer para cima</button>
        <button onclick={() => sala.alterar((c) => empilharMapa(c, mapa.id, false))} disabled={mapa === mapas.at(-1)}>Mandar para baixo</button>
        <button class="botao-perigo" onclick={() => tirar(mapa)}>Tirar da cena</button>
      </div>
      <details>
        <summary>Tamanho do mapa</summary>
        <div class="mais">{@render ajustes(mapa)}</div>
      </details>
    </div>
  {:else}
    <p class="fraco">Toque num mapa, aqui ou na mesa, para mudar o lugar, girar ou tirar.</p>
  {/if}
{:else if mapa}
  <details>
    <summary>Tamanho do mapa</summary>
    <div class="mais">{@render ajustes(mapa)}</div>
  </details>
{/if}

<style>
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .um {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .um[aria-pressed='true'] {
    border-color: var(--destaque);
  }
  .figura {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 32px;
    overflow: hidden;
    border-radius: var(--raio-p);
  }
  .ajustes,
  .mais {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  h3 {
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .fraco,
  summary,
  .linha label {
    color: var(--texto-suave);
  }
  summary {
    cursor: pointer;
  }
  details[open] summary {
    margin-bottom: var(--space-2);
  }
  .linha {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .linha label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }
  .linha input {
    width: 100%;
  }
  .linha > button {
    padding-inline: var(--space-1);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
  @media (hover: none) {
    .so-mouse {
      display: none;
    }
  }
</style>
