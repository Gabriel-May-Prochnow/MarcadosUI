<script lang="ts">
  // Escolha dos dados 3D: ligar ou não, som, aparência pronta ou cores próprias, e uma jogada de teste.
  import type { Retratista } from '../lib/dados3d/palco3d'
  import { ACABAMENTOS, PELES, peleDoTema, type Escolha, type Pele } from '../lib/dados3d/peles'
  import { rolarDado } from '../lib/dados'
  import { dados3d } from '../lib/dados3d.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { tema } from '../lib/tema.svelte'
  import { nomeTema } from '../lib/temas'
  import Icone from './Icone.svelte'
  import Modal from './Modal.svelte'

  interface Opcao {
    chave: Escolha
    nome: string
    pele: Pele
  }
  const ehMetal = (o: Opcao) => o.pele.acabamento === 'metal'
  const grupos = $derived<{ nome: string; opcoes: Opcao[] }[]>([
    { nome: '', opcoes: [{ chave: 'tema', nome: 'Igual ao tema', pele: peleDoTema(tema.atual) }, { chave: 'minha', nome: 'Personalizado', pele: dados3d.minha }, ...PELES.filter((o) => !ehMetal(o))] },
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

  function retrato(tela: HTMLCanvasElement, pele: () => Pele) {
    $effect(() => retratista?.retratar(tela, pele()))
  }

  function balancando(tela: HTMLCanvasElement) {
    $effect(() => {
      const r = retratista
      if (!r) return
      const pele = $state.snapshot(dados3d.pele)
      const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
      let quadro = 0
      const pintar = (agora: number) => {
        r.retratar(tela, pele, agora / 1000)
        if (!parado) quadro = requestAnimationFrame(pintar)
      }
      quadro = requestAnimationFrame(pintar)
      return () => cancelAnimationFrame(quadro)
    })
  }

  let abrindoSom = $state(false)
  async function escolherSom(e: Event & { currentTarget: HTMLInputElement }) {
    const campo = e.currentTarget
    const arquivo = campo.files?.[0]
    if (!arquivo) return
    abrindoSom = true
    try {
      await dados3d.usarSom(arquivo)
    } catch (erro) {
      avisar({ tipo: 'erro', titulo: 'Não foi possível usar este som', texto: erro instanceof Error ? erro.message : undefined })
    } finally {
      abrindoSom = false
      campo.value = ''
    }
  }

  /** Só para ver: não vai para o log nem para a mesa. */
  function experimentar() {
    experimentando = true
    const dados = [20, 20, 12, 8, 6, 4].map((sides) => ({ value: rolarDado(sides), sides, kept: true }))
    dados3d.jogar(dados, dados3d.pele, () => (experimentando = false))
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
      <span><strong>Som dos dados</strong><small>Toca com os dados 3D ligados ou não. Cada material tem o seu.</small></span>
    </label>
    {#if dados3d.som}<input type="range" min="0.05" max="1" step="0.05" value={dados3d.volume} oninput={(e) => dados3d.mudarVolume(e.currentTarget.valueAsNumber)} onchange={() => dados3d.ouvir()} aria-label="Volume dos dados" title="Volume dos dados" />{/if}
  </div>
  {#if dados3d.som}
    <div class="meu-som">
      {#if dados3d.proprio}
        <strong class="nome-som" title={dados3d.proprio.nome}>{dados3d.proprio.nome}</strong>
        <div class="acabamentos" role="radiogroup" aria-label="Quando o som toca">
          <button role="radio" aria-checked={!dados3d.proprio.uma} onclick={() => dados3d.tocarUmaVez(false)}>A cada batida</button>
          <button role="radio" aria-checked={dados3d.proprio.uma} onclick={() => dados3d.tocarUmaVez(true)}>Uma vez por jogada</button>
        </div>
      {/if}
      <div class="botoes">
        <label class="arquivo"><Icone nome="subir" tamanho={16} /> {dados3d.proprio ? 'Trocar o som' : 'Usar um som meu'}<input class="sr-only" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav" onchange={escolherSom} disabled={abrindoSom} /></label>
        {#if dados3d.proprio}
          <button onclick={() => dados3d.ouvir()}><Icone nome="tocar" tamanho={16} /> Ouvir</button>
          <button onclick={() => dados3d.tirarSom()}><Icone nome="lixeira" tamanho={16} /> Tirar</button>
        {/if}
      </div>
      <small>{dados3d.proprio ? 'Na mesa, todos ouvem o seu som. Ele é pequeno e vai uma vez só para cada pessoa.' : 'Um arquivo de som deste aparelho. Só os primeiros 2,5 segundos contam.'}</small>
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
          {#if dados3d.escolha !== 'minha'}<button onclick={() => dados3d.personalizar(dados3d.pele)}><Icone nome="paleta" tamanho={16} /> Mudar as cores</button>{/if}
        </div>
      </div>
    </div>

    {#if dados3d.escolha === 'minha'}
      <fieldset>
        <legend>Suas cores</legend>
        <div class="cores">
          {#each CORES as c (c.campo)}
            <label><input type="color" value={dados3d.minha[c.campo]} oninput={(e) => dados3d.personalizar({ [c.campo]: e.currentTarget.value })} /> {c.nome}</label>
          {/each}
        </div>
        <div class="acabamentos" role="radiogroup" aria-label="Material">
          {#each ACABAMENTOS as a (a.chave)}
            <button role="radio" aria-checked={dados3d.minha.acabamento === a.chave} onclick={() => (dados3d.personalizar({ acabamento: a.chave }), dados3d.ouvir())}>{a.nome}</button>
          {/each}
        </div>
      </fieldset>
    {/if}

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
  .meu-som :is(.acabamentos, .botoes) {
    margin-top: 0;
  }
  .meu-som button {
    min-height: 40px;
  }
  .nome-som {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
