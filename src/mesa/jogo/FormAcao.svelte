<script lang="ts">
  // O que um personagem faz na rodada de investigação: a ação, a perícia e como.
  import { ACOES, LETRAS_COMO, type TipoAcao } from '../../lib/mesa/investigacao'
  import EscolherPericia from './EscolherPericia.svelte'

  let {
    ficha,
    aliados,
    pericias,
    bonus = 0,
    enviar,
  }: {
    ficha: { ficha: string; nome: string }
    aliados: { ficha: string; nome: string }[]
    pericias?: { chave: string; dados: number; bonus: number; treinada: boolean }[]
    /** O que os outros já prepararam para o próximo teste de procurar pistas. */
    bonus?: number
    enviar: (a: { ficha: string; tipo: TipoAcao; pericia: string; como: string; alvo: string | null }) => void
  } = $props()

  let tipo = $state<TipoAcao>('procurar')
  let pericia = $state('')
  let como = $state('')
  let alvo = $state('')
  const pronto = $derived((tipo === 'outra' || !!pericia) && (tipo !== 'ajudar' || !!alvo) && (tipo !== 'outra' || !!como.trim() || !!pericia))
</script>

<form
  aria-label="Ação de {ficha.nome}"
  onsubmit={(e) => {
    e.preventDefault()
    enviar({ ficha: ficha.ficha, tipo, pericia, como, alvo: tipo === 'ajudar' ? alvo : null })
    como = ''
  }}
>
  <div class="acoes" role="group" aria-label="O que {ficha.nome} faz">
    {#each ACOES.filter((a) => a.chave !== 'ajudar' || aliados.length) as a (a.chave)}<button type="button" aria-pressed={tipo === a.chave} onclick={() => (tipo = a.chave)}>{a.nome}</button>{/each}
  </div>
  <small>{ACOES.find((a) => a.chave === tipo)!.explica}</small>
  {#if tipo === 'ajudar'}
    <label>
      Quem
      <select bind:value={alvo}>
        <option value="" disabled>Escolha</option>
        {#each aliados as a (a.ficha)}<option value={a.ficha}>{a.nome}</option>{/each}
      </select>
    </label>
  {/if}
  <EscolherPericia rotulo="Com qual perícia" bind:valor={pericia} vazio={tipo === 'outra' ? 'Sem perícia' : ''} da={pericias} />
  <label>Como <textarea rows="2" maxlength={LETRAS_COMO} bind:value={como} placeholder="Conte o que o personagem faz"></textarea></label>
  {#if bonus && tipo === 'procurar'}<small>Com +{bonus} do que os outros prepararam.</small>{/if}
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
