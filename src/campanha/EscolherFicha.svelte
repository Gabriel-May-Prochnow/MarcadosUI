<script lang="ts">
  // Lista para escolher qual ficha (das suas, na conta) jogar numa campanha.
  import { rotuloDoNex } from '../lib/sobrevivente'
  import type { Agente } from '../lib/esquema'
  import { imagemDaFicha, posicaoDaFoto } from '../lib/foto'
  import { conta } from '../lib/conta.svelte'

  let {
    fichas,
    campanhaId,
    escolhida = $bindable(),
    textoNenhuma = 'Escolher depois',
  }: { fichas: Agente[]; campanhaId: string; escolhida: string | null; textoNenhuma?: string } = $props()

  function nomeCampanha(id: string) {
    return conta.campanhas.find((c) => c.id === id)?.name ?? 'outra campanha'
  }
</script>

<div class="lista" role="radiogroup" aria-label="Ficha nesta campanha">
  {#each fichas as f (f.id)}
    <label class="opcao" class:marcada={escolhida === f.id}>
      <input type="radio" name="ficha-campanha" value={f.id} bind:group={escolhida} />
      {#if imagemDaFicha(f.info.photoUrl)}
        <img src={imagemDaFicha(f.info.photoUrl)} alt="" style:object-position={posicaoDaFoto(f.info.photoFocus)} />
      {:else}
        <span class="sem-foto" aria-hidden="true">{(f.info.name || '?').slice(0, 1)}</span>
      {/if}
      <span class="texto">
        <strong>{f.info.name || 'Agente sem nome'}</strong>
        <small>
          {f.info.class || f.info.classCalc} · {rotuloDoNex(f)}
          {#if f.campaignId && f.campaignId !== campanhaId}
            · está em {nomeCampanha(f.campaignId)} (vai sair de lá)
          {/if}
        </small>
      </span>
    </label>
  {/each}
  <label class="opcao" class:marcada={escolhida === null}>
    <input type="radio" name="ficha-campanha" value={null} bind:group={escolhida} />
    <span class="texto"><strong>{textoNenhuma}</strong></span>
  </label>
</div>

<style>
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
    cursor: pointer;
  }
  .opcao.marcada {
    border-color: var(--destaque);
    background: var(--destaque-fundo);
  }
  img,
  .sem-foto {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    object-fit: cover;
    flex: none;
  }
  .sem-foto {
    display: grid;
    place-items: center;
    background: var(--bg-hover);
    color: var(--texto-suave);
    font-weight: 700;
  }
  .texto {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  small {
    color: var(--texto-fraco);
  }
</style>
