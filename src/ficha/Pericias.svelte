<script lang="ts">
  // Lista para jogar: treinadas primeiro, tocar no nome abre a descrição e tocar no resto da linha rola.
  // O lápis troca pela tabela, onde se mudam atributo, treino e bônus.
  import { contemTexto } from '../lib/agentes'
  import { conta } from '../lib/conta.svelte'
  import { carregarDescricoes, descricaoDe, descricoes } from '../lib/descricoes.svelte'
  import { idPericia, paragrafos, separarTitulo } from '../lib/descricoesTexto'
  import { ficha } from '../lib/estado.svelte'
  import { rolarPericia } from '../lib/rolagens'
  import { ATRIBUTOS, GRAUS_TREINO, PERICIAS } from '../lib/regras'
  import Hacking from './Hacking.svelte'
  import Icone from '../componentes/Icone.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import BonusGuardados from './BonusGuardados.svelte'
  import Automaticas from './Automaticas.svelte'
  import CondicoesNoTeste from './CondicoesNoTeste.svelte'
  import { dadosComCondicoes } from '../lib/rolagens'
  import EscolhasDeClasse from './EscolhasDeClasse.svelte'
  import UsosDaPericia from './UsosDaPericia.svelte'
  import UsarNaRolagem from './UsarNaRolagem.svelte'
  import { nomesDoUso, periciasDoPerito } from '../lib/habilidadesClasse'

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)

  let editando = $state(false)
  let busca = $state('')
  let aberta = $state('')
  let hackeando = $state(false)
  /** Perícia com as opções das habilidades de classe à vista. */
  let usando = $state('')
  const doPerito = $derived(periciasDoPerito(agente))

  const achadas = $derived(PERICIAS.filter((p) => contemTexto(p.nome, busca)))
  const grupos = $derived(
    [
      { nome: 'Treinadas', lista: achadas.filter((p) => agente.skills[p.chave].training > 0) },
      { nome: 'Outras', lista: achadas.filter((p) => agente.skills[p.chave].training <= 0) },
    ].filter((g) => g.lista.length),
  )

  const sinal = (n: number) => (n > 0 ? `+${n}` : `${n}`)
  /** Com atributo 0, rola dois dados e fica com o pior. */
  const dados = (valor: number) => (valor > 0 ? `${valor}d20` : '2d20, o pior')

  function abrir(chave: string) {
    aberta = aberta === chave ? '' : chave
    if (aberta) carregarDescricoes()
  }
</script>

