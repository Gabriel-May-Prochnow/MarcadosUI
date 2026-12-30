<script lang="ts">
  // Habilidades que podem somar sozinhas e que a pessoa ainda não ligou: nas fichas de antes desta função,
  // o bônus pode já estar somado à mão, então nada muda sem ela conferir.
  import { ficha } from '../lib/estado.svelte'
  import type { Habilidade } from '../lib/esquema'
  import { automaticasPorDecidir, jaTreinada, ligarAutomatica, nomeBonito, periciaTreinada } from '../lib/habilidadesAutomaticas'
  import { nomePericia } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'

  /** No computador as perícias ficam ao lado das abas, que já mostram o aviso. */
  let { soNoCelular = false }: { soNoCelular?: boolean } = $props()

  const agente = $derived(ficha.agente!)
  const porDecidir = $derived(automaticasPorDecidir(agente))
  /** Congelada ao abrir: a lista não encolhe enquanto a pessoa escolhe. */
  let lista = $state<{ h: Habilidade; resumo: string; ligar: boolean; treinada: string }[]>([])
  let aberta = $state(false)

  function abrir() {
    lista = porDecidir.map((x) => ({ ...x, ligar: !jaTreinada(agente, x.h), treinada: jaTreinada(agente, x.h) ? nomePericia(periciaTreinada(x.h)) : '' }))
    aberta = true
  }
  function guardar() {
    for (const x of lista) ligarAutomatica(agente, x.h, x.ligar)
    aberta = false
  }
</script>

{#if porDecidir.length && !ficha.somenteLeitura}
  <div class="aviso" class:soNoCelular>
    <span>
      <Icone nome="raio" tamanho={16} />
      {porDecidir.length === 1 ? `${nomeBonito(porDecidir[0].h)} pode somar sozinha.` : `${porDecidir.length} habilidades podem somar sozinhas.`}
    </span>
    <button onclick={abrir}>Conferir</button>
  </div>
{/if}

<Modal aberto={aberta} titulo="Somar sozinhas" onfechar={() => (aberta = false)}>
  <p class="dica">A ficha pode fazer estas contas por você. Se já somou alguma à mão, desmarque, para não contar duas vezes.</p>
  <ul>
    {#each lista as x (x.h.id)}
      <li>
        <label>
          <input type="checkbox" bind:checked={x.ligar} />
          <span><strong>{nomeBonito(x.h)}</strong> <small>{x.resumo}</small>{#if x.treinada}<small class="conferir">{x.treinada} já está com treino na ficha. Marque só se já era treinado antes deste poder.</small>{/if}</span>
        </label>
      </li>
    {/each}
  </ul>
  {#snippet rodape()}
    <button onclick={() => (aberta = false)}>Decidir depois</button>
    <button class="botao-primario" onclick={guardar}>Guardar escolhas</button>
  {/snippet}
</Modal>

<style>
  .aviso {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  .aviso > span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .aviso button {
    min-height: 44px;
  }
  .dica {
    margin: 0 0 var(--space-3);
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 48px;
  }
  label span {
    display: flex;
    flex-direction: column;
  }
  small {
    color: var(--texto-suave);
  }
  label input {
    flex: none;
  }
  .conferir {
    color: var(--aviso);
  }
  @media (min-width: 761px) {
    .aviso.soNoCelular {
      display: none;
    }
  }
</style>
