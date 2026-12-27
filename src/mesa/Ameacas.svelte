<script lang="ts">
  // Ameaças dos livros: procurar a criatura e pôr na mesa, já com PV, defesa, ataques e iniciativa.
  import { contemTexto } from '../lib/agentes'
  import { AMEACAS } from '../lib/catalogo/ameacas'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { tipoDaAmeaca } from '../lib/mesa/ameacas'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { elementoDe } from '../lib/temas'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import Simbolo from '../componentes/Simbolo.svelte'
  import FichaAmeaca from './FichaAmeaca.svelte'

  let {
    sala,
    ocupado,
    usar,
    copiar,
    fechar,
  }: { sala: SalaMestre; ocupado: boolean; usar: (a: AmeacaCatalogo, como: { oculto: boolean; naOrdem: boolean }) => void; /** Abre uma cópia para o mestre mudar e salvar. */ copiar: (a: AmeacaCatalogo) => void; fechar: () => void } = $props()

  const GRUPOS = [
    ...[...new Set(AMEACAS.flatMap((a) => a.elementos))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((nome) => ({ nome, tem: (a: AmeacaCatalogo) => a.elementos.includes(nome) })),
    { nome: 'Pessoas', tem: (a: AmeacaCatalogo) => a.tipo.startsWith('Pessoa') },
    { nome: 'Animais', tem: (a: AmeacaCatalogo) => a.tipo.startsWith('Animal') },
  ]

  let busca = $state('')
  let grupo = $state('')
  let ordem = $state<'nome' | 'vd'>('nome')
  let aberta = $state<string | null>(null)
  let oculto = $state(false)
  let naOrdem = $state(true)

  const achadas = $derived(
    AMEACAS.filter((a) => (!grupo || GRUPOS.find((g) => g.nome === grupo)!.tem(a)) && contemTexto(a.nome, busca)).sort((a, b) => (ordem === 'vd' ? a.vd - b.vd : 0) || a.nome.localeCompare(b.nome, 'pt-BR')),
  )
  const naMesa = (id: string) => sala.cena.tokens.filter((t) => t.ameaca === id).length
</script>

<Modal aberto titulo="Ameaças dos livros" onfechar={fechar}>
  <div class="ameacas">
    <div class="filtros">
      <input type="search" bind:value={busca} placeholder="Procurar pelo nome" aria-label="Procurar ameaça" />
      <select bind:value={grupo} aria-label="Mostrar">
        <option value="">Todas</option>
        {#each GRUPOS as g (g.nome)}<option>{g.nome}</option>{/each}
      </select>
      <select bind:value={ordem} aria-label="Ordem da lista">
        <option value="nome">Por nome</option>
        <option value="vd">Por VD</option>
      </select>
    </div>
    <div class="como">
      <label><input type="checkbox" bind:checked={naOrdem} /> Já entra na iniciativa, com o valor rolado</label>
      <label><input type="checkbox" bind:checked={oculto} /> Entra escondida dos jogadores</label>
    </div>
    <ul>
      {#each achadas as a (a.id)}
        {@const el = elementoDe(a.elementos.join(' '))}
        {@const quantas = naMesa(a.id)}
        <li>
          <div class="linha">
            <button class="abrir" onclick={() => (aberta = aberta === a.id ? null : a.id)} aria-expanded={aberta === a.id}>
              {#if el}<span class="simbolo" style:color="var(--el-{el})"><Simbolo elemento={el} tamanho={20} /></span>{/if}
              <span>
                <strong>{a.nome}</strong>
                <small>VD {a.vd} · {a.pv} PV · Defesa {a.defesa} · {tipoDaAmeaca(a.tipo)}{a.ataques.length ? '' : ' · sem ataques'}</small>
              </span>
            </button>
            <button class="por" onclick={() => usar(a, { oculto, naOrdem })} disabled={ocupado} aria-label="Adicionar {a.nome} à mesa">
              <Icone nome="mais" tamanho={14} /> <span class="nome">Adicionar</span>{#if quantas}<small>({quantas})</small>{/if}
            </button>
          </div>
          {#if aberta === a.id}
            <FichaAmeaca ameaca={a} />
            <button class="copiar" onclick={() => copiar(a)}><Icone nome="copiar" tamanho={14} /> Copiar para Minhas criaturas e mudar</button>
          {/if}
        </li>
      {:else}
        <li>Nenhuma ameaça com esse nome.</li>
      {/each}
    </ul>
  </div>
</Modal>

<style>
  .ameacas,
  .como {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .como {
    gap: var(--space-2);
  }
  .filtros {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .filtros input {
    flex: 1 1 220px;
    min-width: 0;
  }
  .filtros select {
    flex: 1 1 110px;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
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
  }
  .simbolo {
    display: flex;
    flex: none;
  }
  small {
    color: var(--texto-suave);
    font-weight: 400;
  }
  .abrir small {
    display: block;
  }
  .por {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    min-height: 40px;
  }
  .copiar {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--space-1);
    min-height: 40px;
  }
  /* No celular o nome da ameaça precisa do espaço: fica só o "+". */
  @media (max-width: 700px) {
    .por {
      justify-content: center;
      min-width: 44px;
      min-height: 44px;
    }
    .por .nome {
      display: none;
    }
  }
</style>
