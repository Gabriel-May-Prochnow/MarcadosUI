<script lang="ts">
  // Um teste deixado pronto pelo mestre: um toque pede a quem está na cena; o lápis abre o formulário antes.
  import { nomePericia } from '../../lib/regras'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import type { TestePreparado } from '../../lib/mesa/testesPreparados'
  import Icone from '../../componentes/Icone.svelte'

  let { mestre, teste, onde = '', ajustar, tirar }: { mestre: SalaMestre; teste: TestePreparado; /** De que anotação ele veio. */ onde?: string; ajustar?: (t: TestePreparado) => void; tirar?: () => void } = $props()

  const pericia = $derived(teste.pericia ? nomePericia(teste.pericia) : 'Cada um escolhe a perícia')
  const nome = $derived(teste.motivo || pericia)
  const resumo = $derived(
    [
      teste.motivo && pericia,
      teste.dt !== null && `DT ${teste.dt}${teste.verDt ? ' à mostra' : ''}`,
      teste.ajuste && `${teste.ajuste > 0 ? '+' : '−'}${Math.abs(teste.ajuste)}d20`,
      teste.sucessos && `em grupo, ${teste.sucessos} sucessos`,
      teste.segredo && 'em segredo',
      onde,
    ]
      .filter(Boolean)
      .join(', '),
  )
  const correndo = $derived(mestre.jogo.correndo(teste))
</script>

<span class="teste" role="group" aria-label="Teste pronto: {nome}">
  <span class="oque"><strong>{nome}</strong>{#if resumo}<small>{resumo}</small>{/if}</span>
  <button class="pedir" disabled={correndo || !mestre.fichas.length} onclick={() => mestre.jogo.pedirPreparado(teste)} title={mestre.fichas.length ? 'A quem está nesta cena, ou a todos' : 'Nenhuma ficha nesta campanha ainda'}>{correndo ? 'Pedido' : teste.segredo ? 'Rolar' : 'Pedir'}</button>
  {#if ajustar}<button class="botao-icone" onclick={() => ajustar(teste)} aria-label="Mudar antes de pedir" title="Mudar antes de pedir"><Icone nome="lapis" tamanho={15} /></button>{/if}
  {#if tirar}<button class="botao-icone" onclick={tirar} aria-label="Tirar das notas" title="Tirar das notas"><Icone nome="fechar" tamanho={14} /></button>{/if}
</span>

<style>
  .teste {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin: var(--space-1) 0;
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-left: 3px solid var(--destaque);
    border-radius: var(--raio);
    white-space: normal;
  }
  .oque {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--texto-suave);
  }
  button {
    flex: none;
    min-height: 40px;
  }
  .pedir {
    padding-inline: var(--space-3);
  }
</style>
