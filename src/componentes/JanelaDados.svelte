<script lang="ts">
  // Escolha dos dados 3D: ligar ou não, som, aparência pronta ou cores próprias, e uma jogada de teste.
  import type { Retratista } from '../lib/dados3d/palco3d'
  import { FALHAS, VITORIAS, type Critico, type Falha, type Lance, type Vitoria } from '../lib/dados3d/criticos'
  import { ACABAMENTOS, LIMITE_SALVOS, PELES, peleDoTema, SOM_DO_LANCE, TIMBRES, type Escolha, type Pele, type Timbre } from '../lib/dados3d/peles'
  import { abrirFoto } from '../lib/dados3d/arquivos'
  import { AJUSTE_PADRAO, type Ajuste } from '../lib/dados3d/recorte'
  import { rolarDado } from '../lib/dados'
  import { dados3d } from '../lib/dados3d.svelte'
  import { confirmar, perguntar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { tema } from '../lib/tema.svelte'
  import { nomeTema } from '../lib/temas'
  import Icone from './Icone.svelte'
  import Modal from './Modal.svelte'
  import RecorteDado from './RecorteDado.svelte'
  import SomProprio from './SomProprio.svelte'

  interface Opcao {
    chave: Escolha
    nome: string
    pele: Pele
  }
  const ehMetal = (o: Opcao) => o.pele.acabamento === 'metal'
  const grupos = $derived<{ nome: string; opcoes: Opcao[] }[]>([
    ...(dados3d.salvos.length ? [{ nome: 'Salvos por você', opcoes: dados3d.salvos.map((d) => ({ chave: d.id, nome: d.nome, pele: d.pele })) }] : []),
    { nome: dados3d.salvos.length ? 'Prontos' : '', opcoes: [{ chave: 'tema', nome: 'Igual ao tema', pele: peleDoTema(tema.atual) }, { chave: 'minha', nome: 'Personalizado', pele: dados3d.minha }, ...PELES.filter((o) => !ehMetal(o))] },
    { nome: 'De metal', opcoes: PELES.filter(ehMetal) },
  ])
  const opcoes = $derived(grupos.flatMap((g) => g.opcoes))
  const nome = $derived(dados3d.escolha === 'tema' ? `Igual ao tema (${nomeTema(tema.atual)})` : opcoes.find((o) => o.chave === dados3d.escolha)!.nome)
  const CORES = [
    { campo: 'corpo', nome: 'Dado' },
    { campo: 'veio', nome: 'Detalhe' },
    { campo: 'numero', nome: 'Número' },
  ] as const

  const aberta = $derived(dados3d.escolhendo && dados3d.ligado)
  let retratista = $state.raw<Retratista | null>(null)
  let falhou = $state(false)
  let experimentando = $state(false)

  // As figuras só são feitas com a janela aberta; fechada, a placa de vídeo fica livre.
  $effect(() => {
    if (!aberta) return
    let [saiu, meu] = [false, null as Retratista | null]
    falhou = false
    import('../lib/dados3d/palco3d')
      .then((p) => p.Retratista.abrir())
      .then((r) => {
        meu = r
        if (saiu) r.fechar()
        else retratista = r
      })
      .catch((e) => {
        console.warn('Dados 3D indisponíveis', e)
        falhou = !saiu
      })
    return () => {
      saiu = true
      meu?.fechar()
      retratista = null
    }
  })

  /** Muda quando imagens próprias acabam de abrir, para os retratos saírem com elas. */
  let abertas = $state(0)
  $effect(() => {
    const [r, peles] = [retratista, $state.snapshot([dados3d.minha, dados3d.pele, ...dados3d.salvos.map((d) => d.pele)])]
    if (r) dados3d.lerMeus(true).then(() => Promise.all(peles.map((p) => r.abrirFiguras(p, dados3d.arquivo)))).then(() => abertas++)
  })

  function retrato(tela: HTMLCanvasElement, pele: () => Pele) {
    $effect(() => {
      void abertas
      retratista?.retratar(tela, pele())
    })
  }

  /** Número de frente no dado grande: o que a pessoa acabou de mudar. */
  let frente = $state(20)

  function balancando(tela: HTMLCanvasElement) {
    $effect(() => {
      const r = retratista
      if (!r) return
      const pele = $state.snapshot(dados3d.pele)
      const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
      let quadro = 0
      const pintar = (agora: number) => {
        r.retratar(tela, pele, agora / 1000, frente)
        if (!parado) quadro = requestAnimationFrame(pintar)
      }
      quadro = requestAnimationFrame(pintar)
      return () => cancelAnimationFrame(quadro)
    })
  }

  const IMAGENS = [
    { onde: 'imagem', nome: 'No dado', numero: 20 },
    { onde: 'um', nome: 'No lugar do 1', numero: 1 },
    { onde: 'vinte', nome: 'No lugar do 20', numero: 20 },
  ] as const
  type Onde = (typeof IMAGENS)[number]['onde']
  const idDa = (onde: Onde) => (onde === 'imagem' ? dados3d.pele.imagem?.id : dados3d.pele[onde])

  function miniatura(img: HTMLImageElement, id: string) {
    let url = ''
    const mostrar = (id: string) => {
      URL.revokeObjectURL(url)
      dados3d.lerMeus().then(() => {
        const bytes = dados3d.arquivo(id)
        if (bytes) img.src = url = URL.createObjectURL(new Blob([bytes]))
      })
    }
    mostrar(id)
    return { update: mostrar, destroy: () => URL.revokeObjectURL(url) }
  }

  let abrindoImagem = $state(false)
  /** Foto que está sendo recortada: o dado só muda quando a pessoa confirma. */
  let recorte = $state.raw<{ foto: HTMLCanvasElement; ajuste: Ajuste } | null>(null)
  const naoDeu = (erro: unknown) => avisar({ tipo: 'erro', titulo: 'Não foi possível usar esta imagem', texto: erro instanceof Error ? erro.message : undefined })
  async function ajustar() {
    try {
      recorte = await dados3d.recorteEmUso()
      if (!recorte) throw new Error('Ela não está mais neste aparelho. Escolha a imagem de novo.')
    } catch (erro) {
      naoDeu(erro)
    }
  }
  async function escolherImagem(e: Event & { currentTarget: HTMLInputElement }, onde: Onde, numero: number) {
    const campo = e.currentTarget
    const arquivo = campo.files?.[0]
    if (!arquivo) return
    abrindoImagem = true
    try {
      if (onde === 'imagem') recorte = { foto: await abrirFoto(arquivo), ajuste: AJUSTE_PADRAO }
      else {
        await dados3d.usarSimbolo(onde, arquivo)
        frente = numero
      }
    } catch (erro) {
      naoDeu(erro)
    } finally {
      abrindoImagem = false
      campo.value = ''
    }
  }

  const LANCES: { lance: Lance; nome: string; valor: number; animacao?: { critico: Critico; opcoes: readonly { chave: string; nome: string }[] } }[] = [
    { lance: 'vitoria', nome: 'Sucesso crítico (20)', valor: 20, animacao: { critico: 'vitoria', opcoes: VITORIAS } },
    { lance: 'critico', nome: 'Crítico da arma (menos de 20)', valor: 18 },
    { lance: 'falha', nome: 'Falha crítica (1)', valor: 1, animacao: { critico: 'falha', opcoes: FALHAS } },
  ]
  const nomeDaAnimacao = (c: Critico) => [...VITORIAS, ...FALHAS].find((o) => o.chave === dados3d.animacaoDoDado(c))!.nome
  /** Um d20 com este valor, só para ver a animação. */
  function verLance(value: number) {
    experimentando = true
    dados3d.jogar([{ value, sides: 20, kept: true }], dados3d.pele, value > 1, () => (experimentando = false))
  }
  function trocarAnimacao(c: Critico, escolha: string, valor: number) {
    dados3d.trocar(c, (escolha || undefined) as (Vitoria & Falha) | undefined)
    if (escolha !== 'nenhuma') verLance(valor)
  }

  async function salvar() {
    const nome = await perguntar('Ele fica guardado neste aparelho, com as cores, as imagens, os sons e as animações.', dados3d.salvo ? `${dados3d.salvo.nome} 2` : '', { titulo: 'Salvar dado' })
    if (nome) dados3d.salvarDado(nome)
  }
  async function renomear() {
    const nome = await perguntar('Nome do dado', dados3d.salvo?.nome)
    if (nome) dados3d.renomearDado(nome)
  }
  async function apagar() {
    if (await confirmar(`Apagar o dado "${dados3d.salvo?.nome}"? As imagens e os sons que só ele usa saem deste aparelho.`, { botao: 'Apagar', perigo: true })) dados3d.apagarDado()
  }

  /** Só para ver: não vai para o log nem para a mesa. */
  function experimentar() {
    experimentando = true
    const dados = [20, 20, 12, 8, 6, 4].map((sides) => ({ value: rolarDado(sides), sides, kept: true }))
    dados3d.jogar(dados, dados3d.pele, false, () => (experimentando = false))
  }
</script>

<Modal aberto={dados3d.escolhendo} titulo="Meus dados" onfechar={() => (dados3d.escolhendo = false)} largura="720px">
  <label class="ligar">
    <input type="checkbox" checked={dados3d.ligado} onchange={(e) => dados3d.ligar(e.currentTarget.checked)} />
    <span><strong>Jogar dados 3D</strong><small>Desligado, o resultado aparece na hora e nada dos dados é baixado. Vale só para este aparelho.</small></span>
  </label>

  <div class="ligar som">
    <label>
      <input type="checkbox" checked={dados3d.som} onchange={(e) => dados3d.ligarSom(e.currentTarget.checked)} />
      <span><strong>Som dos dados</strong><small>Toca com os dados 3D ligados ou não. Cada tipo de dado tem o seu.</small></span>
    </label>
    {#if dados3d.som}<input type="range" min="0.05" max="1" step="0.05" value={dados3d.volume} oninput={(e) => dados3d.mudarVolume(e.currentTarget.valueAsNumber)} onchange={() => dados3d.ouvir()} aria-label="Volume dos dados" title="Volume dos dados" />{/if}
  </div>
  {#if dados3d.som}
    <div class="meu-som">
      {#if dados3d.pele.som}
        {@const { uma } = dados3d.pele.som}
        <div class="acabamentos" role="radiogroup" aria-label="Quando o som toca">
          <button role="radio" aria-checked={!uma} onclick={() => dados3d.tocarUmaVez(false)}>A cada batida</button>
          <button role="radio" aria-checked={uma} onclick={() => dados3d.tocarUmaVez(true)}>Uma vez por jogada</button>
        </div>
      {:else}
        <div class="animacoes">
          <div>
            <label for="timbre">Som deste dado</label>
            <select id="timbre" value={dados3d.trocado('timbre') ?? ''} onchange={(e) => (dados3d.trocar('timbre', (e.currentTarget.value || undefined) as Timbre | undefined), dados3d.ouvir())}>
              <option value="">O de sempre ({TIMBRES.find((t) => t.chave === dados3d.timbreDoDado())!.nome})</option>
              {#each TIMBRES as t (t.chave)}<option value={t.chave}>{t.nome}</option>{/each}
            </select>
            <button onclick={() => dados3d.ouvir()} aria-label="Ouvir o som deste dado"><Icone nome="tocar" tamanho={16} /> Ouvir</button>
          </div>
        </div>
      {/if}
      <SomProprio onde="som" nome="som deste dado" ouvir={() => dados3d.ouvir()} />
      <small>{dados3d.pele.som ? 'Vale para este dado. Na mesa, todos ouvem o seu som.' : 'Do seu arquivo, contam só os primeiros 2,5 segundos.'}</small>
    </div>
  {/if}

  {#if dados3d.ligado}
    {#if falhou}
      <p class="falhou">Não foi possível mostrar os dados 3D aqui. Confira a internet ou atualize o navegador; as rolagens continuam funcionando sem eles.</p>
    {/if}
    <div class="amostra">
      <canvas use:balancando aria-hidden="true"></canvas>
      <div>
        <strong class="letra-tema">{nome}</strong>
        <small>Na mesa, todos veem os seus dados com esta aparência.</small>
        <div class="botoes">
          <button class="botao-primario" onclick={experimentar} disabled={experimentando || falhou}><Icone nome="d20" tamanho={16} /> Jogar para ver</button>
          {#if !dados3d.daPessoa}<button onclick={() => dados3d.personalizar({})}><Icone nome="paleta" tamanho={16} /> Personalizar</button>{/if}
          {#if dados3d.salvos.length < LIMITE_SALVOS}<button onclick={salvar}><Icone nome="check" tamanho={16} /> {dados3d.salvo ? 'Salvar uma cópia' : 'Salvar dado'}</button>{/if}
          {#if dados3d.salvo}
            <button onclick={renomear}><Icone nome="lapis" tamanho={16} /> Mudar o nome</button>
            <button onclick={apagar}><Icone nome="lixeira" tamanho={16} /> Apagar</button>
          {/if}
        </div>
      </div>
    </div>

    {#if dados3d.daPessoa}
      <fieldset>
        <legend>Suas cores</legend>
        <div class="cores">
          {#each CORES as c (c.campo)}
            <label><input type="color" value={dados3d.pele[c.campo]} oninput={(e) => dados3d.personalizar({ [c.campo]: e.currentTarget.value })} /> {c.nome}</label>
          {/each}
        </div>
        <div class="acabamentos" role="radiogroup" aria-label="Material">
          {#each ACABAMENTOS as a (a.chave)}
            <button role="radio" aria-checked={dados3d.pele.acabamento === a.chave} onclick={() => (dados3d.personalizar({ acabamento: a.chave, timbre: undefined }), dados3d.ouvir())}>{a.nome}</button>
          {/each}
        </div>
      </fieldset>
    {/if}

    <fieldset>
      <legend>Imagens</legend>
      <div class="imagens">
        {#each IMAGENS as { onde, nome, numero } (onde)}
          {@const id = idDa(onde)}
          <div class="imagem">
            <strong>{nome}</strong>
            <label class="arquivo" class:cheia={id} title={id ? 'Trocar a imagem' : 'Adicionar uma imagem'}>
              {#if id}<img use:miniatura={id} alt="" />{:else}<Icone nome="mais" tamanho={20} />{/if}
              <span class="sr-only">{id ? 'Trocar' : 'Adicionar'} imagem: {nome}</span>
              <input class="sr-only" type="file" accept="image/*" onchange={(e) => escolherImagem(e, onde, numero)} disabled={abrindoImagem} />
            </label>
            {#if id && onde === 'imagem'}<button onclick={ajustar}><Icone nome="lapis" tamanho={16} /> Ajustar</button>{/if}
            {#if id}<button onclick={() => dados3d.tirarImagem(onde)} aria-label="Tirar a imagem: {nome}"><Icone nome="lixeira" tamanho={16} /> Tirar</button>{/if}
          </div>
        {/each}
      </div>
      {#if dados3d.pele.imagem}
        {@const { id, modo } = dados3d.pele.imagem}
        <div class="acabamentos" role="radiogroup" aria-label="Como a imagem cobre o dado">
          <button role="radio" aria-checked={modo === 'faces'} onclick={() => dados3d.personalizar({ imagem: { id, modo: 'faces' } })}>Em cada face</button>
          <button role="radio" aria-checked={modo === 'inteiro'} onclick={() => dados3d.personalizar({ imagem: { id, modo: 'inteiro' } })}>No dado inteiro</button>
        </div>
      {/if}
      <small>O 1 e o 20 mudam só no d20. Na mesa, todos veem as suas imagens.</small>
    </fieldset>

    <fieldset>
      <legend>Críticos do d20</legend>
      <div class="lances">
        {#each LANCES as { lance, nome, valor, animacao } (lance)}
          <div role="group" aria-label={nome}>
            <strong>{nome}</strong>
            <div class="linha">
              {#if animacao}
                {@const { critico, opcoes } = animacao}
                <select aria-label="Animação: {nome}" value={dados3d.trocado(critico) ?? ''} onchange={(e) => trocarAnimacao(critico, e.currentTarget.value, valor)}>
                  <option value="">A de sempre ({nomeDaAnimacao(critico)})</option>
                  {#each opcoes as o (o.chave)}<option value={o.chave}>{o.nome}</option>{/each}
                </select>
              {:else}
                <small>Animação mais simples</small>
              {/if}
              <button onclick={() => verLance(valor)} disabled={experimentando || falhou} aria-label="Ver a animação: {nome}"><Icone nome="d20" tamanho={16} /> Ver</button>
            </div>
            {#if dados3d.som}<SomProprio onde={SOM_DO_LANCE[lance]} {nome} ouvir={() => dados3d.ouvirLance(lance)} />{/if}
          </div>
        {/each}
      </div>
      <small>Cada dado guarda os seus. Do seu arquivo de som, contam só os primeiros 5 segundos.</small>
    </fieldset>

    <div class="opcoes" role="radiogroup" aria-label="Aparência dos dados">
      {#each grupos as g (g.nome)}
        {#if g.nome}<strong class="grupo">{g.nome}</strong>{/if}
        {#each g.opcoes as o (o.chave)}
          <button role="radio" aria-checked={dados3d.escolha === o.chave} onclick={() => (dados3d.escolher(o.chave), dados3d.ouvir())}>
            <canvas use:retrato={() => o.pele} aria-hidden="true"></canvas>
            <span>{o.nome}</span>
          </button>
        {/each}
      {/each}
    </div>
  {/if}
  {#snippet rodape()}<button class="botao-primario" onclick={() => (dados3d.escolhendo = false)}>Pronto</button>{/snippet}
</Modal>

{#if recorte && aberta}
  <RecorteDado
    {...recorte}
    {retratista}
    onfechar={() => (recorte = null)}
    salvar={async (foto, ajuste, modo) => {
      try {
        await dados3d.usarRecorte(foto, ajuste, modo)
        frente = 20
      } catch (erro) {
        naoDeu(erro)
      }
    }}
  />
{/if}

<style>
  .ligar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .ligar input[type='checkbox'] {
    flex: none;
  }
  .som {
    flex-wrap: wrap;
    justify-content: space-between;
    margin-top: var(--space-3);
  }
  .som label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .som input[type='range'] {
    flex: 1 1 140px;
    max-width: 220px;
  }
  .meu-som {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: var(--space-3) 0;
    padding: var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  .meu-som :is(.acabamentos, .animacoes) {
    margin: 0;
  }
  .meu-som button {
    min-height: 40px;
  }
  .arquivo {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
    padding: 0 var(--space-3);
    border: 1px solid var(--borda-forte, var(--borda));
    border-radius: var(--raio);
    cursor: pointer;
  }
  .arquivo:focus-within {
    outline: 2px solid var(--destaque);
  }
  .grupo {
    grid-column: 1 / -1;
    margin-top: var(--space-2);
  }
  .ligar span,
  .amostra > div {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  small {
    color: var(--texto-suave);
  }
  .falhou {
    color: var(--aviso);
  }
  .amostra {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin: var(--space-3) 0;
  }
  .amostra canvas {
    flex: none;
    width: 130px;
    height: 130px;
  }
  .amostra strong {
    font-size: calc(var(--texto-g) * var(--escala-titulo));
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .botoes button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcoes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
    gap: var(--space-2);
  }
  .opcoes button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    padding: var(--space-2) 2px;
    border: 2px solid var(--borda);
    font-size: var(--texto-p);
    line-height: 1.2;
  }
  .opcoes canvas {
    width: 58px;
    height: 58px;
  }
  .opcoes button[aria-checked='true'],
  .acabamentos button[aria-checked='true'] {
    border-color: var(--destaque-forte);
  }
  fieldset {
    margin: 0 0 var(--space-3);
    padding: var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  .cores,
  .acabamentos {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
  }
  .cores label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .imagens,
  .animacoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3) var(--space-4);
    margin-bottom: var(--space-2);
  }
  fieldset .acabamentos + small {
    display: block;
    margin-top: var(--space-2);
  }
  .imagem {
    display: flex;
    flex: 1 1 84px;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--texto-p);
    text-align: center;
  }
  .imagem .arquivo {
    justify-content: center;
    width: 72px;
    height: 72px;
    padding: 0;
    overflow: hidden;
    border-style: dashed;
  }
  .imagem .cheia {
    border-style: solid;
  }
  .imagem img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .imagem button,
  .animacoes button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 40px;
  }
  .animacoes > div {
    display: grid;
    flex: 1 1 260px;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-1) var(--space-2);
  }
  .lances {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: var(--space-4);
    margin-bottom: var(--space-3);
  }
  .lances > div {
    display: grid;
    gap: var(--space-2);
    align-content: start;
  }
  .linha {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
  }
  .linha button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 40px;
  }
  .animacoes label {
    grid-column: 1 / -1;
  }
  .cores input {
    width: 44px;
    height: 36px;
    padding: 2px;
  }
  .acabamentos {
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
</style>
