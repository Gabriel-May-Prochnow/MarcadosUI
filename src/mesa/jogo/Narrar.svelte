<script lang="ts" module>
  /** O que está sendo escrito continua aqui se o painel fechar. */
  const novo = $state({ titulo: '', sub: '', nome: '', imagem: null as string | null, texto: '' })
</script>

<script lang="ts">
  // Narração do mestre: um título no meio da tela de todos e a fala de um personagem, com o rosto dele.
  import { LETRAS_FALA, LETRAS_TITULO } from '../../lib/mesa/protocolo'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import ListaBiblioteca from '../ListaBiblioteca.svelte'
  import TopoCartao from '../TopoCartao.svelte'

  let { mestre, ocupado, tentar, fechar }: { mestre: SalaMestre; ocupado: boolean; tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>; fechar: () => void } = $props()

  /** Quem está nesta cena e não é de um jogador, sem repetir os iguais. */
  const daCena = $derived([...new Map(mestre.cena.tokens.filter((t) => !t.objeto && t.nome).map((t) => [`${t.nome} ${t.imagem}`, t])).values()].sort((a, b) => Number(!!a.fichaId) - Number(!!b.fichaId) || a.nome.localeCompare(b.nome, 'pt-BR')))
  $effect(() => mestre.pedirMiniaturas([...daCena.flatMap((t) => t.imagem ?? []), ...(novo.imagem ? [novo.imagem] : [])]))

  const falar = () => tentar('Não foi possível mostrar a fala', async () => {
    await mestre.falar({ nome: novo.nome.trim(), imagem: novo.imagem, texto: novo.texto.trim() })
    novo.texto = ''
  })
</script>

<section class="painel cartao-mesa narrar" aria-label="Narrar">
  <TopoCartao titulo="Narrar" {fechar} />
  <form
    onsubmit={(e) => {
      e.preventDefault()
      mestre.mostrarTitulo(novo.titulo.trim(), novo.sub.trim())
    }}
  >
    <strong>Título na tela de todos</strong>
    <label>Título <input bind:value={novo.titulo} maxlength={LETRAS_TITULO} placeholder={mestre.cenas.find((c) => c.id === mestre.cenaId)?.nome || 'Capítulo 1'} autocomplete="off" /></label>
    <label>Embaixo <input bind:value={novo.sub} maxlength={LETRAS_TITULO} placeholder="São Paulo, três da manhã" autocomplete="off" /></label>
    <button class="botao-primario" disabled={!novo.titulo.trim()}>Mostrar o título</button>
  </form>
  <form
    class="fala"
    onsubmit={(e) => {
      e.preventDefault()
      falar()
    }}
  >
    <strong>Fala de personagem</strong>
    {#if daCena.length}
      <div class="quem" role="group" aria-label="Quem fala">
        {#each daCena.slice(0, 12) as t (t.id)}
          <button type="button" aria-pressed={novo.nome === t.nome && novo.imagem === t.imagem} onclick={() => ((novo.nome = t.nome.slice(0, LETRAS_TITULO)), (novo.imagem = t.imagem))}>
            {#if t.imagem && mestre.miniaturas[t.imagem]}<img src={mestre.miniaturas[t.imagem]} alt="" />{/if}{t.nome}
          </button>
        {/each}
      </div>
    {/if}
    <label>Nome <input bind:value={novo.nome} maxlength={LETRAS_TITULO} placeholder="Voz ao telefone" autocomplete="off" /></label>
    <details>
      <summary>{novo.imagem ? 'Trocar o rosto' : 'Escolher um rosto'}</summary>
      {#if novo.imagem}<button type="button" onclick={() => (novo.imagem = null)}>Sem rosto</button>{/if}
      <ListaBiblioteca sala={mestre} tipo="token" {ocupado} {tentar} usar={(g) => ((novo.imagem = g.imagem ?? null), (novo.nome ||= g.nome.slice(0, LETRAS_TITULO)))} />
    </details>
    <label>
      O que diz
      <textarea
        rows="3"
        bind:value={novo.texto}
        maxlength={LETRAS_FALA}
        title="Enter mostra, Shift+Enter pula uma linha"
        onkeydown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
          e.preventDefault()
          if (novo.texto.trim() && !ocupado) falar()
        }}
      ></textarea>
    </label>
    <button class="botao-primario" disabled={!novo.texto.trim() || ocupado}>Mostrar a fala</button>
    {#if mestre.fala}<button type="button" onclick={() => mestre.falar(null)}>Tirar a fala da tela</button>{/if}
  </form>
</section>

<style>
  .narrar {
    width: min(340px, calc(100vw - 2 * var(--space-3)));
  }
  form,
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  label {
    gap: var(--space-1);
  }
  .fala {
    padding-top: var(--space-3);
    border-top: 1px solid var(--borda);
  }
  .quem {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .quem button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    overflow-wrap: anywhere;
    text-align: left;
  }
  .quem [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  img {
    width: 28px;
    height: 28px;
    object-fit: cover;
    border-radius: 50%;
  }
  summary {
    cursor: pointer;
  }
  label > :is(input, textarea) {
    width: 100%;
  }
</style>
