<script lang="ts">
  // Criar ou mudar uma criatura. O rascunho só é gravado ao salvar; o que não for preenchido não atrapalha.
  import { tick } from 'svelte'
  import { CONDICOES } from '../lib/condicoes'
  import { confirmar } from '../lib/dialogos.svelte'
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import { lerPasta, pastaDoTipo, TIPOS_TOKEN, type TipoToken } from '../lib/mesa/biblioteca'
  import { iniciais, LIMITE_ACOES, type Modelo } from '../lib/mesa/cena'
  import { ATRIBUTOS_CRIATURA, LETRAS_NOTAS, porTipo, TIPOS_ACAO, type TipoAcao } from '../lib/mesa/criatura'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { TIPOS_DANO } from '../lib/regras'
  import { TEMAS } from '../lib/temas'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CamposAcao from './CamposAcao.svelte'
  import TamanhoToken from './TamanhoToken.svelte'

  let {
    sala,
    inicial,
    salvar,
    fechar,
  }: { sala: SalaMestre; inicial: Modelo; /** Lança erro se não der. */ salvar: (m: Modelo, como: { noMapa: boolean; por: boolean }) => Promise<void>; fechar: () => void } = $props()

  // svelte-ignore state_referenced_locally
  const comeco = JSON.stringify(inicial)
  let r = $state<Modelo>(JSON.parse(comeco))
  const c = $derived(r.criatura!)
  // svelte-ignore state_referenced_locally
  const salva = sala.modelos.some((m) => m.id === inicial.id)
  const naCena = $derived(salva ? sala.doModelo(inicial.id).length : 0)

  let aberto = $state(true)
  let noMapa = $state(true)
  let trabalhando = $state(false)
  let erro = $state('')
  /** Ação aberta para escrever; as outras mostram só o nome. */
  let abertas = $state<string[]>([])

  const TESTES = [['fortitude', 'Fortitude'], ['reflexos', 'Reflexos'], ['vontade', 'Vontade'], ['percepcao', 'Percepção']] as const
  const COMO = [
    { chave: 'resistencias', nome: 'Resiste a' },
    { chave: 'imunidades', nome: 'Imune a' },
    { chave: 'vulnerabilidades', nome: 'Vulnerável a' },
  ] as const
  let como = $state<(typeof COMO)[number]['chave']>('resistencias')
  let aque = $state('Dano')
  let quanto = $state(5)

  function juntarResistencia() {
    const texto = como === 'resistencias' ? `${aque} ${quanto}` : aque
    // Uma resistência por tipo de dano: a nova troca a antiga.
    const resto = c[como].filter((x) => x !== texto && (como !== 'resistencias' || x.replace(/ \d+$/, '') !== aque))
    c[como] = [...resto, texto].slice(-40)
  }

  function novaAcao(tipo: TipoAcao) {
    const id = gerarCodigo(12)
    r.acoes.push({ id, nome: '', tipo, teste: tipo === 'padrao' || tipo === 'completa' ? { dados: 1, bonus: 0 } : null, dano: '', alcance: tipo === 'padrao' || tipo === 'completa' ? 'toque' : null, texto: '' })
    abertas = [id]
    void tick().then(() => document.getElementById(`acao-${id}`)?.querySelector('input')?.focus())
  }

  async function figura(e: Event & { currentTarget: HTMLInputElement }) {
    const campo = e.currentTarget
    const arquivo = campo.files?.[0]
    campo.value = ''
    if (!arquivo) return
    await fazer(async () => {
      const { hash } = await sala.guardarNaBiblioteca(arquivo, r.nome.trim() || arquivo.name.replace(/\.[^.]+$/, ''), 'token', { sugerida: r.pasta })
      r.imagem = hash
    })
  }

  // A imagem de uma criatura já salva pode não ter sido lida ainda nesta mesa.
  $effect(() => {
    if (r.imagem && !sala.imagens[r.imagem]) sala.carregarImagens([r.imagem]).catch((e) => console.error('Falha ao ler a imagem da criatura', e))
  })

  async function fazer(acao: () => Promise<void>) {
    trabalhando = true
    erro = ''
    try {
      await acao()
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e)
    } finally {
      trabalhando = false
    }
  }

  function gravar(por: boolean) {
    if (!r.nome.trim()) {
      erro = 'Dê um nome à criatura.'
      document.getElementById('nome-criatura')?.focus()
      return
    }
    return fazer(() => salvar($state.snapshot(r) as Modelo, { noMapa, por }))
  }

  async function sair() {
    if (JSON.stringify(r) === comeco) return fechar()
    // O Esc já fechou a janela: ela volta se a pessoa quiser continuar.
    aberto = false
    if (await confirmar('O que você mudou nesta criatura não foi salvo.', { titulo: 'Sair sem salvar?', botao: 'Sair sem salvar', perigo: true })) fechar()
    else aberto = true
  }
