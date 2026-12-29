<script lang="ts">
  // Um cartão do quadro, aberto: o que está escrito, com o que ele se liga e, para o mestre, a imagem.
  // O que se escreve vale ao sair do campo.
  import { onMount } from 'svelte'
  import { LETRAS_CARTAO, LETRAS_CASO, LETRAS_FIO, TIPOS_CARTAO, type Cartao, type Caso, type MudancaQuadro, type TipoCartao } from '../../lib/mesa/casos'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import Icone from '../../componentes/Icone.svelte'
  import ListaBiblioteca from '../ListaBiblioteca.svelte'
  import TopoCartao from '../TopoCartao.svelte'

  let {
    mestre,
    caso,
    cartao,
    nome,
    podeMexer,
    mudar,
    ver,
    ocupado,
    tentar,
    ligar,
    fechar,
  }: {
    mestre: SalaMestre | null
    caso: Caso
    cartao: Cartao
    /** De quem está vendo; null = mestre. */
    nome: string | null
    podeMexer: boolean
    mudar: (m: MudancaQuadro) => unknown
    ver: (hash: string) => void
    ocupado: boolean
    tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>
    ligar: () => void
    fechar: () => void
  } = $props()

  const NOMES: Record<TipoCartao, string> = { nota: 'Título', pessoa: 'Nome', lugar: 'Nome', pergunta: 'Pergunta' }
  const tipo = $derived(TIPOS_CARTAO.find((t) => t.chave === cartao.tipo)!)
  const fios = $derived(caso.fios.filter((f) => f.de === cartao.id || f.ate === cartao.id).map((f) => ({ ...f, outro: caso.cartoes.find((k) => k.id === (f.de === cartao.id ? f.ate : f.de)) })))
  const nomeDe = (k?: Cartao) => k?.titulo || k?.texto.slice(0, 40) || TIPOS_CARTAO.find((t) => t.chave === k?.tipo)?.nome || ''
  const escrever = (novo: Partial<Pick<Cartao, 'tipo' | 'titulo' | 'texto'>>) => mudar({ como: 'escrever', id: cartao.id, tipo: cartao.tipo, titulo: cartao.titulo, texto: cartao.texto, ...novo })

  let campo = $state<HTMLInputElement>()
  onMount(() => {
    // Cartão novo: já dá para escrever.
    if (podeMexer && !cartao.titulo && !cartao.texto && !cartao.imagem) campo?.focus()
  })

  const usarImagem = (hash: string | null) => mestre!.jogo.mudarCartao(cartao.id, { imagem: hash })
  function novaImagem(e: Event & { currentTarget: HTMLInputElement }) {
    const arquivo = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (arquivo) tentar('Não foi possível guardar a imagem', async () => usarImagem((await mestre!.guardarNaBiblioteca(arquivo, arquivo.name.replace(/\.[^.]+$/, ''), 'imagem')).hash))
  }
</script>

