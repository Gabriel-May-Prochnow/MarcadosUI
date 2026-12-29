<script lang="ts">
  // Os campos de uma ação de token ou criatura: tipo, teste, dano, alcance e o que ela faz.
  import { expressaoValida } from '../lib/dados'
  import { ALCANCES, type ChaveAlcance } from '../lib/mesa/alcance'
  import { LIMITE_VEZES, vezesDaAcao } from '../lib/mesa/ataques'
  import type { Acao } from '../lib/mesa/cena'
  import { TIPOS_DANO } from '../lib/regras'
  import { LETRAS_ACAO, TIPOS_ACAO, type TipoAcao } from '../lib/mesa/criatura'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { acao, mudar, apagar }: { acao: Acao; /** Faz a mudança; com `digitando`, várias seguidas valem por uma ao desfazer. */ mudar: (fazer: () => void, digitando?: boolean) => void; apagar: () => void } = $props()

  const ruim = $derived(!!acao.dano && !expressaoValida(acao.dano))
</script>

<div class="acao">
  <div class="linha">
    <input value={acao.nome} maxlength="60" placeholder={acao.tipo === 'passiva' ? 'Sangue ácido' : 'Mordida'} aria-label="Nome da ação" oninput={(e) => { const v = e.currentTarget.value; mudar(() => (acao.nome = v), true) }} />
    <button type="button" class="botao-icone" onclick={apagar} aria-label="Apagar a ação {acao.nome}" title="Apagar a ação"><Icone nome="lixeira" tamanho={14} /></button>
  </div>
  <label>
    Tipo de ação
    <select value={acao.tipo ?? 'padrao'} onchange={(e) => { const v = e.currentTarget.value as TipoAcao; mudar(() => (acao.tipo = v)) }}>
      {#each TIPOS_ACAO as t (t.chave)}<option value={t.chave}>{t.nome}</option>{/each}
    </select>
  </label>
  <label class="opcao">
    <input type="checkbox" checked={!!acao.teste} onchange={(e) => { const v = e.currentTarget.checked; mudar(() => (acao.teste = v ? { dados: 1, bonus: 0 } : null)) }} /> Tem teste
  </label>
  {#if acao.teste}
    {@const t = acao.teste}
    <div class="linha">
      <label>Dados <CampoNumero min={0} max={20} bind:valor={() => t.dados, (n) => mudar(() => (t.dados = n ?? 0), true)} /></label>
      <label>Bônus <CampoNumero min={-99} max={99} bind:valor={() => t.bonus, (n) => mudar(() => (t.bonus = n ?? 0), true)} /></label>
    </div>
  {/if}
  <div class="linha">
    <label>
      Dano
      <input value={acao.dano} maxlength="60" placeholder="1d8+3" aria-invalid={ruim} oninput={(e) => { const v = e.currentTarget.value; mudar(() => (acao.dano = v), true) }} />
    </label>
    <label>
      Alcance
      <select value={acao.alcance ?? ''} onchange={(e) => { const v = (e.currentTarget.value || null) as ChaveAlcance | null; mudar(() => (acao.alcance = v)) }}>
        <option value="">Sem alcance</option>
        {#each ALCANCES as x (x.chave)}<option value={x.chave}>{x.nome} ({x.metros.toLocaleString('pt-BR')} m)</option>{/each}
      </select>
    </label>
  </div>
  {#if ruim}<p>Para rolar, escreva o dano só com dados e números, como 2d6+3. O tipo do dano tem campo próprio.</p>{/if}
  <div class="linha">
    <label>
      Tipo do dano
      <input value={acao.tipoDano ?? ''} maxlength="80" placeholder="Corte" list="tipos-de-dano" oninput={(e) => { const v = e.currentTarget.value; mudar(() => (acao.tipoDano = v), true) }} />
    </label>
    <label>Ataques de uma vez <CampoNumero min={1} max={LIMITE_VEZES} bind:valor={() => vezesDaAcao(acao), (n) => mudar(() => (acao.vezes = n ?? 1), true)} /></label>
  </div>
  {#if acao.teste}
    <div class="linha">
      <label>Crítico a partir de <CampoNumero min={2} max={20} bind:valor={() => acao.margem ?? 20, (n) => mudar(() => (acao.margem = n ?? 20), true)} /></label>
      <label>Multiplica por <CampoNumero min={1} max={10} bind:valor={() => acao.multiplicador ?? 2, (n) => mudar(() => (acao.multiplicador = n ?? 2), true)} /></label>
    </div>
  {/if}
  <datalist id="tipos-de-dano">{#each TIPOS_DANO as t (t)}<option value={t}></option>{/each}</datalist>
  <label>
    O que faz
    <textarea rows="2" maxlength={LETRAS_ACAO} value={acao.texto ?? ''} placeholder="Reflexos DT 20 reduz à metade" oninput={(e) => { const v = e.currentTarget.value; mudar(() => (acao.texto = v), true) }}></textarea>
  </label>
</div>

<style>
  .acao {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--borda);
  }
  .linha {
    display: flex;
    gap: var(--space-2);
  }
  .linha > :not(.botao-icone) {
    flex: 1;
    min-width: 0;
  }
  .botao-icone {
    flex: none;
  }
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .linha input,
  .linha select {
    width: 100%;
    min-width: 0;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  textarea {
    width: 100%;
    resize: vertical;
  }
  p {
    margin: 0;
    color: var(--texto-suave);
  }
</style>
