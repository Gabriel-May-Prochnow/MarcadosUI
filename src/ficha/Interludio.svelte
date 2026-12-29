<script lang="ts">
  // Janela do interlúdio: qualidade do descanso, até duas ações e o que cada uma dá.
  import { ficha } from '../lib/estado.svelte'
  import {
    ACOES_POR_INTERLUDIO,
    BONUS_GUARDADOS,
    DESCANSOS,
    PRATOS,
    PRATOS_COM_PD,
    circuloDoNex,
    selosDaFicha,
    contarAcoes,
    ganhosDoInterludio,
    itensQueAtrapalham,
    limiteDoBonus,
    novoInterludio,
    recuperar,
  } from '../lib/interludio'
  import type { ChaveRecurso } from '../lib/esquema'
  import { ritualDoCatalogo, type RitualCatalogo } from '../lib/catalogo'
  import { dtParaAprender, pontosPresos } from '../lib/conjuracaoComplexa'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import { NOMES_ATRIBUTOS, PERICIAS, nomePericia } from '../lib/regras'
  import { recursoDoGasto } from '../lib/gasto'
  import { fazerInterludio } from '../lib/rolagens'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import Icone from '../componentes/Icone.svelte'
  import Contagem from '../criacao/Contagem.svelte'

  let { aberto, onfechar }: { aberto: boolean; onfechar: () => void } = $props()

  const agente = $derived(ficha.agente!)
  const calc = $derived(ficha.calc!)
  let i = $state(novoInterludio())
  $effect(() => {
    if (aberto) {
      i = novoInterludio()
      aba = 'descanso'
    }
  })

  let aba = $state<'descanso' | 'outros'>('descanso')
  let catalogo = $state(false)
  const circulo = $derived(circuloDoNex(agente.nex))
  const selos = $derived(selosDaFicha(agente))
  const conhecidos = $derived(new Set(agente.rituals.list.map((r) => r.catalogId).filter(Boolean)))
  function estudar(r: RitualCatalogo) {
    i.aprender.push({ ritual: { ...ritualDoCatalogo(r), description: descricaoDe(r.id) }, selo: '' })
    catalogo = false
  }

  const semSanidade = $derived(agente.optionalRules.determination)
  const acoes = $derived(contarAcoes(i))
  const ganhos = $derived(ganhosDoInterludio(i, calc.limitePe, semSanidade))
  const atrapalham = $derived(itensQueAtrapalham(agente))

  /** Como cada recurso fica: "12 → 20". */
  const recuperacao = $derived(
    (
      [
        { chave: 'pv', nome: 'Vida', ganho: ganhos.pv, vale: i.dormir },
        { chave: 'pe', nome: 'Esforço', ganho: ganhos.pe, vale: i.dormir && !semSanidade },
        { chave: 'san', nome: 'Sanidade', ganho: ganhos.san, vale: i.relaxar && !semSanidade },
        { chave: 'pd', nome: 'Determinação', ganho: ganhos.pd, vale: i.relaxar && semSanidade },
      ] satisfies { chave: ChaveRecurso; nome: string; ganho: number; vale: boolean }[]
    )
      .filter((r) => r.vale)
      .map((r) => {
        const antes = agente.resources[r.chave].current
        const max = Math.max(0, calc[r.chave].max - (r.chave === recursoDoGasto(agente).chave ? pontosPresos(agente) : 0))
        return { ...r, antes, depois: recuperar(antes, r.ganho, max), max }
      }),
  )
  const guardar = $derived(
    BONUS_GUARDADOS.map((b) => {
      const quer = b.chave === 'exercise' ? i.exercitar : i.ler
      const limite = limiteDoBonus(agente, b.chave)
      return { ...b, limitado: b.limite, quer, tem: agente.restBonuses[b.chave], limite, naoCabe: quer > 0 && agente.restBonuses[b.chave] + quer > limite }
    }),
  )

  /** Mais usada em investigação entre as treinadas; a pessoa troca. */
  const sugerida = () => (agente.skills.investigacao?.training ? 'investigacao' : (PERICIAS.find((p) => agente.skills[p.chave].training > 0)?.chave ?? 'investigacao'))

  function confirmar() {
    fazerInterludio($state.snapshot(i))
    onfechar()
  }
