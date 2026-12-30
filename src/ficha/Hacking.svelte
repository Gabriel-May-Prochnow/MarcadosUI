<script lang="ts">
  // Janela da cena de hacking: o sistema, os dados virtuais e as duas ações de cada rodada.
  import { ficha } from '../lib/estado.svelte'
  import { ACOES_DE_HACKING, SISTEMAS, dtDaAcao, impedimento, invadido, novoHacking, type AcaoDeHacking } from '../lib/hacking'
  import { guardarHacking, hacking, lerHacking } from '../lib/hacking.svelte'
  import { hackear, passarRodadaDoHacking } from '../lib/rolagens'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'

  let { aberto, onfechar }: { aberto: boolean; onfechar: () => void } = $props()

  const agente = $derived(ficha.agente!)
  const treino = $derived(agente.skills.tecnologia.training)
  const h = $derived(hacking.atual)
  let nome = $state('')
  let ps = $state(15)
  let gastar = $state(1)
  const quantos = $derived(Math.max(1, Math.min(gastar, h?.dados ?? 1)))

  $effect(() => lerHacking(agente.id))

  function comecar() {
    hacking.atual = novoHacking(nome, ps, ficha.calc!.atributos.INT)
    guardarHacking()
    nome = ''
  }
  function acabar() {
    hacking.atual = null
    guardarHacking()
  }
  function rotulo(a: AcaoDeHacking) {
    if (a === 'codigos') return `Rolar ${quantos}d6`
    if (a === 'backdoor') return `Gastar ${quantos}`
    if (a === 'virus') return 'Gastar 1'
    return `DT ${dtDaAcao(h!, a)}`
  }
</script>

<Modal {aberto} {onfechar} titulo="Hacking" largura="560px">
  {#if !h}
    <p class="fraco">Regra opcional. Você começa com {Math.max(0, ficha.calc!.atributos.INT)} dados virtuais, o seu Intelecto, e tem duas ações por rodada para zerar a segurança do sistema.</p>
    <label>Sistema <input type="text" bind:value={nome} maxlength="60" placeholder="Celular da vítima" /></label>
    <div class="prontos" role="group" aria-label="Segurança pronta">
      {#each SISTEMAS as x (x.nome)}<button aria-pressed={ps === x.ps} onclick={() => (ps = x.ps)}>{x.nome} <small>{x.ps}</small></button>{/each}
    </div>
    <label class="linha">Segurança <CampoNumero bind:valor={ps} min={1} max={200} aria-label="Pontos de segurança" /></label>
    <button class="botao-primario cheio" onclick={comecar}>Começar a invasão</button>
  {:else}
    <div class="topo">
      <strong>{h.nome}</strong>
      <span>Rodada {h.rodada}</span>
    </div>
    <div class="barra" role="meter" aria-label="Segurança do sistema" aria-valuenow={h.ps} aria-valuemin={0} aria-valuemax={h.max}>
      <span style:width="{(h.ps / h.max) * 100}%"></span>
      <b>{invadido(h) ? 'Sistema invadido: acesso livre nesta cena' : `Segurança ${h.ps}/${h.max}`}</b>
    </div>
    <p class="conta"><b>{h.dados}</b> {h.dados === 1 ? 'dado virtual' : 'dados virtuais'} · <b>{h.acoes}</b> {h.acoes === 1 ? 'ação' : 'ações'}{h.rastros ? ' · rastros cobertos' : ''}{h.dor ? ' · −2 em Tecnologia' : ''}{h.backdoor ? ` · backdoor: ${h.backdoor}` : ''}{h.virus ? ' · vírus plantado' : ''}</p>
    {#if h.dados > 1}<label class="linha">Dados a gastar <CampoNumero bind:valor={gastar} min={1} max={h.dados} aria-label="Dados a gastar" /></label>{/if}
    <ul>
      {#each ACOES_DE_HACKING as a (a.chave)}
        {@const nao = impedimento(h, a.chave, treino)}
        <li>
          <div><strong>{a.nome}</strong> <small>{nao || a.explica}</small></div>
          <button disabled={!!nao} aria-label="{a.nome}: {rotulo(a.chave)}" onclick={() => hackear(a.chave, quantos)}>{rotulo(a.chave)}</button>
        </li>
      {/each}
    </ul>
    <div class="fim">
      <button class="botao-primario" onclick={passarRodadaDoHacking}>Fim da rodada</button>
      <button onclick={acabar}>Encerrar</button>
    </div>
    {#if h.feitos.length}
      <ol class="feitos" aria-label="O que aconteceu">
        {#each h.feitos.slice(0, 6) as f, i (h.feitos.length - i)}<li>{f}</li>{/each}
      </ol>
    {/if}
  {/if}
</Modal>

<style>
  label {
    display: flex;
    flex-direction: column;
    margin-bottom: var(--space-3);
  }
  input[type='text'] {
    min-height: 44px;
  }
  .linha {
    flex-direction: row;
    align-items: center;
    gap: var(--space-2);
  }
  .linha :global(input) {
    width: 5em;
    min-height: 40px;
  }
  .prontos {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: var(--space-3);
  }
  .prontos button {
    min-height: 40px;
  }
  .prontos [aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .cheio {
    width: 100%;
    min-height: 44px;
  }
  .topo,
  .fim {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .barra {
    position: relative;
    height: 34px;
    margin-block: var(--space-2);
    overflow: hidden;
    border: 1px solid var(--borda);
    border-radius: var(--raio-p);
    background: var(--bg-campo);
  }
  .barra span {
    position: absolute;
    inset: 0 auto 0 0;
    background: color-mix(in srgb, var(--destaque) 45%, var(--bg-campo));
    transition: width 0.3s;
  }
  .barra b {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: var(--texto-p);
  }
  .conta,
  .fraco {
    margin: 0 0 var(--space-3);
    color: var(--texto-suave);
  }
  ul,
  ol {
    margin: 0 0 var(--space-3);
    padding: 0;
    list-style: none;
  }
  ul li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding-block: 6px;
    border-bottom: 1px solid var(--borda);
  }
  ul button {
    flex: none;
    min-width: 96px;
    min-height: 44px;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  .fim button {
    flex: 1;
    min-height: 44px;
  }
  .feitos {
    margin-top: var(--space-3);
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
</style>
