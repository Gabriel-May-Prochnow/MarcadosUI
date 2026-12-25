<script lang="ts" module>
  export type Painel = 'mapa' | 'token' | 'grade' | 'nevoa' | 'desenho'
</script>

<script lang="ts">
  // Controles do mestre: cenas e mapas, tokens, grade, névoa, desenho e o token selecionado.
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import type { ItemBiblioteca } from '../lib/mesa/armazenamentoMesa'
  import { gradePelaMarcacao, LIMITE_AREAS, LIMITE_DESENHOS, redimensionarMapa, TOKEN_MAX, TOKEN_MIN, type Retangulo } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import Icone from '../componentes/Icone.svelte'

  interface Props {
    sala: SalaMestre
    painel: Painel | null
    selecionado: string | null
    alinhando: boolean
    cor: string
    centro: () => { x: number; y: number }
    fechar: () => void
    ocupado: boolean
    tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>
  }
  let {
    sala,
    painel,
    selecionado = $bindable(),
    alinhando = $bindable(),
    cor = $bindable(),
    centro,
    fechar,
    ocupado,
    tentar,
  }: Props = $props()

  let modoNevoa = $state<'revelar' | 'cobrir'>('revelar')
  let quadradosMarcados = $state(3)
  let proporcao = $state(true)

  const token = $derived(painel ? undefined : sala.cena.tokens.find((t) => t.id === selecionado))
  const mapas = $derived(sala.biblioteca.filter((b) => b.tipo === 'mapa'))
  const figuras = $derived(sala.biblioteca.filter((b) => b.tipo === 'token'))
  const fichasFora = $derived(sala.fichas.filter((f) => !sala.cena.tokens.some((t) => t.fichaId === f.id)))
  const CORES = ['#e5484d', '#f5a524', '#46a758', '#3fa7d6', '#ffffff', '#0e1013']

  // As miniaturas só são lidas quando o painel abre.
  $effect(() => {
    const lista = painel === 'mapa' ? mapas : painel === 'token' ? figuras : []
    if (lista.length) sala.carregarImagens(lista.map((b) => b.hash))
  })

  /** Retângulo marcado no mapa: névoa ou alinhamento da grade. */
  export function marcar(r: Retangulo) {
    if (painel === 'nevoa') {
      if (sala.cena.nevoa.areas.length >= LIMITE_AREAS) {
        avisar({ tipo: 'erro', titulo: 'Névoa cheia', texto: 'Use "Cobrir tudo" para recomeçar.' })
        return
      }
      sala.alterar((c) => c.nevoa.areas.push({ modo: modoNevoa, ...r }))
    } else if (alinhando) {
      const grade = gradePelaMarcacao(r, quadradosMarcados)
      if (!grade) {
        avisar({ tipo: 'erro', titulo: 'Marcação pequena demais', texto: 'Aproxime o mapa e marque de novo.' })
        return
      }
      sala.alterar((c) => Object.assign(c.grade, grade, { visivel: true }))
      alinhando = false
    }
  }

  export function desenhar(pontos: number[], largura: number) {
    if (sala.cena.desenhos.length >= LIMITE_DESENHOS) {
      avisar({ tipo: 'erro', titulo: 'Muitos desenhos', texto: 'Apague alguns para continuar.' })
      return
    }
    sala.alterar((c) => c.desenhos.push({ id: gerarCodigo(12), cor, largura, pontos }))
  }

  export function mudarToken(id: string, tamanho: number) {
    const t = sala.cena.tokens.find((x) => x.id === id)
    if (t && t.tamanho !== tamanho) sala.alterar(() => (t.tamanho = tamanho))
  }

  export function mudarMapa(largura: number, altura: number) {
    sala.alterar((c) => redimensionarMapa(c, largura, altura))
  }

  export function removerSelecionado() {
    if (token) remover(token.id, token.nome)
  }

  export function duplicarSelecionado() {
    if (token) tentar('Não foi possível duplicar', async () => (selecionado = sala.duplicarToken(token.id)))
  }

  /** Lado do mapa digitado em quadrados; com a proporção mantida, o outro lado acompanha. */
  function ladoDoMapa(e: Event, lado: 'largura' | 'altura') {
    const mapa = sala.cena.mapa
    if (!mapa) return
    numero(e, 0.5, 2000, (n) => {
      const novo = n * sala.cena.grade.tamanho
      const f = novo / mapa[lado]
      if (proporcao) mudarMapa(mapa.largura * f, mapa.altura * f)
      else mudarMapa(lado === 'largura' ? novo : mapa.largura, lado === 'altura' ? novo : mapa.altura)
    })
  }
  const arredondar = (n: number, casas = 2) => Number(n.toFixed(casas))

  function arquivos(e: Event): File[] {
    const campo = e.currentTarget as HTMLInputElement
    const lista = [...(campo.files ?? [])]
    campo.value = ''
    return lista
  }
  const nomeDoArquivo = (f: File) => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')

  function novoMapa(e: Event) {
    const lista = arquivos(e)
    tentar('Não foi possível usar este mapa', async () => {
      let ultimo: ItemBiblioteca | undefined
      for (const f of lista) ultimo = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'mapa')
      if (ultimo) await sala.usarMapa(ultimo)
    })
  }

  function novasFiguras(e: Event) {
    const lista = arquivos(e)
    fechar()
    tentar('Não foi possível adicionar o token', async () => {
      const c = centro()
      for (const [i, f] of lista.entries()) {
        const item = await sala.guardarNaBiblioteca(f, nomeDoArquivo(f), 'token')
        await sala.adicionarToken({ nome: nomeDoArquivo(f), imagem: item.hash }, c.x + i * sala.cena.grade.tamanho, c.y)
      }
    })
  }

  /** Põe o token no meio da tela e fecha o painel, para já poder arrastar. */
  function por(acao: (x: number, y: number) => Promise<unknown>) {
    fechar()
    const c = centro()
    tentar('Não foi possível adicionar o token', () => acao(c.x, c.y))
  }

  async function tokenSemImagem() {
    fechar()
    const nome = (await perguntar('Nome do token', '', { botao: 'Adicionar' }))?.trim()
    if (nome) por((x, y) => sala.adicionarToken({ nome }, x, y))
  }

  async function novaCena() {
    const nome = (await perguntar('Nome da cena', `Cena ${sala.cenas.length + 1}`, { botao: 'Criar' }))?.trim()
    if (nome) tentar('Não foi possível criar a cena', () => sala.criarCena(nome))
  }

  async function renomearCena() {
    const atual = sala.cenas.find((c) => c.id === sala.cenaId)
    const nome = (await perguntar('Novo nome da cena', atual?.nome))?.trim()
    if (nome && atual) tentar('Não foi possível renomear', () => sala.renomearCena(atual.id, nome))
  }

  async function apagarCena() {
    const atual = sala.cenas.find((c) => c.id === sala.cenaId)
    if (!atual || !(await confirmar(`Apagar a cena "${atual.nome}"? O mapa e as figuras continuam na biblioteca.`, { botao: 'Apagar', perigo: true }))) return
    tentar('Não foi possível apagar a cena', () => sala.apagarCena(atual.id))
  }

  async function apagarItem(item: ItemBiblioteca) {
    if (!(await confirmar(`Apagar "${item.nome}" da biblioteca deste aparelho?`, { botao: 'Apagar', perigo: true }))) return
    tentar('Não foi possível apagar', () => sala.apagarDaBiblioteca(item.hash))
  }

  function baixarCopia() {
    tentar('Não foi possível baixar a cópia', async () => {
      const url = URL.createObjectURL(await sala.copiaDeSeguranca())
      const a = document.createElement('a')
      a.href = url
      a.download = `mesa-${new Date().toISOString().slice(0, 10)}.mesa`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    })
  }

  function abrirCopia(e: Event) {
    const [f] = arquivos(e)
    if (f)
      tentar('Não foi possível abrir a cópia', async () => {
        const n = await sala.abrirCopia(f)
        avisar({ tipo: 'info', titulo: 'Cópia aberta', texto: `${n} ${n === 1 ? 'cena acrescentada' : 'cenas acrescentadas'}. As que já estavam aqui continuam.` })
      })
  }

  async function remover(id: string, nome: string) {
    if (!(await confirmar(`Remover ${nome || 'este token'} da mesa?`, { botao: 'Remover', perigo: true }))) return
    selecionado = null
    sala.removerToken(id)
  }

  function numero(e: Event, min: number, max: number, usar: (n: number) => void) {
    const n = (e.currentTarget as HTMLInputElement).valueAsNumber
    if (Number.isFinite(n) && n >= min && n <= max) usar(n)
  }
  const inteiro = (e: Event, min: number, max: number, usar: (n: number) => void) => numero(e, min, max, (n) => usar(Math.trunc(n)))
