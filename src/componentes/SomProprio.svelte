<script lang="ts">
  // Arquivo de som da pessoa num lugar dos dados dela: escolher, ouvir, trocar e tirar.
  import { SEGUNDOS_LANCE, SEGUNDOS_SOM } from '../lib/dados3d/arquivos'
  import { dados3d, type OndeSom } from '../lib/dados3d.svelte'
  import { avisar } from '../lib/estado.svelte'
  import Icone from './Icone.svelte'

  /** `nome`: de que é o som, para quem usa leitor de tela. */
  let { onde, nome, ouvir }: { onde: OndeSom; nome: string; ouvir: () => void } = $props()

  const meu = $derived(dados3d.somProprio(onde))
  const segundos = $derived((onde === 'som' ? SEGUNDOS_SOM : SEGUNDOS_LANCE).toLocaleString('pt-BR'))
  let abrindo = $state(false)

  async function escolher(e: Event & { currentTarget: HTMLInputElement }) {
    const campo = e.currentTarget
    const arquivo = campo.files?.[0]
    if (!arquivo) return
    abrindo = true
    try {
      await dados3d.usarSom(onde, arquivo)
      ouvir()
    } catch (erro) {
      avisar({ tipo: 'erro', titulo: 'Não foi possível usar este som', texto: erro instanceof Error ? erro.message : undefined })
    } finally {
      abrindo = false
      campo.value = ''
    }
  }
</script>

<div class="som-proprio">
  {#if meu}<strong title={meu.nome}>{meu.nome}</strong>{/if}
  <label class="botao-arquivo" title="Só os primeiros {segundos} segundos contam">
    <Icone nome="subir" tamanho={16} />
    {meu ? 'Trocar' : 'Usar um som meu'}
    <span class="sr-only">: {nome}</span>
    <input class="sr-only" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" onchange={escolher} disabled={abrindo} />
  </label>
  {#if meu}
    <button onclick={ouvir} aria-label="Ouvir: {nome}"><Icone nome="tocar" tamanho={16} /> Ouvir</button>
    <button onclick={() => dados3d.tirarSom(onde)} aria-label="Tirar o som: {nome}"><Icone nome="lixeira" tamanho={16} /> Tirar</button>
  {/if}
</div>

<style>
  .som-proprio {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  strong {
    flex: 1 0 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .botao-arquivo,
  button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .botao-arquivo {
    position: relative;
    padding: 0 var(--space-3);
    border: 1px solid var(--borda-forte, var(--borda));
    border-radius: var(--raio);
    cursor: pointer;
  }
  .botao-arquivo:focus-within {
    outline: 2px solid var(--destaque);
  }
</style>
