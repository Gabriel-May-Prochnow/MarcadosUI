<script module lang="ts">
  /** O dano dos botões é físico? Só importa com vida temporária que segura apenas esse. */
  const dano = $state({ fisico: true })
</script>

<script lang="ts">
  import { vidaTiradaPelosPerigos } from '../lib/perigos'
  import { ficha } from '../lib/estado.svelte'
  import type { ChaveRecurso } from '../lib/esquema'
  import { confirmar } from '../lib/dialogos.svelte'
  import { gastarPontos, totalDePontos } from '../lib/pontosTemporarios'
  import { adicionarPontosTemporarios, adicionarVidaTemporaria } from '../lib/rolagens'
  import { gastarVida, totalTemporaria } from '../lib/vidaTemporaria'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { chave, rotulo, cor, icone }: { chave: ChaveRecurso; rotulo: string; cor: string; icone: 'vida' | 'sanidade' | 'esforco' | 'determinacao' } = $props()

  const PASSO_GRANDE = 5

  const recurso = $derived(ficha.agente!.resources[chave])
  const maximo = $derived(ficha.calc![chave])
  const proporcao = $derived(maximo.max > 0 ? Math.min(1, Math.max(0, recurso.current / maximo.max)) : 0)

  // Temporários, gastos antes: na Vida e no PE (ou PD, com Determinação).
  const pontos = $derived(chave === 'pe' || chave === 'pd')
  const lista = $derived(chave === 'pv' ? ficha.agente!.scene.tempPv : [])
  const temporaria = $derived(pontos ? totalDePontos(ficha.agente!.scene) : totalTemporaria(lista))
  const nomeTemporario = $derived(pontos ? `${rotulo}: pontos temporários` : 'Vida temporária')
  const temSoFisica = $derived(lista.some((v) => v.physical))
  let adicionando = $state(false)
  let quanto = $state<number | null>(null)
  let soFisica = $state(false)
  let ficam = $state(false)
  function adicionar(e: SubmitEvent) {
    e.preventDefault()
    if (!quanto) return
    if (pontos) adicionarPontosTemporarios(quanto, ficam)
    else adicionarVidaTemporaria(quanto, soFisica)
    quanto = null
    adicionando = false
  }

  function mudar(delta: number) {
    if (delta < 0 && temporaria && pontos) {
      const { scene } = ficha.agente!
      const g = gastarPontos(scene, recurso.current, -delta)
      scene.tempPe -= g.daCena
      scene.lastingPe -= g.dosQueFicam
      recurso.current = g.resta
      return
    }
    if (delta < 0 && temporaria) {
      const gasto = gastarVida(lista, recurso.current, -delta, dano.fisico ? -delta : 0)
      ficha.agente!.scene.tempPv = gasto.lista
      recurso.current = gasto.atual
      return
    }
    const novo = recurso.current + delta
    recurso.current = Math.max(0, Math.min(maximo.max, novo))
  }

  function definirAtual(valor: number) {
    if (Number.isFinite(valor)) recurso.current = Math.trunc(valor)
  }

  function definirMaximo(valor: number) {
    if (!Number.isFinite(valor)) return
    const v = Math.max(0, Math.trunc(valor))
    // O campo mostra o máximo já sem o que uma doença tirou.
    const inteiro = v + (chave === 'pv' ? vidaTiradaPelosPerigos(ficha.agente!) : 0)
    recurso.maxOverride = inteiro === maximo.calculado ? null : inteiro
  }

  /** Sanidade perdida para sempre: só volta se o mestre deixar. */
  async function devolver() {
    const perdida = ficha.agente!.sanityLost
    if (!(await confirmar(`Devolver ${perdida} ao máximo de Sanidade?`, { botao: 'Devolver' })) || !ficha.agente) return
    if (recurso.maxOverride !== null) recurso.maxOverride += perdida
    ficha.agente.sanityLost = 0
  }
</script>

