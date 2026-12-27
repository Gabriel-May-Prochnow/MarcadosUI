<script lang="ts">
  // As criaturas do mestre: criar, mudar e adicionar ao mapa. Ficam neste aparelho e servem em todas as campanhas.
  import { contemTexto } from '../lib/agentes'
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar } from '../lib/estado.svelte'
  import { criaturaNova, numerosDaCriatura } from '../lib/mesa/ameacas'
  import { proximaCor, type Modelo } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import EditorCriatura from './EditorCriatura.svelte'
  import FichaAmeaca from './FichaAmeaca.svelte'
  import Miniatura from './Miniatura.svelte'
  import TextosAcoes from './TextosAcoes.svelte'

  let {
    sala,
    inicial,
    ocupado,
    usar,
    dosLivros,
    tentar,
    fechar,
  }: {
    sala: SalaMestre
    /** Já abre nesta, para criar ou mudar; ao terminar, a janela fecha. */
    inicial: Modelo | null
    ocupado: boolean
    usar: (m: Modelo, como: { oculto: boolean; naOrdem: boolean }) => void
    dosLivros: () => void
    tentar: (titulo: string, acao: () => Promise<unknown>) => Promise<void>
    fechar: () => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let editando = $state.raw<Modelo | null>(inicial)
  let busca = $state('')
  let aberta = $state<string | null>(null)
  let oculto = $state(false)
  let naOrdem = $state(true)

  const todas = $derived(sala.guardados('token').filter((g) => g.modelo?.criatura))
  const achadas = $derived(todas.filter((g) => contemTexto(g.nome, busca)))
  $effect(() => sala.pedirMiniaturasDe(todas))

  const terminar = () => (inicial ? fechar() : (editando = null))

  async function salvar(m: Modelo, { noMapa, por }: { noMapa: boolean; por: boolean }) {
    const salva = await sala.salvarCriatura(m, { noMapa })
    if (por) usar(salva, { oculto, naOrdem })
    avisar({ tipo: 'info', titulo: `${salva.nome}: salva`, texto: 'Está em Token, Minhas criaturas, em todas as suas campanhas neste aparelho.' })
    terminar()
  }

  async function apagar(m: Modelo) {
    if (await confirmar(`Apagar "${m.nome}" das suas criaturas? As que já estão nos mapas continuam.`, { botao: 'Apagar', perigo: true })) tentar('Não foi possível apagar', () => sala.apagarModelo(m.id))
  }

  /** Id fora da lista: ao salvar, vira outra criatura. */
  const copiar = (m: Modelo) => (editando = { ...m, id: 'nova', nome: `${m.nome} (cópia)`.slice(0, 60) })
</script>

{#if editando}
  {#key editando}<EditorCriatura {sala} inicial={editando} {salvar} fechar={terminar} />{/key}
{:else}
  <Modal aberto titulo="Minhas criaturas" onfechar={fechar}>
    <div class="criaturas">
      <div class="criar">
        <button class="botao-primario" onclick={() => (editando = criaturaNova(proximaCor(sala.cena)))}><Icone nome="mais" tamanho={16} /> Criar do zero</button>
        <button onclick={dosLivros}><Icone nome="livro" tamanho={16} /> Copiar uma dos livros</button>
      </div>
      {#if todas.length}
        {#if todas.length > 6}<input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar criatura" />{/if}
        <label class="opcao"><input type="checkbox" bind:checked={naOrdem} /> Já entra na iniciativa, com o valor rolado</label>
        <label class="opcao"><input type="checkbox" bind:checked={oculto} /> Entra escondida dos jogadores</label>
        <ul>
          {#each achadas as g (g.id)}
            {@const m = g.modelo!}
            {@const quantas = sala.doModelo(m.id).length}
            <li>
              <div class="linha">
                <button class="abrir" onclick={() => (aberta = aberta === m.id ? null : m.id)} aria-expanded={aberta === m.id}>
                  <span class="mini" aria-hidden="true"><Miniatura {sala} item={g} inteira /></span>
                  <span>
                    <strong>{m.nome}</strong>
                    <small>{[m.criatura!.vd !== null && `VD ${m.criatura!.vd}`, m.pv && `${m.pv.max} PV`, m.defesa !== null && `Defesa ${m.defesa}`, m.acoes.length ? `${m.acoes.length} ${m.acoes.length === 1 ? 'ação' : 'ações'}` : 'sem ações'].filter(Boolean).join(' · ')}</small>
                  </span>
                </button>
                <button class="por" onclick={() => usar(m, { oculto, naOrdem })} disabled={ocupado} aria-label="Adicionar {m.nome} à mesa">
                  <Icone nome="mais" tamanho={14} /> <span class="nome">Adicionar</span>{#if quantas}<small>({quantas})</small>{/if}
                </button>
              </div>
              {#if aberta === m.id}
                <TextosAcoes acoes={m.acoes} />
                <FichaAmeaca ameaca={numerosDaCriatura(m.nome, m.criatura!)} />
                {#if m.criatura!.notas}<p class="notas">{m.criatura!.notas}</p>{/if}
                <div class="criar">
                  <button onclick={() => (editando = m)}><Icone nome="lapis" tamanho={14} /> Mudar</button>
                  <button onclick={() => copiar(m)}><Icone nome="copiar" tamanho={14} /> Fazer outra igual</button>
                  <button class="botao-perigo" onclick={() => apagar(m)} disabled={ocupado}><Icone nome="lixeira" tamanho={14} /> Apagar</button>
                </div>
              {/if}
            </li>
          {:else}
            <li>Nenhuma criatura com esse nome.</li>
          {/each}
        </ul>
      {:else}
        <p>As criaturas que você criar ficam salvas neste aparelho e servem em todas as suas campanhas. Elas também entram na cópia de segurança da mesa.</p>
      {/if}
    </div>
  </Modal>
{/if}

<style>
  .criaturas {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .criar {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .criar button {
    display: inline-flex;
    flex: 1 1 140px;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 44px;
  }
  .opcao {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: var(--space-2) 0;
    border-top: 1px solid var(--borda);
  }
  .linha {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .abrir {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    padding: var(--space-1);
    border-color: transparent;
    background: transparent;
    text-align: left;
  }
  .abrir > span:last-child {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .mini {
    display: grid;
    flex: none;
    grid-template: 100% / 100%;
    place-items: center;
    width: 44px;
    height: 44px;
  }
  small,
  p {
    margin: 0;
    color: var(--texto-suave);
    font-weight: 400;
  }
  .abrir small {
    display: block;
  }
  .notas {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .por {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 44px;
  }
  /* No celular o nome da criatura precisa do espaço: fica só o "+". */
  @media (max-width: 700px) {
    .por {
      min-width: 44px;
    }
    .por .nome {
      display: none;
    }
  }
</style>
