<script lang="ts" module>
  export type ModoParede = 'parede' | 'sala' | 'porta' | 'luz' | 'apagar' | 'mover'
</script>

<script lang="ts">
  // Paredes, portas e luz, na ordem de uso: desenhar, escolher o que os jogadores veem e conferir no próprio mapa.
  import { onDestroy, untrack } from 'svelte'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { PASSOS_TREINO, passosFeitos } from '../lib/mesa/treino'
  import Icone from '../componentes/Icone.svelte'
  import { mapasDa, vaiInteiro } from '../lib/mesa/cena'
  import TopoCartao from './TopoCartao.svelte'
  import VerComo from './VerComo.svelte'
  import CamposLuz from './CamposLuz.svelte'
  import TiposDeLuz from './TiposDeLuz.svelte'
  import { focoDaLuz } from '../lib/mesa/visao'

  interface Props {
    sala: SalaMestre
    modo: ModoParede
    /** Luz parada aberta no painel. */
    luz: string | null
    /** Tipo das próximas luzes; null = comum. */
    tipoDaLuz: string | null
    jogadores: string[]
    ocupado: boolean
    fechar: () => void
    /** Abre a névoa automática. */
    automatica: () => void
    /** Mostra a mesa como os jogadores a veem; "Voltar" traz este painel de novo. */
    verTela: () => void
    treinar: () => void
    sairDoTreino: () => void
  }
  let { sala, modo = $bindable(), tipoDaLuz = $bindable(), luz, jogadores, ocupado, fechar, automatica, verTela, treinar, sairDoTreino }: Props = $props()

  const MODOS: Record<ModoParede, { nome: string; ajuda: string }> = {
    parede: { nome: 'Parede', ajuda: 'Arraste de uma ponta à outra. As pontas grudam nas paredes vizinhas.' },
    sala: { nome: 'Sala', ajuda: 'Arraste em volta de uma sala: faz as quatro paredes.' },
    porta: { nome: 'Porta', ajuda: 'Arraste em cima de uma parede para abrir o vão. Depois, clique na porta para abrir e fechar.' },
    luz: { nome: 'Luz', ajuda: 'Clique para adicionar uma luz, ou arraste do centro até onde ela ilumina. Clique numa luz para mudar o alcance, ou arraste para outro lugar.' },
    apagar: { nome: 'Apagar', ajuda: 'Clique em uma parede, porta ou luz. No lugar da porta, a parede volta.' },
    mover: { nome: 'Mover token', ajuda: 'Arraste um token e veja as sombras mudarem. Clique numa porta para abrir e fechar.' },
  }

  const luzAberta = $derived(modo === 'luz' ? sala.cena.luzes.find((l) => l.id === luz) : undefined)

  let editandoTipos = $state(false)

  type Vista = 'tudo' | 'claro' | 'escuro'
  const VISTAS: [Vista, string][] = [
    ['tudo', 'O mapa inteiro'],
    ['claro', 'Só o que o token dele enxerga'],
    ['escuro', 'O mesmo, no escuro: só onde há luz'],
  ]
  const vista = $derived<Vista>(!sala.cena.visaoLigada ? 'tudo' : sala.cena.escuro ? 'escuro' : 'claro')
  const mudarVista = (v: Vista) => sala.alterar((c) => Object.assign(c, { visaoLigada: v !== 'tudo', escuro: v === 'escuro' }))

  const semDono = $derived(!sala.cena.tokens.some((t) => !t.oculto && (t.dono || t.fichaId)))
  // Sozinho, preparando a cena, ainda não há dono de nada: a sombra aparece pelos olhos de um token.
  $effect(() => {
    const primeiro = semDono && sala.cena.visaoLigada && !sala.vendoToken ? sala.cena.tokens.find((t) => !t.objeto && !t.oculto && t.nome)?.id : undefined
    if (primeiro) untrack(() => (sala.vendoToken = primeiro))
  })
  const pelosOlhosDe = $derived(sala.cena.tokens.find((t) => t.id === sala.vendoToken)?.nome)

  let mostrandoTela = false
  onDestroy(() => {
    if (!mostrandoTela) sala.vendoToken = sala.vendoComo = null
  })

  $effect(() => {
    if (!sala.noTreino) return
    const novos = passosFeitos(sala.cena).filter((p) => !sala.treinoFeito.includes(p))
    if (novos.length) untrack(() => (sala.treinoFeito = [...sala.treinoFeito, ...novos]))
  })
  // Depois de recarregar a página no treino, a mão ainda estaria com a ferramenta de parede.
  $effect(() => {
    if (sala.noTreino) modo = 'mover'
  })
  const passo = $derived(PASSOS_TREINO.find((p) => !sala.treinoFeito.includes(p.id)))
  let cartao: HTMLElement
  // O passo da vez fica no alto do painel, que no celular quase sempre está rolado.
  $effect(() => {
    void passo
    if (sala.noTreino) cartao.scrollTop = 0
  })
  const ultimoFeito = $derived(PASSOS_TREINO[(passo ? PASSOS_TREINO.indexOf(passo) : PASSOS_TREINO.length) - 1])