</script>

{#snippet biblioteca(itens: ItemBiblioteca[], usar: (i: ItemBiblioteca) => void)}
  <ul class="biblioteca">
    {#each itens as item (item.hash)}
      <li>
        <button class="miniatura" onclick={() => usar(item)} disabled={ocupado} title={item.nome} aria-label="Usar {item.nome}">
          {#if sala.imagens[item.hash]}<img src={sala.imagens[item.hash]} alt="" />{/if}
        </button>
        <span>{item.nome}</span>
        <button class="botao-icone" onclick={() => apagarItem(item)} disabled={ocupado} aria-label="Apagar {item.nome}" title="Apagar da biblioteca">
          <Icone nome="lixeira" tamanho={14} />
        </button>
      </li>
    {/each}
  </ul>
{/snippet}

{#if token}
  <section class="painel cartao-mesa" aria-label="Token selecionado">
    <label>
      Nome
      <input
        value={token.nome}
        maxlength="60"
        oninput={(e) => {
          const nome = e.currentTarget.value
          sala.alterar(() => (token.nome = nome))
        }}
      />
    </label>
    <label>
      Tamanho, em quadrados
      <input
        type="number"
        min={TOKEN_MIN}
        max={TOKEN_MAX}
        step="any"
        value={token.tamanho}
        oninput={(e) => numero(e, TOKEN_MIN, TOKEN_MAX, (n) => sala.alterar(() => (token.tamanho = n)))}
      />
    </label>
    <label>
      Opacidade: {Math.round(token.opacidade * 100)}%
      <input type="range" min="0.1" max="1" step="0.05" value={token.opacidade} oninput={(e) => numero(e, 0.1, 1, (n) => sala.alterar(() => (token.opacidade = n)))} />
    </label>
    {#if token.imagem}
      <label class="opcao">
        <input
          type="checkbox"
          checked={token.formato === 'livre'}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar(() => (token.formato = v ? 'livre' : 'circulo'))
          }}
        /> Fundo transparente, sem círculo
      </label>
    {/if}
    {#if token.pv}
      <div class="linha">
        <label>
          PV
          <input
            type="number"
            value={token.pv.atual}
            readonly={!!token.fichaId}
            oninput={(e) => inteiro(e, -9999, 9999, (n) => sala.alterar(() => (token.pv!.atual = n)))}
          />
        </label>
        <label>
          Máximo
          <input
            type="number"
            min="1"
            value={token.pv.max}
            readonly={!!token.fichaId}
            oninput={(e) => inteiro(e, 1, 9999, (n) => sala.alterar(() => (token.pv!.max = n)))}
          />
        </label>
      </div>
      {#if token.fichaId}<p class="fraco">Os PV acompanham a ficha.</p>{/if}
      {#if sala.mostrarPv}
        <label class="opcao">
          <input
            type="checkbox"
            checked={token.pvVisivel}
            onchange={(e) => {
              const v = e.currentTarget.checked
              sala.alterar(() => (token.pvVisivel = v))
            }}
          /> Jogadores veem estes PV
        </label>
      {:else}
        <p class="fraco">Só você vê os PV. Para mostrar aos jogadores, use o botão Token.</p>
      {/if}
    {:else}
      <button onclick={() => sala.alterar(() => (token.pv = { atual: 10, max: 10 }))}>Adicionar PV</button>
    {/if}
    <label class="opcao">
      <input
        type="checkbox"
        checked={token.jogadorMove}
        onchange={(e) => {
          const v = e.currentTarget.checked
          sala.alterar(() => (token.jogadorMove = v))
        }}
      /> Jogadores podem mover
    </label>
    <label class="opcao">
      <input
        type="checkbox"
        checked={token.oculto}
        onchange={(e) => {
          const v = e.currentTarget.checked
          sala.alterar(() => (token.oculto = v))
        }}
      /> Escondido dos jogadores
    </label>
    <div class="linha">
      <button onclick={duplicarSelecionado}><Icone nome="copiar" tamanho={14} /> Duplicar</button>
      <button class="botao-perigo" onclick={removerSelecionado}><Icone nome="lixeira" tamanho={14} /> Remover</button>
    </div>
  </section>
{:else if painel === 'mapa'}
  <section class="painel cartao-mesa largo" aria-label="Mapa">
    <label>
      Cena
      <select
        value={sala.cenaId}
        disabled={ocupado}
        onchange={(e) => {
          const id = e.currentTarget.value
          tentar('Não foi possível trocar de cena', () => sala.trocarCena(id))
        }}
      >
        {#each sala.cenas as c (c.id)}<option value={c.id}>{c.nome}</option>{/each}
      </select>
    </label>
    <div class="linha">
      <button onclick={novaCena} disabled={ocupado}>Nova</button>
      <button onclick={renomearCena} disabled={ocupado}>Renomear</button>
      <button class="botao-perigo" onclick={apagarCena} disabled={ocupado || sala.cenas.length < 2}>Apagar</button>
    </div>
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> Abrir imagem do mapa
      <input class="sr-only" type="file" accept="image/*" multiple onchange={novoMapa} disabled={ocupado} aria-label="Escolher a imagem do mapa" />
    </label>
    {#if mapas.length}{@render biblioteca(mapas, (i) => tentar('Não foi possível usar este mapa', () => sala.usarMapa(i)))}{/if}
    {#if sala.cena.mapa}
      {@const mapa = sala.cena.mapa}
      {@const lado = sala.cena.grade.tamanho}
      <div class="linha">
        <label>
          Largura
          <input type="number" min="0.5" step="any" value={arredondar(mapa.largura / lado)} onchange={(e) => ladoDoMapa(e, 'largura')} />
        </label>
        <label>
          Altura
          <input type="number" min="0.5" step="any" value={arredondar(mapa.altura / lado)} onchange={(e) => ladoDoMapa(e, 'altura')} />
        </label>
      </div>
      <p class="fraco">Em quadrados. Também dá para puxar o canto do mapa.</p>
      <label class="opcao"><input type="checkbox" bind:checked={proporcao} /> Manter a proporção</label>
    {/if}
    <details>
      <summary>Cópia de segurança</summary>
      <p class="fraco">Os mapas e tokens ficam só neste aparelho. A cópia leva tudo para outro.</p>
      <div class="linha">
        <button onclick={baixarCopia} disabled={ocupado}><Icone nome="baixar" tamanho={14} /> Baixar</button>
        <label class="arquivo">
          <Icone nome="subir" tamanho={14} /> Abrir
          <input class="sr-only" type="file" accept=".mesa" onchange={abrirCopia} disabled={ocupado} aria-label="Abrir cópia da mesa" />
        </label>
      </div>
    </details>
  </section>
{:else if painel === 'token'}
  <section class="painel cartao-mesa largo" aria-label="Adicionar token">
    <label class="arquivo botao-primario">
      <Icone nome="subir" tamanho={16} /> Abrir imagem
      <input class="sr-only" type="file" accept="image/*" multiple onchange={novasFiguras} disabled={ocupado} aria-label="Escolher imagens de tokens" />
    </label>
    <button onclick={tokenSemImagem}>Só com nome</button>
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.mostrarPv}
        onchange={(e) => {
          const v = e.currentTarget.checked
          tentar('Não foi possível guardar a escolha', () => sala.mudarMostrarPv(v))
        }}
      /> Jogadores veem os PV dos tokens
    </label>
    {#if fichasFora.length}
      <h3>Fichas da campanha</h3>
      {#each fichasFora as f (f.id)}
        <button class="ficha" onclick={() => por((x, y) => sala.adicionarFicha(f, x, y))} disabled={ocupado}>
          <span>{f.nome}</span> <small>{f.pv.atual}/{f.pv.max} PV</small>
        </button>
      {/each}
    {/if}
    {#if figuras.length}
      <h3>Já usados</h3>
      {@render biblioteca(figuras, (i) => por((x, y) => sala.adicionarToken({ nome: i.nome, imagem: i.hash }, x, y)))}
    {/if}
  </section>
{:else if painel === 'grade'}
  <section class="painel cartao-mesa" aria-label="Grade">
    {#if alinhando}
      <p>Arraste no mapa em volta de {quadradosMarcados} × {quadradosMarcados} quadrados desenhados nele.</p>
      <label>
        Quantos quadrados de lado
        <input type="number" min="1" max="50" value={quadradosMarcados} oninput={(e) => inteiro(e, 1, 50, (n) => (quadradosMarcados = n))} />
      </label>
      <button onclick={() => (alinhando = false)}>Cancelar</button>
    {:else}
      <label class="opcao">
        <input
          type="checkbox"
          checked={sala.cena.grade.visivel}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar((c) => (c.grade.visivel = v))
          }}
        /> Mostrar a grade
      </label>
      <label>
        Opacidade da grade: {Math.round(sala.cena.grade.opacidade * 100)}%
        <input
          type="range"
          min="0.05"
          max="1"
          step="0.05"
          value={sala.cena.grade.opacidade}
          disabled={!sala.cena.grade.visivel}
          oninput={(e) => numero(e, 0.05, 1, (n) => sala.alterar((c) => (c.grade.opacidade = n)))}
        />
      </label>
      <label class="opcao">
        <input
          type="checkbox"
          checked={sala.cena.grade.encaixar}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar((c) => (c.grade.encaixar = v))
          }}
        /> Encaixar os tokens na grade
      </label>
      <p class="fraco">Segure Shift ao arrastar para fazer o contrário só naquela vez.</p>
      <label>
        Metros por quadrado
        <input
          type="number"
          min="0.01"
          step="any"
          value={sala.cena.grade.metros}
          oninput={(e) => numero(e, 0.01, 100_000, (n) => sala.alterar((c) => (c.grade.metros = n)))}
        />
      </label>
      <label>
        Tamanho do quadrado, em pixels
        <input
          type="number"
          min="10"
          max="1000"
          step="any"
          value={Math.round(sala.cena.grade.tamanho * 100) / 100}
          oninput={(e) => numero(e, 10, 1000, (n) => sala.alterar((c) => (c.grade.tamanho = n)))}
        />
      </label>
      <button onclick={() => (alinhando = true)}>Alinhar com o mapa</button>
    {/if}
  </section>
{:else if painel === 'nevoa'}
  <section class="painel cartao-mesa" aria-label="Névoa">
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.cena.nevoa.ligada}
        onchange={(e) => {
          const v = e.currentTarget.checked
          sala.alterar((c) => (c.nevoa.ligada = v))
        }}
      /> Cobrir o mapa com névoa
    </label>
    {#if sala.cena.nevoa.ligada}
      <p class="fraco">Arraste no mapa para {modoNevoa === 'revelar' ? 'revelar' : 'cobrir'} uma área.</p>
      <div class="linha">
        <button aria-pressed={modoNevoa === 'revelar'} onclick={() => (modoNevoa = 'revelar')}>Revelar</button>
        <button aria-pressed={modoNevoa === 'cobrir'} onclick={() => (modoNevoa = 'cobrir')}>Cobrir</button>
      </div>
      <button onclick={() => sala.alterar((c) => c.nevoa.areas.pop())} disabled={!sala.cena.nevoa.areas.length}>Desfazer</button>
      <button onclick={() => sala.alterar((c) => (c.nevoa.areas = []))} disabled={!sala.cena.nevoa.areas.length}>Cobrir tudo</button>
    {/if}
  </section>
{:else if painel === 'desenho'}
  <section class="painel cartao-mesa" aria-label="Desenho">
    <div class="cores">
      {#each CORES as c, i (c)}
        <button class="cor" style:background={c} aria-pressed={cor === c} aria-label="Cor {i + 1}" onclick={() => (cor = c)}></button>
      {/each}
    </div>
    <div class="linha">
      <button onclick={() => sala.alterar((c) => c.desenhos.pop())} disabled={!sala.cena.desenhos.length}>Desfazer</button>
      <button onclick={() => sala.alterar((c) => (c.desenhos = []))} disabled={!sala.cena.desenhos.length}>Apagar tudo</button>
    </div>
  </section>
{/if}

<style>
  :global(.cartao-mesa) {
    position: absolute;
    z-index: 1;
    top: calc(max(var(--space-3), env(safe-area-inset-top)) + 62px);
    left: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 240px;
    max-height: calc(100% - 62px - 2 * var(--space-3));
    padding: var(--space-3);
    overflow-y: auto;
    box-shadow: var(--sombra);
  }
  .largo {
    width: 280px;
  }
  label:not(.opcao, .arquivo) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    color: var(--texto-suave);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .linha {
    display: flex;
    gap: var(--space-2);
  }
  .linha > * {
    flex: 1;
  }
  .linha input {
    width: 100%;
  }
  .arquivo {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 1px;
  }
  .fraco,
  summary {
    color: var(--texto-suave);
  }
  summary {
    cursor: pointer;
  }
  details[open] summary,
  details .fraco {
    margin-bottom: var(--space-2);
  }
  h3 {
    font-size: var(--texto-p);
    color: var(--texto-suave);
  }
  .ficha {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
    text-align: left;
  }
  .biblioteca {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .biblioteca li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .biblioteca span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .miniatura {
    flex: none;
    width: 56px;
    height: 42px;
    padding: 0;
    overflow: hidden;
  }
  .miniatura img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .cores {
    display: flex;
    justify-content: space-between;
  }
  .cor {
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
  }
  .cor[aria-pressed='true'] {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  @media (max-width: 700px) {
    /* No celular o painel fica embaixo, para o mapa continuar à vista. */
    :global(.cartao-mesa) {
      top: auto !important;
      bottom: max(var(--space-3), env(safe-area-inset-bottom));
      left: var(--space-3) !important;
      right: var(--space-3) !important;
      width: auto !important;
      max-height: 45%;
      gap: var(--space-2);
    }
  }
</style>
