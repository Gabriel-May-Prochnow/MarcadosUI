<script lang="ts">
  import { imagemDaFicha } from '../lib/foto'
  import { avisar } from '../lib/estado.svelte'
  import { reduzirImagem } from '../lib/imagens'

  let {
    valor = $bindable(''),
    rotulo = 'Imagem',
    lado = 320,
  }: { valor: string; rotulo?: string; lado?: number } = $props()

  let entrada: HTMLInputElement | undefined = $state()

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      avisar({ tipo: 'erro', titulo: rotulo, texto: 'Escolha um arquivo de imagem.' })
      return
    }
    try {
      valor = await reduzirImagem(arquivo, lado)
    } catch {
      avisar({ tipo: 'erro', titulo: rotulo, texto: 'Não foi possível ler a imagem.' })
    } finally {
      if (entrada) entrada.value = ''
    }
  }
</script>

<div class="campo-imagem">
  <button type="button" class="miniatura" onclick={() => entrada?.click()} title={valor ? 'Trocar imagem' : 'Adicionar imagem'}>
    {#if imagemDaFicha(valor)}<img src={imagemDaFicha(valor)} alt={rotulo} />{:else}<span>+</span>{/if}
  </button>
  <div class="acoes">
    <span class="rotulo">{rotulo}</span>
    {#if imagemDaFicha(valor)}<button type="button" class="remover" onclick={() => (valor = '')}>Remover</button>{/if}
  </div>
  <input
    bind:this={entrada}
    class="sr-only"
    type="file"
    accept="image/*"
    onchange={(e) => escolher(e.currentTarget.files?.[0])}
  />
</div>

<style>
  .campo-imagem {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .miniatura {
    width: 56px;
    height: 56px;
    padding: 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    border-radius: var(--raio);
    color: var(--texto-fraco);
    font-size: var(--texto-g);
  }
  .miniatura img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .acoes {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .remover {
    font-size: var(--texto-p);
    min-height: 0;
    padding: 2px var(--space-2);
  }
</style>