</script>

<section class="painel cartao-mesa paredes" aria-label="Paredes" bind:this={cartao}>
  <TopoCartao titulo="Paredes e luz" {fechar} />

  {#if sala.noTreino}
    <div class="treino" role="status">
      <strong>Treino, {passo ? `passo ${PASSOS_TREINO.indexOf(passo) + 1} de ${PASSOS_TREINO.length}` : 'terminado'}</strong>
      {#if ultimoFeito}<p>Confira no mapa: {ultimoFeito.deve}</p>{:else}<p>O escurecido no mapa é o que o Agente não vê. Repare na sombra atrás da coluna.</p>{/if}
      {#if passo}<p><b>{passo.faca}</b></p>{:else}<p>Se cada passo ficou como descrito, está funcionando.</p>{/if}
      {#if !passo}<button class="botao-primario" onclick={sairDoTreino} disabled={ocupado}>Terminar o treino</button>{/if}
    </div>
  {:else}
    {#if sala.cena.mapa}<button onclick={automatica} disabled={ocupado}>Névoa automática: achar as paredes</button>{/if}
    <h3>1. Desenhe no mapa</h3>
    <div class="modos">
      {#each Object.entries(MODOS) as [id, { nome }] (id)}
        <button aria-pressed={modo === id} onclick={() => (modo = id as ModoParede)}>{nome}</button>
      {/each}
    </div>
    <p class="fraco">{MODOS[modo].ajuda}</p>
    {#if luzAberta}
      {@const aberta = luzAberta}
      <fieldset class="esta-luz">
        <legend>Esta luz</legend>
        <CamposLuz luz={{ metros: aberta.metros, ...focoDaLuz(aberta) }} mudar={(novo, campo) => sala.alterar((c) => Object.assign(c.luzes.find((l) => l.id === aberta.id)!, novo), `luz-${aberta.id}-${campo}`)} />
      </fieldset>
    {/if}
    {#if modo === 'luz'}
      <label>
        Tipo das próximas luzes
        <select value={tipoDaLuz ?? ''} onchange={(e) => (tipoDaLuz = e.currentTarget.value || null)}>
          <option value="">Comum</option>
          {#each sala.tiposDeLuz as t (t.id)}<option value={t.id}>{t.nome}</option>{/each}
        </select>
      </label>
      <button onclick={() => (editandoTipos = true)}>Editar os tipos de luz</button>
      <TiposDeLuz {sala} aberto={editandoTipos} fechar={() => (editandoTipos = false)} />
    {/if}
    {#if modo === 'luz' && vista !== 'escuro'}
      <p class="aviso-visao">Com o mapa claro, as luzes não mudam nada para os jogadores.</p>
      <button onclick={() => mudarVista('escuro')}>Deixar o mapa escuro</button>
    {/if}
  {/if}

  <fieldset>
    <legend>{sala.noTreino ? 'O' : '2. Escolha o'} que cada jogador vê</legend>
    {#each VISTAS as [id, nome] (id)}
      <label class="opcao"><input type="radio" name="vista-dos-jogadores" checked={vista === id} onchange={() => mudarVista(id)} /> {nome}</label>
    {/each}
  </fieldset>
  {#if !sala.noTreino}
    {#if vista === 'tudo' && sala.cena.paredes.length}
      <p class="aviso-visao">Assim as paredes não escondem nada.</p>
    {:else if vista === 'escuro'}
      <p class="fraco">Para tocha ou lanterna, feche este painel, clique num token e marque "Emite luz".</p>
    {/if}
    {#if vista !== 'tudo'}
      <label class="opcao">
        <input
          type="checkbox"
          checked={sala.cena.lembrarVisto}
          onchange={(e) => {
            const v = e.currentTarget.checked
            sala.alterar((c) => (c.lembrarVisto = v))
          }}
        /> Lembrar os lugares já vistos
      </label>
      {#if mapasDa(sala.cena).some(vaiInteiro)}
        <p class="fraco">Um mapa animado vai inteiro para os jogadores: o que está coberto só some na tela.</p>
      {/if}
    {/if}
    <label class="opcao">
      <input
        type="checkbox"
        checked={sala.cena.paredesSeguram}
        onchange={(e) => {
          const v = e.currentTarget.checked
          sala.alterar((c) => (c.paredesSeguram = v))
        }}
      /> Os jogadores não atravessam paredes
    </label>
  {/if}

  {#if vista !== 'tudo'}
    {#if !sala.noTreino}
      <h3>3. Confira</h3>
      <p class="fraco">O escurecido no mapa é o que eles não veem.</p>
      {#if semDono}
        <p class="aviso-visao">
          Nenhum token tem dono: em jogo, ninguém veria nada. {pelosOlhosDe ? `Aqui, o mapa mostra o que ${pelosOlhosDe} veria.` : ''} O dono se escolhe no cartão do token.
        </p>
      {/if}
      <label>
        Mostrar pelos olhos de
        <VerComo {sala} {jogadores} />
      </label>
    {/if}
    <button
      class="botao-primario ver"
      onclick={() => {
        mostrandoTela = true
        verTela()
      }}><Icone nome="olho" /> Ver a tela dos jogadores</button
    >
  {/if}

  {#if !sala.noTreino}
    <div class="fim">
      <button onclick={treinar} disabled={ocupado}>Treinar numa cena pronta</button>
      <button onclick={() => sala.alterar((c) => ((c.paredes = []), (c.luzes = [])))} disabled={!sala.cena.paredes.length && !sala.cena.luzes.length}>Apagar todas as paredes e luzes</button>
    </div>
  {/if}
</section>

<style>
  .paredes {
    width: 290px;
  }
  h3,
  legend {
    padding: 0;
    font-size: inherit;
    font-weight: 600;
  }
  h3:not(:first-of-type),
  fieldset {
    padding-top: var(--space-3);
    border-top: 1px solid var(--borda);
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding-inline: 0;
    padding-bottom: 0;
    border-width: 1px 0 0;
  }
  legend {
    float: left;
    margin-bottom: var(--space-1);
  }
  .modos {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: var(--space-2);
  }
  button[aria-pressed='true'] {
    border-color: var(--destaque);
    color: var(--destaque-forte);
  }
  .modos button {
    padding-inline: var(--space-1);
  }
  label:not(.opcao) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    color: var(--texto-suave);
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .opcao input {
    flex: none;
  }
  .ver {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
  .fraco {
    color: var(--texto-suave);
  }
  .aviso-visao {
    color: var(--aviso);
  }
  .treino {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: var(--destaque-fundo);
  }
  .fim {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding-top: var(--space-3);
    border-top: 1px solid var(--borda);
  }
</style>
