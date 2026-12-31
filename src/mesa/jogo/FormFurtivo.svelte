<script lang="ts">
  // O que um personagem faz na rodada de furtividade: um toque age na hora.
  import type { PoderNaCena } from '../../lib/mesa/jogo.svelte'
  import PoderJunto from './PoderJunto.svelte'
  import { ACOES_FURTIVAS, type AcaoFurtiva } from '../../lib/mesa/furtividade'

  let {
    ficha,
    grupo,
    distraiu,
    parado,
    poderes = [],
    enviar,
  }: {
    ficha: { ficha: string; nome: string }
    /** Todos os que ainda não foram vistos. */
    grupo: { ficha: string; nome: string }[]
    distraiu: boolean
    /** Dados rolando. */
    parado: boolean
    poderes?: PoderNaCena[]
    enviar: (acao: AcaoFurtiva, alvo: string | null, poder: boolean) => void
  } = $props()

  let acao = $state<AcaoFurtiva>('discreta')
  let alvo = $state('')
  let poder = $state(false)
  const aliados = $derived(grupo.filter((q) => q.ficha !== ficha.ficha))
  const servem = $derived(ACOES_FURTIVAS.filter((a) => (a.chave !== 'chamar' || aliados.length) && (a.chave !== 'distrair' || !distraiu)))
  const vale = $derived(servem.some((a) => a.chave === acao) ? acao : 'discreta')
  const alvos = $derived(vale === 'distrair' ? [ficha, ...aliados] : vale === 'chamar' ? aliados : [])
  const quem = $derived(alvos.some((a) => a.ficha === alvo) ? alvo : (alvos[0]?.ficha ?? null))
</script>

<form aria-label="Ação de {ficha.nome}" onsubmit={(e) => (e.preventDefault(), enviar(vale, quem, poder && poderes.some((p) => p.acao === `furtivo:${vale}`)))}>
  <div class="acoes" role="group" aria-label="O que {ficha.nome} faz">
    {#each servem as a (a.chave)}<button type="button" aria-pressed={vale === a.chave} onclick={() => (acao = a.chave)}>{a.nome}</button>{/each}
  </div>
  <small>{ACOES_FURTIVAS.find((a) => a.chave === vale)!.explica}</small>
  <PoderJunto {poderes} acao="furtivo:{vale}" bind:ligado={poder} />
  {#if alvos.length && !(poder && vale === 'chamar')}
    <label>Para quem o −1 <select bind:value={() => quem ?? '', (v) => (alvo = v)}>{#each alvos as a (a.ficha)}<option value={a.ficha}>{a.nome}</option>{/each}</select></label>
  {/if}
  <button class="botao-primario" disabled={parado}>{vale === 'esconder' ? 'Rolar Furtividade' : vale === 'distrair' ? 'Rolar Enganação' : 'Fazer'}</button>
</form>

<style>
  form,
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .acoes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-1);
  }
  .acoes [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
    background: var(--destaque-fundo);
  }
  small {
    color: var(--texto-suave);
  }
  button,
  select {
    min-height: 40px;
  }
  select {
    width: 100%;
  }
</style>
