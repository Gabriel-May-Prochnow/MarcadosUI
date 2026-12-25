<script lang="ts">
  // A tela da mesa: o mapa ocupa tudo e os botões flutuam por cima. No celular, as ferramentas do
  // mestre ficam guardadas num botão só, para o mapa aparecer limpo.
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import type { Retangulo } from '../lib/mesa/cena'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import Icone from '../componentes/Icone.svelte'
  import PainelMestre, { type Painel } from './PainelMestre.svelte'
  import Tabuleiro from './Tabuleiro.svelte'

  let {
    sala,
    voltar,
    mestre = null,
    trocarLink,
  }: { sala: Sala; voltar: string; mestre?: SalaMestre | null; trocarLink?: () => Promise<void> } = $props()

  let tabuleiro = $state<Tabuleiro>()
  let controles = $state<PainelMestre>()
  let selecionado = $state<string | null>(null)
  let painel = $state<Painel | 'pessoas' | 'regua' | null>(null)
  let menu = $state(false)
  let ocupado = $state(false)
  /** Ligado pelo painel da grade enquanto o mestre marca os quadrados do mapa. */
  let alinhando = $state(false)
  let cor = $state('#e5484d')

  const ferramenta = $derived(
    painel === 'regua' ? 'regua' : painel === 'desenho' ? 'desenho' : painel === 'nevoa' || (painel === 'grade' && alinhando) ? 'area' : 'mover',
  )

  const FERRAMENTAS = [
    { painel: 'mapa', icone: 'mapa', nome: 'Mapa' },
    { painel: 'token', icone: 'token', nome: 'Token' },
    { painel: 'grade', icone: 'grade', nome: 'Grade' },
    { painel: 'nevoa', icone: 'nevoa', nome: 'Névoa' },
    { painel: 'desenho', icone: 'lapis', nome: 'Desenho' },
    { painel: 'regua', icone: 'regua', nome: 'Régua' },
  ] as const
  const visiveis = $derived(mestre ? FERRAMENTAS : FERRAMENTAS.filter((f) => f.painel === 'regua'))

  function abrir(p: typeof painel) {
    selecionado = null
    alinhando = false
    menu = false
    painel = painel === p ? null : p
  }

  async function tentar(titulo: string, acao: () => Promise<unknown>) {
    ocupado = true
    try {
      await acao()
    } catch (e) {
      console.error(e)
      avisar({ tipo: 'erro', titulo, texto: mensagemAmigavel(e) })
    } finally {
      ocupado = false
    }
  }

  function marcar(r: Retangulo) {
    controles?.marcar(r)
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(location.href)
      avisar({ tipo: 'info', titulo: 'Link copiado', texto: 'Quem abrir entra na mesa, sem precisar de conta.' })
    } catch {
      avisar({ tipo: 'erro', titulo: 'Não foi possível copiar', texto: 'Copie o endereço da página à mão.' })
    }
  }

  async function novoLink() {
    if (!(await confirmar('Gerar um link novo? O link antigo para de funcionar e quem está na mesa sai. O mapa e os tokens continuam.', { botao: 'Gerar link novo' }))) return
    await tentar('Não foi possível gerar o link', () => trocarLink!())
  }

  function tecla(e: KeyboardEvent) {
    const alvo = e.target as HTMLElement
    if (alvo.closest('dialog')) return
    if (mestre && selecionado && !alvo.closest('input, select, textarea')) {
      if (e.key === 'Delete') return controles?.removerSelecionado()
      if (e.key.toLowerCase() === 'd' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        return controles?.duplicarSelecionado()
      }
    }
    if (e.key !== 'Escape') return
    painel = null
    selecionado = null
    menu = false
  }
</script>

<svelte:window onkeydown={tecla} />

<Tabuleiro
  {sala}
  bind:this={tabuleiro}
  bind:selecionado
  {ferramenta}
  {cor}
  aoMarcar={marcar}
  aoDesenhar={(pontos, largura) => controles?.desenhar(pontos, largura)}
  aoMudarToken={mestre && !painel ? (id, tamanho) => controles?.mudarToken(id, tamanho) : undefined}
  aoMudarMapa={mestre && painel === 'mapa' ? (l, a) => controles?.mudarMapa(l, a) : undefined}
/>