<section class="painel">
  <div class="topo">
    <h2 class="titulo-secao">Perícias</h2>
    <button class="botao-icone lapis" class:ativo={editando} aria-pressed={editando} onclick={() => (editando = !editando)} aria-label={editando ? 'Concluir edição das perícias' : 'Editar perícias'} title={editando ? 'Concluir edição' : 'Editar treino e bônus'}>
      <Icone nome={editando ? 'check' : 'lapis'} />
    </button>
  </div>
  <BonusGuardados />
  <Automaticas soNoCelular />
  <CondicoesNoTeste />
  <EscolhasDeClasse {editando} aoEditar={() => (editando = true)} />
  {#if calc.sobrecarregado}
    <p class="aviso-carga">Sobrecarregado: perícias marcadas com + sofrem penalidade de carga.</p>
  {/if}
  {#if editando}
  <table>
    <thead>
      <tr>
        <th><span class="sr-only">Rolar</span></th>
        <th class="esq">Perícia</th>
        <th>Dados</th>
        <th>Bônus</th>
        <th>Treino</th>
        <th>Outros</th>
      </tr>
    </thead>
    <tbody>
      {#each PERICIAS as def (def.chave)}
        {@const p = agente.skills[def.chave]}
        {@const c = calc.pericias[def.chave]}
        <tr class="treino-{p.training}">
          <td>
            <button class="botao-icone rolar" onclick={() => rolarPericia(def.chave)} title="Rolar {def.nome}">
              <Icone nome="d20" tamanho={18} />
            </button>
          </td>
          <td class="esq nome">
            {def.nome}{#if def.carga}<sup title="Penalidade de carga">+</sup>{/if}{#if def.somenteTreinada}<sup
                title="Somente treinada">*</sup
              >{/if}
          </td>
          <td>
            <select bind:value={p.attr} aria-label="Atributo de {def.nome}" title="{c.valorAtributo}d20">
              {#each ATRIBUTOS as a (a)}<option value={a}>({a})</option>{/each}
            </select>
          </td>
          <td class="bonus">({sinal(c.bonus)})</td>
          <td>
            <select bind:value={p.training} aria-label="Treino em {def.nome}">
              {#each GRAUS_TREINO as g (g.valor)}<option value={g.valor} title={g.nome}>{g.valor}</option>{/each}
            </select>
          </td>
          <td>
            <CampoNumero bind:valor={p.other} aria-label="Outros bônus de {def.nome}" class="outros" />
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
  {:else}
    <input class="filtro" type="search" placeholder="Buscar perícia" bind:value={busca} aria-label="Buscar perícia" />
    {#each grupos as g (g.nome)}
      <h3 class="grupo">{g.nome}</h3>
      <ul class="lista">
        {#each g.lista as def (def.chave)}
          {@const p = agente.skills[def.chave]}
          {@const c = calc.pericias[def.chave]}
          {@const usos = nomesDoUso(agente, def.chave)}
          {@const rola = dadosComCondicoes(def.chave)}
          <li class="treino-{p.training}">
            <div class="linha">
              <button class="nome-pericia" aria-expanded={aberta === def.chave} onclick={() => abrir(def.chave)} title="Ver a descrição">
                <span>{def.nome}{#if def.carga}<sup title="Penalidade de carga">+</sup>{/if}{#if def.somenteTreinada}<sup title="Somente treinada">*</sup>{/if}</span>
                <span class="seta"><Icone nome="chevron" tamanho={14} /></span>
              </button>
              {#if usos.length}
                <button class="usos" class:perito={doPerito.includes(def.chave)} aria-expanded={usando === def.chave} onclick={() => (usando = usando === def.chave ? '' : def.chave)} aria-label="Usar {usos.join(' ou ')} em {def.nome}" title={usos.join(', ')}>
                  <Icone nome="raio" tamanho={18} />
                </button>
              {/if}
              <button class="rolar-pericia" onclick={() => rolarPericia(def.chave)} title="Rolar {def.nome}" aria-label="Rolar {def.nome}: {dados(rola)}, bônus {c.bonus}">
                <small class:menos={rola < c.valorAtributo}>{dados(rola)} · {c.atributo}</small>
                <strong>{c.bonus >= 0 ? '+' : ''}{c.bonus}</strong>
                <Icone nome="d20" tamanho={20} />
              </button>
            </div>
            {#if usos.length && usando === def.chave}
              <div class="opcoes-uso"><UsarNaRolagem pericia={def.chave} /></div>
            {/if}
            {#if aberta === def.chave}
              {@const texto = descricaoDe(idPericia(def.chave))}
              <div class="descricao">
                {#if c.origens.length}<p><strong>Já somado:</strong> {c.origens.join(', ')}</p>{/if}
                {#if def.chave === 'tecnologia' && p.training > 0 && !ficha.somenteLeitura}<p><button class="hackear" onclick={() => (hackeando = true)}><Icone nome="efeito" tamanho={16} /> Cena de hacking</button></p>{/if}
                {#if !ficha.somenteLeitura}<UsosDaPericia pericia={def.chave} />{/if}
                {#if texto}
                  {#each paragrafos(texto) as par, i (i)}
                    {@const { titulo, resto } = separarTitulo(par, i)}
                    <p>{#if titulo}<strong>{titulo}</strong>{' '}{/if}{resto}</p>
                  {/each}
                {:else if descricoes.carregando}
                  <p>Carregando a descrição…</p>
                {:else if descricoes.erro}
                  <p>Não deu para carregar a descrição: {descricoes.erro}</p>
                {:else if !conta.permitido}
                  <p>Entre com a sua conta para ver a descrição.</p>
                {:else}
                  <p>Esta perícia ainda está sem descrição na conta do grupo.</p>
                {/if}
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <p class="vazio">Nenhuma perícia encontrada.</p>
    {/each}
  {/if}
  <p class="legenda">
    <span>+ Penalidade de carga.</span>
    <span>* Somente treinada.</span>
    {#if !editando && PERICIAS.some((p) => nomesDoUso(agente, p.chave).length)}<span><Icone nome="raio" tamanho={12} /> Usar habilidade de classe.</span>{/if}
    <span class="cores">
      {#each GRAUS_TREINO as g (g.valor)}<span class="treino-{g.valor}">● {g.nome}</span>{/each}
    </span>
  </p>
</section>
<Hacking aberto={hackeando} onfechar={() => (hackeando = false)} />

<style>
  .topo {
    display: flex;
    justify-content: space-between;
    align-items: start;
  }
  .lapis {
    min-width: 44px;
    min-height: 44px;
    margin: -10px -10px 0 0;
  }
  .lapis.ativo {
    color: var(--destaque-forte);
  }
  .filtro {
    min-height: 40px;
  }
  .grupo {
    margin: var(--space-3) 0 0;
    color: var(--texto-suave);
    font-size: var(--texto-p);
  }
  .lista {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .lista li {
    border-bottom: 1px solid var(--borda);
  }
  .linha {
    display: flex;
    align-items: stretch;
  }
  .linha button {
    display: flex;
    align-items: center;
    min-height: 44px;
    border: none;
    background: none;
  }
  .linha button:hover {
    background: var(--bg-hover);
  }
  .nome-pericia {
    flex: 1;
    min-width: 0;
    gap: var(--space-1);
    padding: 0 var(--space-1);
    color: var(--cor-treino);
    font-size: 15.5px;
    font-weight: 600;
    text-align: left;
  }
  .seta {
    display: inline-grid;
    color: var(--texto-fraco);
    transform: rotate(-90deg);
    transition: transform 0.15s;
  }
  [aria-expanded='true'] .seta {
    transform: none;
  }
  .rolar-pericia {
    gap: var(--space-2);
    padding: 0 var(--space-1) 0 var(--space-3);
  }
  .rolar-pericia small {
    color: var(--texto-suave);
    white-space: nowrap;
  }
  .rolar-pericia strong {
    min-width: 34px;
    color: var(--cor-treino);
    font-size: 17px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .rolar-pericia :global(svg) {
    color: var(--destaque-forte);
  }
  .linha .usos {
    flex: none;
    justify-content: center;
    width: 40px;
    padding: 0;
    color: var(--texto-fraco);
  }
  .linha .usos.perito,
  .linha .usos[aria-expanded='true'] {
    color: var(--destaque-forte);
  }
  .linha .usos.perito :global(svg) {
    fill: currentColor;
  }
  .opcoes-uso {
    padding: var(--space-1) 0 var(--space-3);
  }
  .hackear {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
  }
  .descricao {
    padding: var(--space-1) var(--space-1) var(--space-2);
    color: var(--texto-suave);
    line-height: 1.5;
  }
  .descricao strong {
    color: var(--texto);
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    font-size: var(--texto-p);
    font-weight: 500;
    color: var(--texto-fraco);
    padding: var(--space-1);
  }
  td {
    padding: 2px var(--space-1);
    text-align: center;
    border-top: 1px solid var(--borda);
  }
  .esq {
    text-align: left;
  }
  .nome {
    font-weight: 500;
    color: var(--cor-treino);
    width: 100%;
  }
  sup {
    color: var(--texto-fraco);
    margin-left: 1px;
  }
  .bonus {
    font-weight: 700;
    color: var(--cor-treino);
    white-space: nowrap;
  }
  select {
    background: transparent;
    border-color: transparent;
    padding: 2px;
    color: var(--cor-treino);
  }
  select:hover {
    border-color: var(--borda);
  }
  td :global(.outros) {
    width: 3.2em;
    text-align: center;
    padding: 2px;
  }
  .rolar {
    color: var(--destaque-forte);
  }
  tr:hover td {
    background: var(--bg-hover);
  }
  .rolar:hover:not(:disabled) {
    color: var(--sobre-destaque);
    background: var(--destaque);
  }
  tr,
  .lista li,
  .cores {
    --cor-treino: var(--treino-0);
  }
  .treino-5 {
    --cor-treino: var(--treino-5);
  }
  .treino-10 {
    --cor-treino: var(--treino-10);
  }
  .treino-15 {
    --cor-treino: var(--treino-15);
  }
  .legenda {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin-top: var(--space-3);
    font-size: var(--texto-p);
    color: var(--texto-fraco);
  }
  .cores {
    display: flex;
    gap: var(--space-3);
  }
  .cores span {
    color: var(--cor-treino);
  }
  @media (max-width: 480px) {
    table {
      font-size: var(--texto-p);
    }
    th {
      letter-spacing: 0;
      padding: var(--space-1) 1px;
    }
    td {
      padding: 2px 1px;
    }
    select {
      padding: 2px 0;
    }
    td :global(.outros) {
      width: 2.6em;
    }
    .rolar {
      min-width: 24px;
    }
  }
  .aviso-carga {
    font-size: var(--texto-p);
    color: var(--aviso);
  }
  .menos {
    color: var(--aviso);
  }
</style>