<section class="painel editar" aria-label="Cartão do quadro">
  <TopoCartao titulo={tipo.nome} {fechar} />
  {#if cartao.imagem}<button onclick={() => ver(cartao.imagem!)}><Icone nome="imagem" tamanho={16} /> Ver a imagem inteira</button>{/if}
  {#if podeMexer}
    <div class="tipos" role="group" aria-label="O que é">
      {#each TIPOS_CARTAO as t (t.chave)}<button aria-pressed={cartao.tipo === t.chave} onclick={() => escrever({ tipo: t.chave })}>{t.nome}</button>{/each}
    </div>
    <label>{NOMES[cartao.tipo]} <input bind:this={campo} value={cartao.titulo} maxlength={LETRAS_CASO} autocomplete="off" onchange={(e) => escrever({ titulo: e.currentTarget.value.trim() })} /></label>
    <label>{cartao.tipo === 'pergunta' ? 'Resposta' : 'Anotação'} <textarea rows="4" value={cartao.texto} maxlength={LETRAS_CARTAO} onchange={(e) => escrever({ texto: e.currentTarget.value.trim() })}></textarea></label>
    <label class="opcao"><input type="checkbox" checked={cartao.feito} onchange={(e) => mudar({ como: 'marcar', id: cartao.id, feito: e.currentTarget.checked })} /> Resolvido</label>
  {:else}
    {#if cartao.titulo}<strong>{cartao.titulo}</strong>{/if}
    {#if cartao.texto}<p>{cartao.texto}</p>{/if}
  {/if}
  {#if mestre}
    <label class="opcao"><input type="checkbox" checked={cartao.oculto} onchange={(e) => mestre.jogo.mudarCartao(cartao.id, { oculto: e.currentTarget.checked })} /> Só você vê</label>
    <details>
      <summary>{cartao.imagem ? 'Trocar a imagem' : 'Adicionar imagem'}</summary>
      <div class="imagens">
        <label class="arquivo"><Icone nome="subir" tamanho={16} /> Abrir arquivo <input class="sr-only" type="file" accept="image/*" onchange={novaImagem} disabled={ocupado} aria-label="Abrir uma imagem para o cartão" /></label>
        {#if cartao.imagem}<button onclick={() => usarImagem(null)}>Tirar a imagem</button>{/if}
        <ListaBiblioteca sala={mestre} tipo="imagem" {ocupado} {tentar} usar={(g) => !g.video && usarImagem(g.id)} />
        <details>
          <summary>Dos tokens</summary>
          <ListaBiblioteca sala={mestre} tipo="token" {ocupado} {tentar} usar={(g) => g.imagem && usarImagem(g.imagem)} />
        </details>
      </div>
    </details>
  {/if}
  {#if fios.length}
    <strong>Ligado a</strong>
    <ul>
      {#each fios as f (f.id)}
        <li>
          <span>{nomeDe(f.outro)}</span>
          {#if podeMexer}
            <input value={f.texto} maxlength={LETRAS_FIO} placeholder="Por quê?" aria-label="Por que se liga a {nomeDe(f.outro)}" onchange={(e) => mudar({ como: 'escreverFio', id: f.id, texto: e.currentTarget.value.trim() })} />
            <button class="botao-icone" onclick={() => mudar({ como: 'cortar', id: f.id })} aria-label="Cortar o fio com {nomeDe(f.outro)}" title="Cortar o fio"><Icone nome="fechar" tamanho={14} /></button>
          {:else if f.texto}<small>{f.texto}</small>{/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if podeMexer}
    <button onclick={ligar} disabled={caso.cartoes.length < 2}><Icone nome="link" tamanho={16} /> Ligar a outro cartão</button>
    {#if nome === null || cartao.autor === nome}<button class="apagar" onclick={() => (mudar({ como: 'apagar', id: cartao.id }), fechar())}><Icone nome="lixeira" tamanho={16} /> Apagar</button>{/if}
  {/if}
  {#if cartao.autor && cartao.autor !== nome}<small>Escrito por {cartao.autor}</small>{/if}
</section>

<style>
  .editar {
    position: absolute;
    z-index: 2;
    top: 70px;
    right: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 320px;
    max-height: calc(100% - 140px);
    padding: var(--space-3);
    overflow-y: auto;
    box-shadow: var(--sombra);
  }
  .editar > :global(*) {
    flex: none;
  }
  .tipos {
    display: grid;
    grid-template-columns: repeat(4, auto);
    gap: var(--space-1);
  }
  .tipos button {
    justify-content: center;
    padding-inline: var(--space-1);
  }
  .tipos [aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  label:not(.opcao, .arquivo) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  label > :is(input:not([type='checkbox'], .sr-only), textarea) {
    width: 100%;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .arquivo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--destaque);
  }
  .imagens {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  summary {
    cursor: pointer;
  }
  ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    align-items: center;
    gap: var(--space-1);
    overflow-wrap: anywhere;
  }
  li input {
    min-width: 0;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--texto-suave);
  }
  .editar > button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  .apagar {
    color: var(--perigo);
  }
  @media (pointer: coarse) {
    .editar :is(input:not([type='checkbox']), textarea) {
      min-height: 40px;
      font-size: 16px;
    }
    summary {
      min-height: 40px;
      align-content: center;
    }
  }
  @media (max-width: 700px) {
    .editar {
      top: auto;
      right: 0;
      bottom: 0;
      left: 0;
      width: auto;
      max-height: 60%;
      padding-bottom: max(var(--space-3), env(safe-area-inset-bottom));
    }
  }
</style>
