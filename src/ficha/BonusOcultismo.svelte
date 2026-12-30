<script lang="ts">
  // O que entra no teste de Ocultismo ao conjurar: habilidades que se escolhem na hora e um ajuste à mão.
  import { ficha } from '../lib/estado.svelte'
  import { recursoDoGasto } from '../lib/gasto'
  import { contaDoUso } from '../lib/habilidadesClasse'
  import { dadosComCondicoes, type AjusteDoTeste } from '../lib/rolagens'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import BonusGuardados from './BonusGuardados.svelte'
  import CondicoesNoTeste from './CondicoesNoTeste.svelte'
  import UsarNaRolagem from './UsarNaRolagem.svelte'

  let { teste = $bindable() }: { teste: AjusteDoTeste } = $props()

  const agente = $derived(ficha.agente!)
  const pericia = $derived(ficha.calc!.pericias.ocultismo)
  const rola = $derived(dadosComCondicoes('ocultismo'))
  const conta = $derived(contaDoUso(agente, 'ocultismo', teste.uso))
</script>

<div class="bonus">
  <p>
    Ocultismo: <strong>{rola > 0 ? `${rola}d20` : '2d20, o pior'} {pericia.bonus >= 0 ? '+' : '−'}{Math.abs(pericia.bonus)}</strong> com {pericia.atributo}
    {#if pericia.origens.length}<small>Já somado: {pericia.origens.join(', ')}</small>{/if}
  </p>
  <CondicoesNoTeste />
  <BonusGuardados />
  <UsarNaRolagem pericia="ocultismo" aoEscolher={(uso) => (teste.uso = uso)} fora={['identificacao', 'motor', 'processo', 'lendas']} />
  <div class="mao">
    <label>d20 a mais <CampoNumero bind:valor={teste.dados} min={-10} max={10} /></label>
    <label>Bônus <CampoNumero bind:valor={teste.bonus} min={-99} max={99} /></label>
  </div>
  <small>Ajuste à mão: um aliado que ajuda, um item ou o que o mestre der.</small>
  {#if conta.custo}<small>As habilidades somam {conta.custo} {recursoDoGasto(agente).sigla} ao custo, sem mudar a DT.</small>{/if}
</div>

<style>
  .bonus {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  p {
    margin: 0;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
  .mao {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .mao label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
  .mao :global(input) {
    width: 4em;
    min-height: 44px;
  }
</style>