</script>

<Modal {aberto} titulo={salva ? 'Mudar criatura' : 'Nova criatura'} onfechar={sair} largura="720px">
  <div class="editor">
    <div class="topo">
      <label class="figura" title={r.imagem ? 'Trocar imagem' : 'Adicionar imagem'}>
        {#if r.imagem && sala.imagens[r.imagem]}<img src={sala.imagens[r.imagem]} alt="" />
        {:else}<span class="bola" style:background={r.cor}>{r.nome.trim() ? iniciais(r.nome) : ''}<Icone nome="imagem" /></span>{/if}
        <small>{r.imagem ? 'Trocar imagem' : 'Adicionar imagem'}</small>
        <input class="sr-only" type="file" accept="image/*" onchange={figura} disabled={trabalhando} aria-label="Escolher a imagem da criatura" />
      </label>
      <div class="campos">
        <label class="todo">Nome <input id="nome-criatura" bind:value={r.nome} maxlength="60" autocomplete="off" /></label>
        <label>PV <CampoNumero min={1} max={9999} bind:valor={() => r.pv?.max ?? null, (n) => (r.pv = { atual: n ?? 1, max: n ?? 1 })} /></label>
        <label>Defesa <CampoNumero min={0} max={999} nulo bind:valor={r.defesa} /></label>
        <label>Tamanho, em quadrados <TamanhoToken valor={r.tamanho} rotulo="Tamanho, em quadrados" mudar={(n) => (r.tamanho = n)} /></label>
        <label>
          Guardar em
          <select value={lerPasta(r.pasta).tipo} onchange={(e) => (r.pasta = pastaDoTipo(e.currentTarget.value as TipoToken))}>
            {#each TIPOS_TOKEN as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
            <option value="">Outros</option>
          </select>
        </label>
      </div>
    </div>

    <h3>O que ela faz</h3>
    {#each porTipo(r.acoes) as g (g.chave)}
      <h4>{g.nome}</h4>
      {#each g.acoes as a (a.id)}
        {@const aberta = abertas.includes(a.id)}
        <div class="cartao" id="acao-{a.id}">
          <button type="button" class="titulo" aria-expanded={aberta} onclick={() => (abertas = aberta ? abertas.filter((x) => x !== a.id) : [...abertas, a.id])}>
            <strong>{a.nome || 'Sem nome'}</strong>
            <small>{[a.teste && `${a.teste.dados || '−2'}d20${a.teste.bonus ? (a.teste.bonus > 0 ? '+' : '') + a.teste.bonus : ''}`, a.dano && `dano ${a.dano}`].filter(Boolean).join(', ')}</small>
          </button>
          {#if aberta}<CamposAcao acao={a} mudar={(f) => f()} apagar={() => (r.acoes = r.acoes.filter((x) => x.id !== a.id))} />{/if}
        </div>
      {/each}
    {:else}
      <p>Toque no tipo de ação para adicionar um ataque ou uma habilidade.</p>
    {/each}
    <div class="tipos" role="group" aria-label="Adicionar ação">
      {#each TIPOS_ACAO as t (t.chave)}<button type="button" onclick={() => novaAcao(t.chave)} disabled={r.acoes.length >= LIMITE_ACOES}><Icone nome="mais" tamanho={14} /> {t.nome}</button>{/each}
    </div>

    <details>
      <summary>Iniciativa, testes e atributos</summary>
      <p>Cada teste rola os d20 e fica com o maior, mais o bônus. Vazio, rola 1d20. Com 0 dados, rola dois e fica o menor.</p>
      <div class="testes">
        {@render teste('Iniciativa', () => r.iniciativa, (t) => (r.iniciativa = t))}
        {#each TESTES as [chave, nome] (chave)}{@render teste(nome, () => c[chave], (t) => (c[chave] = t))}{/each}
      </div>
      <div class="atributos">
        {#each ATRIBUTOS_CRIATURA as a (a)}<label>{a} <CampoNumero min={-99} max={99} nulo bind:valor={c.atributos[a]} /></label>{/each}
      </div>
    </details>

    <details>
      <summary>Resistências, imunidades e fraquezas</summary>
      <p>O combate desconta sozinho do dano que ela leva.</p>
      <div class="juntar">
        <select bind:value={como} aria-label="Como">{#each COMO as x (x.chave)}<option value={x.chave}>{x.nome}</option>{/each}</select>
        <select bind:value={aque} aria-label="A quê">
          {#if como !== 'vulnerabilidades'}<option value="Dano">Qualquer dano</option>{/if}
          {#each TIPOS_DANO as t (t)}<option>{t}</option>{/each}
          {#if como === 'imunidades'}<optgroup label="Condições">{#each CONDICOES as x (x.chave)}<option>{x.nome}</option>{/each}</optgroup>{/if}
        </select>
        {#if como === 'resistencias'}<CampoNumero min={1} max={999} bind:valor={quanto} aria-label="Quanto desconta" />{/if}
        <button type="button" onclick={juntarResistencia} disabled={!aque}>Adicionar</button>
      </div>
      {#each COMO as x (x.chave)}
        {#if c[x.chave].length}
          <div class="fichas">
            <span>{x.nome}</span>
            {#each c[x.chave] as t (t)}<button type="button" onclick={() => (c[x.chave] = c[x.chave].filter((y) => y !== t))} aria-label="Tirar {x.nome.toLowerCase()} {t}">{t} <Icone nome="fechar" tamanho={12} /></button>{/each}
          </div>
        {/if}
      {/each}
    </details>

    <details>
      <summary>Outros detalhes e anotações</summary>
      <div class="campos">
        <label>VD <CampoNumero min={0} max={9999} nulo bind:valor={c.vd} /></label>
        <label>Tipo <input bind:value={c.tipo} maxlength="40" placeholder="Criatura Média" /></label>
        <label>
          Elemento
          <select value={c.elementos[0] ?? ''} onchange={(e) => (c.elementos = [e.currentTarget.value, ...c.elementos.slice(1)].filter((x, i, l) => x && l.indexOf(x) === i))}>
            <option value="">Nenhum</option>
            {#each TEMAS as t (t.chave)}<option>{t.nome}</option>{/each}
          </select>
        </label>
        <label>Deslocamento <input bind:value={c.deslocamento} maxlength="80" placeholder="9 m, escalada 6 m" /></label>
      </div>
      <label class="opcao"><input type="checkbox" checked={!!c.presenca} onchange={(e) => (c.presenca = e.currentTarget.checked ? { dt: 15, dano: '1d6', nexImune: 50 } : null)} /> Presença perturbadora</label>
      {#if c.presenca}
        <div class="campos">
          <label>DT <CampoNumero min={0} max={999} bind:valor={c.presenca.dt} /></label>
          <label>Dano mental <input bind:value={c.presenca.dano} maxlength="30" /></label>
          <label>Imune a partir do NEX <CampoNumero min={0} max={100} bind:valor={c.presenca.nexImune} /></label>
        </div>
      {/if}
      <label>Anotações, só para você <textarea rows="4" maxlength={LETRAS_NOTAS} bind:value={c.notas}></textarea></label>
    </details>

    {#if naCena}<label class="opcao"><input type="checkbox" bind:checked={noMapa} /> Mudar também {naCena === 1 ? 'a que está' : `as ${naCena} que estão`} nesta cena</label>{/if}
    {#if erro}<p class="erro" role="alert">{erro}</p>{/if}
  </div>
  {#snippet rodape()}
    <button type="button" onclick={() => gravar(true)} disabled={trabalhando}>Salvar e adicionar ao mapa</button>
    <button type="button" class="botao-primario" onclick={() => gravar(false)} disabled={trabalhando}>Salvar</button>
  {/snippet}
</Modal>

{#snippet teste(nome: string, ler: () => Modelo['iniciativa'], mudar: (t: Modelo['iniciativa']) => void)}
  <span>{nome}</span>
  <CampoNumero min={0} max={20} nulo aria-label="{nome}: dados" bind:valor={() => ler()?.dados ?? null, (n) => mudar(n === null ? null : { dados: n, bonus: ler()?.bonus ?? 0 })} />
  <span>d20 +</span>
  <CampoNumero min={-99} max={99} nulo aria-label="{nome}: bônus" bind:valor={() => ler()?.bonus ?? null, (n) => (n !== null || ler()) && mudar({ dados: ler()?.dados ?? 1, bonus: n ?? 0 })} />
{/snippet}

<style>
  .editor,
  details[open] {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  details[open] > :global(*) {
    margin-top: var(--space-2);
  }
  h3,
  h4,
  p {
    margin: 0;
  }
  h4 {
    font-size: 14px;
  }
  p,
  small,
  label:not(.opcao) {
    color: var(--texto-suave);
  }
  .topo {
    display: flex;
    gap: var(--space-4);
  }
  .figura {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    width: 104px;
    cursor: pointer;
    text-align: center;
  }
  .figura:focus-within {
    outline: 2px solid var(--destaque);
    outline-offset: 2px;
  }
  .figura img,
  .bola {
    width: 96px;
    height: 96px;
    object-fit: contain;
  }
  .bola {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    /* O mesmo branco dos tokens no mapa, igual nos cinco temas. */
    color: #fff;
    font-weight: 600;
  }
  .campos {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: var(--space-2) var(--space-3);
    min-width: 0;
  }
  .campos .todo {
    grid-column: 1 / -1;
  }
  .campos label,
  details > label:not(.opcao) {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: var(--space-1);
    min-width: 0;
  }
  .campos :global(input),
  .campos :global(select),
  textarea {
    width: 100%;
    min-width: 0;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .cartao {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .titulo {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    align-content: center;
    gap: 0 var(--space-2);
    min-height: 44px;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .tipos {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: var(--space-2);
  }
  .tipos button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 44px;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  .testes {
    display: grid;
    grid-template-columns: minmax(80px, auto) minmax(56px, 90px) auto minmax(56px, 90px);
    align-items: center;
    justify-content: start;
    gap: var(--space-2);
  }
  .testes :global(input),
  .atributos :global(input) {
    width: 100%;
    min-width: 0;
  }
  .atributos {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 72px));
    gap: var(--space-2);
  }
  .juntar,
  .fichas {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .juntar :global(select) {
    flex: 1 1 130px;
    min-width: 0;
  }
  .juntar :global(input) {
    width: 72px;
  }
  .fichas button {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
  }
  .erro {
    color: var(--perigo);
  }
  @media (max-width: 560px) {
    .topo {
      flex-direction: column;
      align-items: center;
    }
    .topo .campos {
      width: 100%;
    }
  }
</style>
