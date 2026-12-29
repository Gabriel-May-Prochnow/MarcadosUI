<script lang="ts">
  // A lista de perícias, com o que a ficha rola em cada uma quando há ficha.
  import { nomePericia, PERICIAS } from '../../lib/regras'

  let {
    valor = $bindable(),
    rotulo,
    vazio = '',
    so,
    da,
  }: { valor: string; rotulo: string; /** Nome da opção sem perícia; '' = não há. */ vazio?: string; /** Só estas. */ so?: string[]; da?: { chave: string; dados: number; bonus: number; treinada: boolean }[] } = $props()

  const conta = (chave: string) => {
    const p = da?.find((x) => x.chave === chave)
    return p ? ` (${p.dados > 0 ? `${p.dados}d20` : 'pior de 2d20'}${p.bonus ? (p.bonus > 0 ? '+' : '−') + Math.abs(p.bonus) : ''}${p.treinada ? '' : ', sem treino'})` : ''
  }
</script>

<label class="pericia">
  {rotulo}
  <select bind:value={valor}>
    {#if vazio}<option value="">{vazio}</option>{:else if !valor}<option value="" disabled>Escolha</option>{/if}
    {#each so ?? PERICIAS.map((p) => p.chave) as chave (chave)}<option value={chave}>{nomePericia(chave)}{conta(chave)}</option>{/each}
  </select>
</label>

<style>
  .pericia {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  select {
    width: 100%;
    min-width: 0;
    min-height: 40px;
  }
</style>