<div class="recurso" style:--cor={cor}>
  <div class="cabecalho">
    <span class="nome"><Icone nome={icone} tamanho={18} /> {rotulo}</span>
    {#if chave === 'san' && ficha.agente!.sanityLost}
      <button class="botao-icone restaurar" onclick={devolver} title="Sanidade perdida para sempre. Clique para devolver.">−{ficha.agente!.sanityLost} para sempre</button>
    {/if}
    {#if chave !== 'san' && !ficha.somenteLeitura}
      <button class="botao-icone temporaria" aria-expanded={adicionando} onclick={() => (adicionando = !adicionando)}><Icone nome="mais" tamanho={12} /> {pontos ? 'Temporário' : 'Temporária'}</button>
    {/if}
    {#if maximo.manual}
      <button
        class="botao-icone restaurar"
        onclick={() => (recurso.maxOverride = null)}
        title="Máximo editado à mão. Clique para voltar ao calculado ({maximo.calculado})."
      >
        <Icone nome="reset" tamanho={14} /> manual
      </button>
    {/if}
  </div>
  <div class="linha">
    <button class="passo" onclick={() => mudar(-PASSO_GRANDE)} aria-label="{rotulo}: tirar {PASSO_GRANDE}">−{PASSO_GRANDE}</button>
    <button class="passo" onclick={() => mudar(-1)} aria-label="{rotulo}: tirar 1">−1</button>
    <div class="barra" role="meter" aria-valuenow={recurso.current} aria-valuemin={0} aria-valuemax={maximo.max} aria-label={rotulo}>
      <div class="preenchido" style:width="{proporcao * 100}%"></div>
      <div class="valores">
        <input
          type="number"
          value={recurso.current}
          onchange={(e) => definirAtual(e.currentTarget.valueAsNumber)}
          aria-label="{rotulo} atual"
        />
        {#if temporaria}<span class="extra" title={pontos ? "Temporários: são gastos primeiro" : "Vida temporária: o dano gasta esta primeiro"}>+{temporaria}</span>{/if}
        <span>/</span>
        <input
          type="number"
          value={maximo.max}
          onchange={(e) => definirMaximo(e.currentTarget.valueAsNumber)}
          aria-label="{rotulo} máximo"
          title="Máximo calculado: {maximo.calculado}"
        />
      </div>
    </div>
    <button class="passo" onclick={() => mudar(1)} aria-label="{rotulo}: somar 1">+1</button>
    <button class="passo" onclick={() => mudar(PASSO_GRANDE)} aria-label="{rotulo}: somar {PASSO_GRANDE}">+{PASSO_GRANDE}</button>
  </div>
  {#if adicionando}
    <form class="nova" onsubmit={adicionar}>
      <CampoNumero bind:valor={quanto} nulo min={1} max={999} placeholder="Quanto" aria-label={nomeTemporario} />
      {#if pontos}
        <label title="Sem marcar, acabam no fim da cena"><input type="checkbox" bind:checked={ficam} /> Além da cena</label>
      {:else}
        <label><input type="checkbox" bind:checked={soFisica} /> Só dano físico</label>
      {/if}
      <button disabled={!quanto}>Adicionar</button>
    </form>
  {/if}
  {#if temSoFisica && !ficha.somenteLeitura}
    <label class="fisico"><input type="checkbox" bind:checked={dano.fisico} /> O dano que vou tirar é físico</label>
  {/if}
</div>

<style>
  .cabecalho {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 22px;
  }
  .nome {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 650;
  }
  .nome :global(svg) {
    color: color-mix(in srgb, var(--cor) 70%, var(--texto));
  }
  .restaurar {
    gap: 2px;
    display: inline-flex;
    font-size: var(--texto-p);
    color: var(--aviso);
    min-height: 0;
    padding: 0 var(--space-1);
  }
  .temporaria {
    display: inline-flex;
    gap: 4px;
    margin-left: auto;
    min-height: 0;
    padding: var(--space-1);
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .extra {
    color: #bfe6ff;
    font-size: 16px;
  }
  .nova,
  .fisico {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-top: var(--space-1);
    font-size: var(--texto-p);
  }
  .nova :global(input[type='number']) {
    flex: 1;
    min-width: 0;
  }
  .nova label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .nova label,
  .fisico {
    min-height: 40px;
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .passo {
    flex: none;
    width: 34px;
    height: 38px;
    padding: 0;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    color: var(--texto-suave);
  }
  .barra {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 38px;
    border-radius: var(--raio-p);
    /* Fundo sempre escuro: o número é branco em todos os temas. */
    background: color-mix(in srgb, var(--cor) 30%, #0c0c10);
    border: 1px solid var(--cor);
    color: #fff;
    overflow: hidden;
  }
  .preenchido {
    position: absolute;
    inset: 0 auto 0 0;
    background: var(--cor);
    background-image: linear-gradient(rgb(255 255 255 / 14%), transparent 45%);
    transition: width 0.25s ease-out;
  }
  .valores {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;
    gap: 2px;
    font-size: 19px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 1px 2px rgb(0 0 0 / 70%);
  }
  .valores input {
    width: 2.9em;
    background: transparent;
    border: none;
    text-align: center;
    font-weight: 700;
    padding: 0;
    text-shadow: inherit;
  }
  .valores input:first-child {
    text-align: right;
  }
  .valores input:last-child {
    text-align: left;
  }
  .valores input:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
  }
</style>
