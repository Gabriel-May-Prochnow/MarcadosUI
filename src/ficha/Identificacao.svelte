<script lang="ts">
  import { getContext } from 'svelte'
  import { enderecoDa, ficha } from '../lib/estado.svelte'
  import { MESA_DA_FICHA } from '../lib/mesa/alcance'
  import { podePassarDeNivel } from '../lib/nivel'
  import { ehSobrevivente, estagioDe } from '../lib/sobrevivente'
  import { NOMES_CLASSES_HOMEBREW, NOMES_CLASSES_OFICIAIS } from '../lib/regras'
  import MusicaTema from './MusicaTema.svelte'
  import Sobrevivente from './Sobrevivente.svelte'
  import EditorFoto from '../componentes/EditorFoto.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import { tema } from '../lib/tema.svelte'
  import { imagemDaFicha, posicaoDaFoto } from '../lib/foto'

  const agente = $derived(ficha.agente!)
  /** No celular os dados ficam recolhidos, para a vida aparecer logo. */
  let dadosAbertos = $state(false)
  let editandoFoto = $state(false)
  let subindo = $state(false)
  /** Ao lado do mapa não há como sair para outra página sem fechar a mesa. */
  const naMesa = !!getContext(MESA_DA_FICHA)
</script>

<section class="painel identificacao">
  <div class="marca-dagua"><Simbolo elemento={tema.daFicha} tamanho={260} selo /></div>
  <div class="foto-area">
    <button class="foto" type="button" onclick={() => (editandoFoto = true)} title={agente.info.photoUrl ? 'Editar foto' : 'Adicionar foto'}>
      {#if imagemDaFicha(agente.info.photoUrl)}
        <img src={imagemDaFicha(agente.info.photoUrl)} alt="Foto do agente" style:object-position={posicaoDaFoto(agente.info.photoFocus)} />
      {:else}
        <span>+ Foto</span>
      {/if}
    </button>
    {#if imagemDaFicha(agente.info.photoUrl)}
      <button class="botao-icone editar" type="button" title="Editar foto" aria-label="Editar foto" onclick={() => (editandoFoto = true)}>
        <Icone nome="lapis" tamanho={14} />
      </button>
    {/if}
  </div>
  {#if editandoFoto}
    <EditorFoto foto={agente.info} onfechar={() => (editandoFoto = false)} salvar={(f) => Object.assign(agente.info, f)} />
  {/if}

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
        <optgroup label="Sobrevivendo ao Horror"><option>Sobrevivente</option></optgroup>
        <optgroup label="Homebrew (não oficial)">
          {#each NOMES_CLASSES_HOMEBREW as classe (classe)}<option value={classe}>{classe} (homebrew)</option>{/each}
        </optgroup>
      </select>
    </label>
    {#if ehSobrevivente(agente) && !ficha.somenteLeitura}
      <button class="subir" onclick={() => (subindo = true)}><Icone nome="subir" tamanho={18} /> {estagioDe(agente) < 5 ? 'Subir de estágio' : 'Virar outra classe'}</button>
    {:else if !ficha.somenteLeitura && !naMesa && podePassarDeNivel(agente)}
      <a class="subir" href={enderecoDa({ pagina: 'nivel', id: agente.id, passo: 'nivel' })}><Icone nome="subir" tamanho={18} /> Passar de nível</a>
    {/if}
    {#if !naMesa}<MusicaTema />{/if}
  </div>
</section>
{#if subindo}<Sobrevivente onfechar={() => (subindo = false)} />{/if}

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
  /* No canto de fora da foto, para não cobrir o personagem. */
  .editar {
    position: absolute;
    right: -20px;
    bottom: 0;
    min-width: 20px;
    min-height: 28px;
    padding: 0;
    color: var(--texto-fraco);
  }
  /* Área de toque maior que o desenho. */
  .editar::after {
    content: '';
    position: absolute;
    inset: -8px -4px -8px -12px;
  }
  .editar:is(:hover, :focus-visible) {
    color: var(--texto);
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
  .subir {
    position: relative;
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    justify-content: center;
    justify-self: start;
    gap: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 1px solid var(--destaque);
    border-radius: var(--raio-p);
    color: var(--texto);
    font-weight: 650;
    text-decoration: none;
  }
  .subir:hover {
    background: var(--destaque-fundo);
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
      gap: var(--space-1) var(--space-5);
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
    .subir {
      justify-self: stretch;
      margin-top: var(--space-2);
    }
    .campos:not(.abertos) :is(label:not(.personagem), .subir) {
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