<div class="barra esquerda">
  <a class="botao" href={voltar} aria-label="Sair da mesa" title="Sair da mesa"><Icone nome="voltar" /></a>
  {#if mestre}
    <button class="botao so-celular" onclick={() => (menu = !menu)} aria-expanded={menu} aria-label="Ferramentas"><Icone nome="menu" /></button>
  {/if}
  <div class="ferramentas" class:aberto={menu} class:do-mestre={!!mestre}>
    {#each visiveis as f (f.painel)}
      <button class="botao" onclick={() => abrir(f.painel)} aria-expanded={painel === f.painel} aria-label={f.nome} title={f.nome}>
        <Icone nome={f.icone} /><span>{f.nome}</span>
      </button>
    {/each}
  </div>
</div>

<div class="barra direita">
  <button class="botao" onclick={() => tabuleiro?.enquadrar()} aria-label="Ver o mapa inteiro" title="Ver o mapa inteiro"><Icone nome="enquadrar" /></button>
  <button class="botao" onclick={() => abrir('pessoas')} aria-expanded={painel === 'pessoas'} aria-label="Quem está na mesa" title="Quem está na mesa">
    <Icone nome="pessoas" />{sala.pessoas.length + 1}
  </button>
  {#if mestre}
    <button class="botao botao-primario" onclick={copiarLink} aria-label="Copiar link da mesa" title="Copiar link da mesa">
      <Icone nome="link" /><span>Copiar link</span>
    </button>
  {/if}
</div>

{#if mestre}
  <PainelMestre
    bind:this={controles}
    sala={mestre}
    painel={painel === 'pessoas' || painel === 'regua' ? null : painel}
    bind:selecionado
    bind:alinhando
    bind:cor
    centro={() => tabuleiro!.centro()}
    fechar={() => (painel = null)}
    {ocupado}
    {tentar}
  />
{/if}

{#if painel === 'pessoas'}
  <section class="painel cartao-mesa a-direita" aria-label="Quem está na mesa">
    <ul>
      <li>Mestre</li>
      {#each sala.pessoas as nome, i (i)}<li>{nome}</li>{/each}
    </ul>
    {#if trocarLink}
      <button onclick={novoLink} disabled={ocupado}>Gerar link novo</button>
    {/if}
  </section>
{/if}

{#if sala.rolagens.length}
  <ul class="rolagens" aria-live="polite" aria-label="Rolagens">
    {#each sala.rolagens as r (r.id)}
      <li class:critico={r.critico}><span>{r.nome}: {r.titulo}</span> <strong>{r.resultado}</strong></li>
    {/each}
  </ul>
{/if}

<style>
  .barra {
    position: absolute;
    z-index: 2;
    top: max(var(--space-3), env(safe-area-inset-top));
    display: flex;
    gap: var(--space-1);
    padding: var(--space-1);
    border: 1px solid var(--borda);
    border-radius: var(--raio-g);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .esquerda {
    left: var(--space-3);
  }
  .direita {
    right: var(--space-3);
  }
  .ferramentas {
    display: flex;
    gap: var(--space-1);
  }
  .botao {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-width: 40px;
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid transparent;
    border-radius: var(--raio);
    color: var(--texto);
    text-decoration: none;
    white-space: nowrap;
  }
  .botao:not(.botao-primario) {
    background: transparent;
  }
  .botao:not(.botao-primario):hover,
  .botao[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  .botao[aria-expanded='true'] {
    color: var(--destaque-forte);
  }
  .botao-primario {
    color: var(--bg);
  }
  .so-celular {
    display: none;
  }
  .a-direita {
    left: auto;
    right: var(--space-3);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    overflow-wrap: anywhere;
  }
  .rolagens {
    position: absolute;
    left: var(--space-3);
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    max-width: min(340px, calc(100vw - 2 * var(--space-3)));
    align-items: flex-start;
    pointer-events: none;
  }
  .rolagens li {
    padding: var(--space-2) var(--space-3);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
  }
  .rolagens span {
    color: var(--texto-suave);
  }
  .rolagens strong {
    font-size: var(--texto-g);
  }
  .rolagens .critico strong {
    color: var(--aviso);
  }
  @media (max-width: 1000px) {
    .barra > .botao span,
    .ferramentas:not(.aberto) .botao span {
      display: none;
    }
  }
  @media (max-width: 700px) {
    .barra {
      box-shadow: none;
    }
    .barra > .botao {
      padding: 0 var(--space-2);
    }
    .so-celular {
      display: inline-flex;
    }
    .ferramentas.do-mestre {
      display: none;
    }
    .ferramentas.do-mestre.aberto {
      position: absolute;
      top: calc(100% + var(--space-2));
      left: 0;
      display: flex;
      flex-direction: column;
      padding: var(--space-1);
      border: 1px solid var(--borda);
      border-radius: var(--raio-g);
      background: var(--bg-elevado);
      box-shadow: var(--sombra);
    }
    .ferramentas.aberto .botao {
      justify-content: flex-start;
      min-width: 150px;
    }
  }
</style>
