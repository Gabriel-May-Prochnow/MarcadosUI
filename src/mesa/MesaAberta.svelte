<script lang="ts">
  // A tela da mesa: o mapa ocupa tudo e os botões flutuam por cima. No celular ficam só os ícones.
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import type { Sala, SalaMestre } from '../lib/mesa/sala.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import Icone from '../componentes/Icone.svelte'
  import Tabuleiro from './Tabuleiro.svelte'

  let {
    sala,
    voltar,
    mestre = null,
    trocarLink,
  }: { sala: Sala; voltar: string; mestre?: SalaMestre | null; trocarLink?: () => Promise<void> } = $props()

  let tabuleiro: Tabuleiro
  let selecionado = $state<string | null>(null)
  let painel = $state<'token' | 'grade' | 'pessoas' | null>(null)
  let ocupado = $state(false)

  const token = $derived(mestre ? sala.cena.tokens.find((t) => t.id === selecionado) : undefined)

  const abrir = (p: typeof painel) => {
    selecionado = null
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

  function arquivos(e: Event): File[] {
    const campo = e.currentTarget as HTMLInputElement
    const lista = [...(campo.files ?? [])]
    campo.value = ''
    return lista
  }

  function escolherMapa(e: Event) {
    const [arquivo] = arquivos(e)
    if (arquivo) tentar('Não foi possível usar este mapa', () => mestre!.usarMapa(arquivo))
  }

  function escolherTokens(e: Event) {
    const lista = arquivos(e)
    painel = null
    tentar('Não foi possível adicionar o token', async () => {
      const c = tabuleiro.centro()
      for (const [i, arquivo] of lista.entries()) {
        const nome = arquivo.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
        await mestre!.adicionarToken(nome, c.x + i * sala.cena.grade.tamanho, c.y, arquivo)
      }
    })
  }

  async function tokenSemImagem() {
    painel = null
    const nome = (await perguntar('Nome do token', ''))?.trim()
    if (!nome) return
    const c = tabuleiro.centro()
    tentar('Não foi possível adicionar o token', () => mestre!.adicionarToken(nome, c.x, c.y))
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

  async function remover(id: string, nome: string) {
    if (!(await confirmar(`Remover ${nome || 'este token'} da mesa?`, { botao: 'Remover', perigo: true }))) return
    selecionado = null
    mestre!.removerToken(id)
  }

  function mudarNumero(e: Event, min: number, max: number, usar: (n: number) => void) {
    const n = (e.currentTarget as HTMLInputElement).valueAsNumber
    if (Number.isFinite(n) && n >= min && n <= max) usar(n)
  }
</script>

<Tabuleiro {sala} bind:this={tabuleiro} bind:selecionado />

<div class="barra esquerda">
  <a class="botao" href={voltar} aria-label="Sair da mesa" title="Sair da mesa"><Icone nome="voltar" /></a>
  {#if mestre}
    <label class="botao" class:ocupado title="Escolher a imagem do mapa">
      <Icone nome="mapa" /><span>Mapa</span>
      <input class="sr-only" type="file" accept="image/*" onchange={escolherMapa} disabled={ocupado} aria-label="Escolher a imagem do mapa" />
    </label>
    <button class="botao" onclick={() => abrir('token')} aria-expanded={painel === 'token'} aria-label="Adicionar token" title="Adicionar token">
      <Icone nome="token" /><span>Token</span>
    </button>
    <button class="botao" onclick={() => abrir('grade')} aria-expanded={painel === 'grade'} aria-label="Grade" title="Grade">
      <Icone nome="grade" /><span>Grade</span>
    </button>
  {/if}
</div>

<div class="barra direita">
  <button class="botao" onclick={() => tabuleiro.enquadrar()} aria-label="Ver o mapa inteiro" title="Ver o mapa inteiro"><Icone nome="enquadrar" /></button>
  <button class="botao" onclick={() => abrir('pessoas')} aria-expanded={painel === 'pessoas'} aria-label="Quem está na mesa" title="Quem está na mesa">
    <Icone nome="pessoas" />{sala.pessoas.length + 1}
  </button>
  {#if mestre}
    <button class="botao botao-primario" onclick={copiarLink} aria-label="Copiar link da mesa" title="Copiar link da mesa">
      <Icone nome="link" /><span>Copiar link</span>
    </button>
  {/if}
</div>

{#if token}
  <section class="painel cartao a-esquerda" aria-label="Token selecionado">
    <label>
      Nome
      <input
        value={token.nome}
        maxlength="60"
        oninput={(e) => {
          const nome = e.currentTarget.value
          mestre!.alterar(() => (token.nome = nome))
        }}
      />
    </label>
    <label>
      Tamanho, em quadrados
      <input
        type="number"
        min="0.5"
        max="10"
        step="0.5"
        value={token.tamanho}
        oninput={(e) => mudarNumero(e, 0.5, 10, (n) => mestre!.alterar(() => (token.tamanho = n)))}
      />
    </label>
    <label class="opcao">
      <input
        type="checkbox"
        checked={token.jogadorMove}
        onchange={(e) => {
          const pode = e.currentTarget.checked
          mestre!.alterar(() => (token.jogadorMove = pode))
        }}
      />
      Jogadores podem mover
    </label>
    <button class="botao-perigo" onclick={() => remover(token.id, token.nome)}><Icone nome="lixeira" tamanho={14} /> Remover</button>
  </section>
{:else if painel === 'token'}
  <section class="painel cartao a-esquerda" aria-label="Adicionar token">
    <label class="botao">
      <Icone nome="subir" tamanho={16} /> Com imagem
      <input class="sr-only" type="file" accept="image/*" multiple onchange={escolherTokens} disabled={ocupado} aria-label="Escolher imagens de tokens" />
    </label>
    <button class="botao" onclick={tokenSemImagem}><Icone nome="lapis" tamanho={16} /> Só com nome</button>
  </section>
{:else if painel === 'grade' && mestre}
  <section class="painel cartao a-esquerda" aria-label="Grade">
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.cena.grade.visivel}
        onchange={(e) => {
          const v = e.currentTarget.checked
          mestre.alterar((c) => (c.grade.visivel = v))
        }}
      /> Mostrar a grade
    </label>
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.cena.grade.encaixar}
        onchange={(e) => {
          const v = e.currentTarget.checked
          mestre.alterar((c) => (c.grade.encaixar = v))
        }}
      /> Encaixar os tokens na grade
    </label>
    <label>
      Tamanho do quadrado, em pixels
      <input
        type="number"
        min="10"
        max="1000"
        value={sala.cena.grade.tamanho}
        oninput={(e) => mudarNumero(e, 10, 1000, (n) => mestre.alterar((c) => (c.grade.tamanho = n)))}
      />
    </label>
  </section>
{:else if painel === 'pessoas'}
  <section class="painel cartao a-direita" aria-label="Quem está na mesa">
    <ul>
      <li>Mestre</li>
      {#each sala.pessoas as nome, i (i)}<li>{nome}</li>{/each}
    </ul>
    {#if trocarLink}
      <button onclick={novoLink} disabled={ocupado}>Gerar link novo</button>
    {/if}
  </section>
{/if}

<style>
  .barra {
    position: absolute;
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
    cursor: pointer;
    white-space: nowrap;
  }
  .botao:not(.botao-primario) {
    background: transparent;
  }
  .botao:not(.botao-primario):hover,
  .botao[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  .botao:focus-within {
    outline: 2px solid var(--destaque);
  }
  .botao-primario {
    color: var(--bg);
  }
  .ocupado {
    opacity: 0.5;
  }
  .cartao {
    position: absolute;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 240px;
    padding: var(--space-3);
    box-shadow: var(--sombra);
  }
  .a-esquerda {
    left: var(--space-3);
  }
  .a-direita {
    right: var(--space-3);
  }
  .cartao label:not(.opcao, .botao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .cartao .botao {
    justify-content: flex-start;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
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
  @media (max-width: 700px) {
    .barra {
      box-shadow: none;
    }
    .botao span {
      display: none;
    }
    .barra .botao {
      padding: 0 var(--space-2);
      min-width: 38px;
    }
  }
</style>
