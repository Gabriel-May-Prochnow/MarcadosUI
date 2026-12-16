<script lang="ts">
  import { ficha, avisar } from '../lib/estado.svelte'
  import { NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS } from '../lib/regras'
  import { reduzirImagem } from '../lib/imagens'

  const agente = $derived(ficha.agente!)
  let entradaFoto: HTMLInputElement | undefined = $state()

  /** Reduz a imagem para no máximo 320 px e guarda como data URL (fica dentro do JSON). */
  async function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      avisar({ tipo: 'erro', titulo: 'Foto', texto: 'Escolha um arquivo de imagem.' })
      return
    }
    try {
      agente.info.photoUrl = await reduzirImagem(arquivo, 320)
    } catch {
      avisar({ tipo: 'erro', titulo: 'Foto', texto: 'Não foi possível ler a imagem.' })
    } finally {
      if (entradaFoto) entradaFoto.value = ''
    }
  }
</script>

<section class="painel identificacao">
  <div class="foto-area">
    <button
      class="foto"
      type="button"
      onclick={() => entradaFoto?.click()}
      title={agente.info.photoUrl ? 'Trocar foto' : 'Adicionar foto'}
    >
      {#if agente.info.photoUrl}
        <img src={agente.info.photoUrl} alt="Foto do agente" />
      {:else}
        <span>+ Foto</span>
      {/if}
    </button>
    {#if agente.info.photoUrl}
      <button class="remover" type="button" onclick={() => (agente.info.photoUrl = '')}>Remover</button>
    {/if}
    <input
      bind:this={entradaFoto}
      class="sr-only"
      type="file"
      accept="image/*"
      onchange={(e) => escolherFoto(e.currentTarget.files?.[0])}
    />
  </div>

  <div class="campos">
    <label class="largo">
      <span class="rotulo">Personagem</span>
      <input class="campo-linha nome" bind:value={agente.info.name} placeholder="Nome do agente" />
    </label>
    <label>
      <span class="rotulo">Jogador</span>
      <input class="campo-linha" bind:value={agente.info.player} />
    </label>
    <label>
      <span class="rotulo">Origem</span>
      <input class="campo-linha" bind:value={agente.info.origin} />
    </label>
    <label>
      <span class="rotulo">Classe</span>
      <input class="campo-linha" bind:value={agente.info.class} placeholder="Ex.: Ocultista" />
    </label>
    <label>
      <span class="rotulo">Trilha</span>
      <input class="campo-linha" bind:value={agente.info.track} />
    </label>
    <label class="largo">
      <span class="rotulo">Classe para cálculo de PV, PE e SAN</span>
      <select bind:value={agente.info.classCalc}>
        <optgroup label="Oficiais">
          {#each NOMES_CLASSES_OFICIAIS as classe (classe)}<option>{classe}</option>{/each}
        </optgroup>
        <optgroup label="Homebrew (não oficial)">
          {#each NOMES_CLASSES_HOMEBREW as classe (classe)}<option value={classe}>{classe} (homebrew)</option>{/each}
        </optgroup>
      </select>
    </label>
  </div>
</section>

<style>
  .identificacao {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: var(--space-4);
  }
  .foto-area {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .foto {
    width: 96px;
    height: 96px;
    padding: 0;
    border: 1px dashed var(--borda-forte);
    border-radius: var(--raio);
    overflow: hidden;
    color: var(--texto-fraco);
    background: var(--bg-campo);
  }
  .foto img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .remover {
    font-size: var(--texto-p);
    padding: 0;
    border: none;
    background: none;
    color: var(--texto-fraco);
  }
  .remover:hover:not(:disabled) {
    background: none;
    color: var(--perigo);
  }
  .campos {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2) var(--space-3);
  }
  .largo {
    grid-column: 1 / -1;
  }
  .nome {
    font-size: var(--texto-g);
    font-weight: 600;
  }
  select {
    width: 100%;
    margin-top: var(--space-1);
  }
</style>
