<script lang="ts">
  // O que um personagem faz na rodada de investigação: a ação, a perícia e como.
  import { ACOES, COM_INTELECTO, LETRAS_COMO, procura, temAlvo, type TipoAcao } from '../../lib/mesa/investigacao'
  import type { PoderNaCena } from '../../lib/mesa/jogo.svelte'
  import PoderJunto from './PoderJunto.svelte'
  import EscolherPericia from './EscolherPericia.svelte'

  let {
    ficha,
    aliados,
    pericias,
    bonus = 0,
    acoes,
    interrupcao = false,
    poderes = [],
    enviar,
  }: {
    ficha: { ficha: string; nome: string }
    aliados: { ficha: string; nome: string }[]
    pericias?: { chave: string; dados: number; bonus: number; treinada: boolean }[]
    /** O que os outros já prepararam para o próximo teste de procurar pistas. */
    bonus?: number
    /** O que dá para fazer agora. */
    acoes: TipoAcao[]
    /** O imprevisto a resolver só pede a ação, sem teste. */
    interrupcao?: boolean
    poderes?: PoderNaCena[]
    enviar: (a: { ficha: string; tipo: TipoAcao; pericia: string; como: string; alvo: string | null; poder: boolean }) => void
  } = $props()

  let escolhido = $state<TipoAcao>('procurar')
  const tipo = $derived(acoes.includes(escolhido) ? escolhido : 'procurar')
  let poder = $state(false)
  const semPericia = $derived(COM_INTELECTO.includes(tipo) || (tipo === 'resolver' && interrupcao))
  let pericia = $state('')
  let como = $state('')
  let alvo = $state('')
  const pronto = $derived((tipo === 'outra' || semPericia || !!pericia) && (!temAlvo(tipo) || !!alvo) && (tipo !== 'outra' || !!como.trim() || !!pericia))
</script>

<form
  aria-label="Ação de {ficha.nome}"
  onsubmit={(e) => {
    e.preventDefault()
    enviar({ ficha: ficha.ficha, tipo, pericia: semPericia ? '' : pericia, como, alvo: temAlvo(tipo) ? alvo : null, poder: poder && poderes.some((p) => p.acao === `investigar:${tipo}`) })
    como = ''
    poder = false
  }}
>
  <div class="acoes" role="group" aria-label="O que {ficha.nome} faz">
    {#each ACOES.filter((a) => acoes.includes(a.chave)) as a (a.chave)}<button type="button" aria-pressed={tipo === a.chave} onclick={() => (escolhido = a.chave)}>{a.nome}</button>{/each}
  </div>
  <small>{ACOES.find((a) => a.chave === tipo)!.explica}</small>
  {#if temAlvo(tipo)}
    <label>
      Quem
      <select bind:value={alvo}>
        <option value="" disabled>Escolha</option>
        {#each aliados as a (a.ficha)}<option value={a.ficha}>{a.nome}</option>{/each}
      </select>
    </label>
  {/if}
  {#if !semPericia}<EscolherPericia rotulo="Com qual perícia" bind:valor={pericia} vazio={tipo === 'outra' ? 'Sem perícia' : ''} da={pericias} />{/if}
  <PoderJunto {poderes} acao="investigar:{tipo}" bind:ligado={poder} />
  <label>Como <textarea rows="2" maxlength={LETRAS_COMO} bind:value={como} placeholder="Conte o que o personagem faz"></textarea></label>
  {#if bonus && procura(tipo)}<small>Com +{bonus} do que os outros prepararam.</small>{/if}
  <button class="botao-primario" disabled={!pronto}>Mandar ao mestre</button>
</form>

<style>
  form,
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  label {
    gap: var(--space-1);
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
  textarea,
  select {
    width: 100%;
  }
</style>