</script>

{#snippet repetir(nome: string, vezes: number, mudar: (n: number) => void)}
  <div class="vezes">
    <button type="button" onclick={() => mudar(vezes - 1)} disabled={!vezes} aria-label="{nome}: tirar uma vez">−</button>
    <b aria-label="{nome}: {vezes} vezes">{vezes}</b>
    <button type="button" onclick={() => mudar(vezes + 1)} aria-label="{nome}: mais uma vez">+</button>
  </div>
{/snippet}

<Modal {aberto} {onfechar} titulo="Interlúdio" largura="560px">
  <div class="abas" role="tablist" aria-label="Partes do interlúdio">
    <button role="tab" aria-selected={aba === 'descanso'} onclick={() => (aba = 'descanso')}>Descanso</button>
    <button role="tab" aria-selected={aba === 'outros'} onclick={() => (aba = 'outros')}>Outros{i.aprender.length ? ` (${i.aprender.length})` : ''}</button>
  </div>
  {#if aba === 'outros'}
    <div class="titulo-acoes">
      <span class="rotulo">Aprender um ritual</span>
      <Contagem tem={acoes} total={ACOES_POR_INTERLUDIO} um="ação" varios="ações" />
    </div>
    <p class="fraco">Cada tentativa gasta uma ação e pede um teste de Ocultismo: DT 20 no 1º círculo, 25 no 2º, 30 no 3º e 35 no 4º. É preciso ter o texto do ritual, um objeto ligado a ele ou um selo paranormal.</p>
    <ul class="acoes">
      {#each i.aprender as e, n (n)}
        <li class="feita">
          <div class="cabeca">
            <span><strong>{e.ritual.name}</strong><small>{e.ritual.element} {e.ritual.circle} · DT {dtParaAprender(e.ritual.circle)}</small></span>
            <button class="tirar" onclick={() => (i.aprender = i.aprender.filter((_, x) => x !== n))} aria-label="Não estudar {e.ritual.name}">Tirar</button>
          </div>
          {#if e.ritual.circle > circulo}<p class="opcao aviso">No NEX {agente.nex}%, um ocultista só chega ao {circulo}º círculo. Confirme com o mestre.</p>{/if}
          {#if selos.length}
            <label class="opcao">De onde
              <select bind:value={e.selo} aria-label="De onde estudar {e.ritual.name}">
                <option value="">Texto ou objeto do ritual</option>
                {#each selos as s (s.id)}<option value={s.id}>{s.name}: some, passe ou não</option>{/each}
              </select>
            </label>
          {/if}
        </li>
      {/each}
    </ul>
    <button class="estudar" onclick={() => (catalogo = true)}><Icone nome="livro" tamanho={14} /> {i.aprender.length ? 'Estudar mais um' : 'Escolher o ritual'}</button>
  {:else}
  <fieldset class="descansos">
    <legend class="rotulo">Qualidade do descanso</legend>
    {#each DESCANSOS as d (d.chave)}
      <label class:escolhido={i.descanso === d.chave}>
        <input type="radio" name="descanso" value={d.chave} bind:group={i.descanso} />
        <strong>{d.nome}</strong>
        <small>{d.exemplo} · {d.efeito}</small>
      </label>
    {/each}
  </fieldset>

  <div class="titulo-acoes">
    <span class="rotulo">O que você faz</span>
    <Contagem tem={acoes} total={ACOES_POR_INTERLUDIO} um="ação" varios="ações" />
  </div>

  <ul class="acoes">
    <li class:feita={i.dormir}>
      <label class="cabeca">
        <input type="checkbox" bind:checked={i.dormir} />
        <span><strong>Dormir</strong><small>{semSanidade ? 'Recupera Vida' : 'Recupera Vida e Esforço'}</small></span>
      </label>
      {#if i.dormir}
        <label class="opcao marcar"><input type="checkbox" bind:checked={i.cuidados} /> Tratado com Cuidados Prolongados (Medicina): dobro de Vida</label>
      {/if}
    </li>
    <li class:feita={i.relaxar}>
      <label class="cabeca">
        <input type="checkbox" bind:checked={i.relaxar} />
        <span><strong>Relaxar</strong><small>{semSanidade ? 'Recupera Determinação' : 'Recupera Sanidade'}</small></span>
      </label>
      {#if i.relaxar}
        <label class="opcao">Quantos relaxam juntos, com você <CampoNumero bind:valor={i.juntos} min={1} max={20} /></label>
      {/if}
    </li>
    <li class:feita={i.alimentar}>
      <label class="cabeca">
        <input type="checkbox" bind:checked={i.alimentar} />
        <span><strong>Alimentar-se</strong><small>Um prato que melhora outra ação</small></span>
      </label>
      {#if i.alimentar}
        <label class="opcao">Prato
          <select bind:value={i.prato} aria-label="Prato">
            {#each PRATOS as p (p.chave)}<option value={p.chave}>{p.nome}: {(semSanidade && PRATOS_COM_PD[p.chave]) || p.efeito}</option>{/each}
          </select>
        </label>
        <label class="opcao">Segundo prato (só com Ingrediente Secreto no grupo)
          <select bind:value={i.segundoPrato} aria-label="Segundo prato">
            <option value="">Nenhum</option>
            {#each PRATOS as p (p.chave)}<option value={p.chave}>{p.nome}: {(semSanidade && PRATOS_COM_PD[p.chave]) || p.efeito}</option>{/each}
          </select>
        </label>
      {/if}
    </li>
    {#each guardar as b (b.chave)}
      {@const nome = b.chave === 'exercise' ? 'Exercitar-se' : 'Ler'}
      <li class:feita={b.quer}>
        <div class="cabeca">
          <span><strong>{nome}</strong><small>Guarda +1d6 para um teste de {b.atributos.join(', ')} ({b.tem} de {b.limite})</small></span>
          {@render repetir(nome, b.quer, (n) => (b.chave === 'exercise' ? (i.exercitar = n) : (i.ler = n)))}
        </div>
        {#if b.naoCabe}<p class="opcao aviso">Você só guarda {b.limite} (o seu {NOMES_ATRIBUTOS[b.limitado]}): o que passar se perde.</p>{/if}
      </li>
    {/each}
    <li class:feita={i.revisar.length}>
      <div class="cabeca">
        <span><strong>Revisar caso</strong><small>Teste para achar uma pista que passou{ganhos.revisar ? `, com +${ganhos.revisar}` : ''}</small></span>
        {@render repetir('Revisar caso', i.revisar.length, (n) => (i.revisar = n > i.revisar.length ? [...i.revisar, sugerida()] : i.revisar.slice(0, n)))}
      </div>
      {#each i.revisar as _, n (n)}
        <label class="opcao">Perícia do teste
          <select bind:value={i.revisar[n]} aria-label="Perícia do teste {n + 1}">
            {#each PERICIAS as p (p.chave)}<option value={p.chave}>{nomePericia(p.chave)}</option>{/each}
          </select>
        </label>
      {/each}
    </li>
    <li class:feita={i.manutencao}>
      <div class="cabeca">
        <span><strong>Manutenção</strong><small>Conserta um item quebrado</small></span>
        {@render repetir('Manutenção', i.manutencao, (n) => (i.manutencao = n))}
      </div>
    </li>
  </ul>

  {/if}
  {#if i.dormir || i.relaxar}
    {#each atrapalham as texto (texto)}<p class="aviso">{texto}</p>{/each}
  {/if}
  {#if acoes > ACOES_POR_INTERLUDIO}
    <p class="aviso">Pela regra são até {ACOES_POR_INTERLUDIO} ações por interlúdio. Confirme com o mestre.</p>
  {/if}

  {#if recuperacao.length || ganhos.temporarios}
    <dl class="resultado">
      {#each recuperacao as r (r.chave)}
        <div>
          <dt>{r.nome}</dt>
          <dd><strong>+{r.ganho}</strong> {r.antes} → {r.depois}{r.depois === r.max ? ' (cheio)' : ''}</dd>
        </div>
      {/each}
      {#if ganhos.temporarios}<div><dt>PD temporários</dt><dd><strong>+{ganhos.temporarios}</strong></dd></div>{/if}
    </dl>
  {/if}

  {#snippet rodape()}
    <button onclick={onfechar}>Cancelar</button>
    <button class="botao-primario" onclick={confirmar} disabled={!acoes}><Icone nome="check" tamanho={14} /> Fazer interlúdio</button>
  {/snippet}
</Modal>

<CatalogoRituais aberto={catalogo} titulo="Que ritual você estuda?" verbo="Estudar" onfechar={() => (catalogo = false)} jaAdicionados={conhecidos} onadicionar={estudar} />

<style>
  .abas {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-bottom: var(--space-3);
  }
  .abas button {
    min-height: 44px;
  }
  .abas [aria-selected='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .fraco {
    margin: 0 0 var(--space-3);
    color: var(--texto-suave);
  }
  .tirar,
  .estudar {
    min-height: 44px;
  }
  .estudar {
    width: 100%;
    margin-bottom: var(--space-3);
  }
  fieldset {
    border: none;
    margin: 0 0 var(--space-4);
    padding: 0;
  }
  legend {
    margin-bottom: var(--space-1);
    padding: 0;
  }
  .descansos {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .descansos label {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 56px;
    padding: var(--space-1) var(--space-3);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    background: var(--bg-campo);
    cursor: pointer;
  }
  .descansos .escolhido {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 14%, var(--bg-campo));
  }
  .descansos label:focus-within {
    outline: 2px solid var(--destaque-forte);
    outline-offset: 2px;
  }
  .descansos input {
    position: absolute;
    opacity: 0;
  }
  small {
    color: var(--texto-suave);
  }
  .titulo-acoes {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-1);
  }
  .acoes {
    list-style: none;
    margin: 0 0 var(--space-3);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .acoes li {
    border: 1px solid var(--borda);
    border-radius: var(--raio);
    padding: 0 var(--space-3);
  }
  .feita {
    border-color: var(--destaque);
  }
  .cabeca {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 56px;
    padding: var(--space-1) 0;
  }
  .cabeca > span {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .cabeca > input {
    width: 20px;
    height: 20px;
  }
  .vezes {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .vezes button {
    width: 44px;
    height: 44px;
    padding: 0;
    font-size: var(--texto-g);
  }
  .vezes b {
    min-width: 1ch;
    text-align: center;
  }
  .opcao {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    padding: 0 0 var(--space-3);
    font-size: var(--texto-p);
  }
  .marcar {
    flex-wrap: nowrap;
  }
  .marcar input {
    flex: none;
  }
  .opcao select {
    flex: 1 1 100%;
    min-width: 0;
    min-height: 44px;
  }
  .opcao :global(input[type='number']) {
    width: 4em;
    min-height: 44px;
  }
  .aviso {
    color: var(--aviso);
    font-size: var(--texto-p);
    margin: 0 0 var(--space-3);
  }
  .opcao.aviso {
    margin: 0;
  }
  .resultado {
    margin: 0;
    padding: var(--space-3);
    border-radius: var(--raio);
    background: var(--bg-campo);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .resultado div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-2);
  }
  dd {
    margin: 0;
  }
</style>
