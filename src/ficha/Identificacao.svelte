<script lang="ts">
  import { ficha, avisar } from '../lib/estado.svelte'
  import { NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
  import { reduzirImagem } from '../lib/imagens'

  const agente = $derived(ficha.agente!)
  /** No celular os dados ficam recolhidos, para a vida aparecer logo. */
  let dadosAbertos = $state(false)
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
  <div class="marca-dagua"><Simbolo elemento={tema.daFicha} tamanho={260} selo /></div>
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

  <div class="campos" class:abertos={dadosAbertos}>
    <label class="personagem">
      <span class="sr-only">Personagem</span>
      <input class="campo-linha nome letra-tema" bind:value={agente.info.name} placeholder="Nome do agente" />
    </label>
    <button class="ver-dados" onclick={() => (dadosAbertos = !dadosAbertos)} aria-expanded={dadosAbertos}>
      <span>{[agente.info.class || agente.info.classCalc, agente.info.track].filter(Boolean).join(' · ')}</span>
      <span class="seta"><Icone nome="chevron" tamanho={16} /></span>
    </button>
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
    <label>
      <span class="rotulo" title="Classe usada no cálculo de PV, PE e SAN">Classe para cálculo</span>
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
    position: relative;
    display: grid;
    grid-template-columns: 128px 1fr;
    gap: var(--space-5);
    overflow: hidden;
  }
  .marca-dagua {
    position: absolute;
    right: -30px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--destaque);
    opacity: 0.2;
    pointer-events: none;
  }
  .foto-area {
    position: relative;
  }
  .foto {
    display: block;
    width: 128px;
    height: 128px;
    padding: 0;
    border: 2px solid var(--destaque);
    border-radius: var(--raio-p);
    overflow: hidden;
    color: var(--texto-suave);
    background: var(--bg-campo);
  }
  .foto img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .remover {
    position: absolute;
    inset: auto 2px 2px;
    padding: 2px;
    border: none;
    border-radius: 0;
    background: color-mix(in srgb, var(--bg-elevado) 85%, transparent);
    color: var(--texto);
    font-size: var(--texto-p);
    opacity: 0;
  }
  .foto-area:hover .remover,
  .remover:focus-visible {
    opacity: 1;
  }
  @media (hover: none) {
    .remover {
      opacity: 1;
    }
  }
  .remover:hover:not(:disabled) {
    color: var(--perigo);
  }
  .campos {
    position: relative;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-content: space-between;
    gap: var(--space-3);
    min-width: 0;
    max-width: 1100px;
  }
  .personagem {
    grid-column: 1 / -1;
  }
  .campos .nome {
    font-size: calc(38px * var(--escala-titulo));
    line-height: 1.15;
    padding: 0;
    border-bottom-color: transparent;
  }
  .campos .nome:hover {
    border-bottom-color: var(--borda-forte);
  }
  .campos .nome:focus-visible {
    border-bottom-color: var(--destaque);
  }
  select {
    width: 100%;
  }
  .ver-dados {
    display: none;
  }
  @media (max-width: 760px) {
    .marca-dagua {
      top: 58px;
    }
    .identificacao {
      grid-template-columns: 84px 1fr;
      gap: var(--space-1) var(--space-3);
      padding: var(--space-3);
    }
    .foto {
      width: 84px;
      height: 84px;
    }
    .foto-area {
      grid-row: 1 / span 2;
    }
    .campos {
      display: contents;
    }
    .personagem {
      grid-column: 2;
      align-self: center;
      position: relative;
      min-width: 0;
    }
    .campos .nome {
      font-size: calc(27px * var(--escala-titulo));
    }
    .ver-dados {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
      min-width: 0;
      min-height: 36px;
      padding: 0;
      border: none;
      background: none;
      color: var(--texto-suave);
      text-align: left;
    }
    .seta {
      display: grid;
    }
    .abertos .seta {
      transform: rotate(180deg);
    }
    .campos:not(.abertos) label:not(.personagem) {
      display: none;
    }
    .campos label:not(.personagem) {
      position: relative;
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: 84px 1fr;
      align-items: center;
      gap: var(--space-3);
    }
  }
</style>
