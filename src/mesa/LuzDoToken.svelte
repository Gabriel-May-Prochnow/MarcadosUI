<script lang="ts">
  // No cartão do token: se ele ilumina, com o quê e, se for preciso, um ajuste só dele.
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import type { Token } from '../lib/mesa/cena'
  import { acender, acesa, ajustarLuz, fonteDe, temLado, usarTipo } from '../lib/mesa/luzes'
  import CamposLuz from './CamposLuz.svelte'
  import TiposDeLuz from './TiposDeLuz.svelte'

  let { sala, token }: { sala: SalaMestre; token: Token } = $props()

  const fonte = $derived(fonteDe(token))
  const ligada = $derived(acesa(token))
  const doTipo = $derived(sala.tiposDeLuz.find((t) => t.id === fonte?.tipo))
  let editando = $state(false)

  function ligar(sim: boolean) {
    const primeiro = sala.tiposDeLuz.find((t) => t.id === 'lanterna') ?? sala.tiposDeLuz[0]
    sala.alterar(() => {
      if (fonte) acender(token, sim)
      else if (sim) usarTipo(token, primeiro ?? { id: 'luz', nome: 'Luz', metros: 6, abertura: 360, cor: '#ffd08a' })
    })
  }
  const noEscuro = $derived(sala.cena.visaoLigada && sala.cena.escuro)
</script>

<fieldset>
  <label class="opcao"><input type="checkbox" checked={ligada} onchange={(e) => ligar(e.currentTarget.checked)} /> Emite luz</label>
  {#if fonte}
    <label>
      Tipo de luz
      <select
        value={doTipo?.id ?? ''}
        onchange={(e) => {
          const tipo = sala.tiposDeLuz.find((t) => t.id === e.currentTarget.value)
          if (tipo) sala.alterar(() => usarTipo(token, tipo))
        }}
      >
        {#if !doTipo}<option value="">{fonte.nome || 'Luz'} (só deste token)</option>{/if}
        {#each sala.tiposDeLuz as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
      </select>
    </label>
  {/if}
  {#if ligada && fonte}
    {#if temLado(fonte)}<p class="fraco">Aponta para onde o token anda. Para virar parado, puxe a bolinha amarela no mapa.</p>{/if}
    <details>
      <summary>Ajustar só neste token</summary>
      <div class="ajustes"><CamposLuz luz={fonte} mudar={(novo, campo) => sala.alterar(() => ajustarLuz(token, novo), `luz-${campo}`)} /></div>
    </details>
    {#if !noEscuro}
      <p class="aviso-luz">O mapa está claro: a luz só aparece no escuro.</p>
      <button onclick={() => sala.alterar((c) => Object.assign(c, { visaoLigada: true, escuro: true }))}>Deixar o mapa escuro</button>
    {/if}
  {/if}
  <button onclick={() => (editando = true)}>Editar os tipos de luz</button>
</fieldset>
<TiposDeLuz {sala} aberto={editando} fechar={() => (editando = false)} />

<style>
  fieldset,
  .ajustes {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
  }
  fieldset {
    padding: var(--space-3) 0;
    border-width: 1px 0;
    border-style: solid;
    border-color: var(--borda);
  }
  .ajustes {
    padding-top: var(--space-2);
  }
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
  summary {
    cursor: pointer;
  }
  .fraco {
    color: var(--texto-suave);
  }
  .aviso-luz {
    color: var(--aviso);
  }
</style>
