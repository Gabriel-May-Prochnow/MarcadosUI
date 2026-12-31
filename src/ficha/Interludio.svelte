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
    dadoDoBonus,
    dadosDoMuniciador,
    atributosDoBonus,
    selosDaFicha,
    contarAcoes,
    ganhosDoInterludio,
    itensQueAtrapalham,
    limiteDoBonus,
    novoInterludio,
    margemDoEnsaio,
    recuperar,
  } from '../lib/interludio'
  import type { ChaveRecurso } from '../lib/esquema'
  import { ritualDoCatalogo, type RitualCatalogo } from '../lib/catalogo'
  import { dtParaAprender, pontosPresos } from '../lib/conjuracaoComplexa'
  import { descricaoDe } from '../lib/descricoes.svelte'
  import { achar } from '../lib/efeitoRolagem'
  import { custoDoFarmaceutico, daParaFabricar, dtParaFabricar, novaFabricacao } from '../lib/fabricar'
  import { DT_FOLGA, INTERESSES, novaFolga } from '../lib/folga'
  import { ehMunicao } from '../lib/municao'
  import { ordenarPorNome } from '../lib/agentes'
  import { contaDoRitual } from '../lib/conjurar'
  import { maximoDeSelos, sabeFazerSelos, selosFeitos, selosPorAcao } from '../lib/selos'
  import CatalogoItens from '../componentes/CatalogoItens.svelte'
  import CatalogoRituais from '../componentes/CatalogoRituais.svelte'
  import { NOMES_ATRIBUTOS, PERICIAS, nomePericia } from '../lib/regras'
  import { recursoDoGasto } from '../lib/gasto'
  import { fazerFolga, fazerInterludio } from '../lib/rolagens'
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
      folga = novaFolga()
      aba = 'descanso'
    }
  })

  let aba = $state<'descanso' | 'outros' | 'folga'>('descanso')
  let folga = $state(novaFolga())
  let catalogoItens = $state(false)
  /** Selos: quantos ainda cabem, e o ritual que vai no próximo. */
  const cabemSelos = $derived(maximoDeSelos(agente) - selosFeitos(agente))
  const rituaisParaSelo = $derived(ordenarPorNome(agente.rituals.list, (r) => r.name))
  let paraSelar = $state('')
  const nomeDoRitual = (id: string) => agente.rituals.list.find((r) => r.id === id)?.name || 'Ritual'
  const precoDoSelo = (id: string) => {
    const r = agente.rituals.list.find((x) => x.id === id)
    return r ? contaDoRitual(agente, r, 'normal').custo : 0
  }
  const tem = (titulo: string) => !!achar(agente, titulo)
  const municoes = $derived(agente.inventory.items.filter(ehMunicao))
  const temManual = $derived(agente.inventory.items.filter((x) => x.catalogId === 'manual-operacional'))
  const semProfissao = $derived(!agente.skills.profissao?.training)
  function lerManual(pericia: string) {
    i.manual = pericia
    i.manualAprimorado = temManual.some((x) => x.mods.some((m) => m.name === 'Aprimorado'))
  }
  let catalogo = $state(false)
  const circulo = $derived(circuloDoNex(agente.nex))
  const selos = $derived(selosDaFicha(agente))
  const conhecidos = $derived(new Set(agente.rituals.list.map((r) => r.catalogId).filter(Boolean)))
  function estudar(r: RitualCatalogo) {
    i.aprender.push({ ritual: { ...ritualDoCatalogo(r), description: descricaoDe(r.id) }, selo: '' })
    catalogo = false
  }

  const semSanidade = $derived(agente.optionalRules.determination)
  const acoes = $derived(contarAcoes(i, agente))
  const ganhos = $derived(ganhosDoInterludio(i, calc.limitePe, semSanidade, agente.inventory.items.some((x) => x.catalogId === 'notebook')))
  const atrapalham = $derived(itensQueAtrapalham(agente))

  /** Como cada recurso fica: "12 → 20". */
  const recuperacao = $derived(
    (
      [
        { chave: 'pv', nome: 'Vida', ganho: ganhos.pv, vale: i.dormir },
        { chave: 'pe', nome: 'Esforço', ganho: ganhos.pe, vale: (i.dormir || i.meditar) && !semSanidade },
        { chave: 'san', nome: 'Sanidade', ganho: ganhos.san, vale: i.relaxar && !semSanidade },
        { chave: 'pd', nome: 'Determinação', ganho: ganhos.pd, vale: (i.relaxar || i.meditar) && semSanidade },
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
    BONUS_GUARDADOS.filter((b) => b.limite !== null).map((b) => {
      const quer = b.chave === 'exercise' ? i.exercitar : i.ler
      const limite = limiteDoBonus(agente, b.chave)
      return { ...b, limitado: b.limite!, quer, tem: agente.restBonuses[b.chave], limite, naoCabe: quer > 0 && agente.restBonuses[b.chave] + quer > limite }
    }),
  )

  /** Mais usada em investigação entre as treinadas; a pessoa troca. */
  const sugerida = () => (agente.skills.investigacao?.training ? 'investigacao' : (PERICIAS.find((p) => agente.skills[p.chave].training > 0)?.chave ?? 'investigacao'))

  function confirmar() {
    if (aba === 'folga') fazerFolga($state.snapshot(folga))
    else void fazerInterludio($state.snapshot(i))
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
    <button role="tab" aria-selected={aba === 'outros'} onclick={() => (aba = 'outros')}>Outros{i.aprender.length + i.fabricar.length + i.selar.length ? ` (${i.aprender.length + i.fabricar.length + i.selar.length})` : ''}</button>
    <button role="tab" aria-selected={aba === 'folga'} onclick={() => (aba = 'folga')}>Folga</button>
  </div>
  {#if aba === 'folga'}
    <p class="fraco">Entre uma missão e outra: um interesse pessoal e dois testes, DT {DT_FOLGA}. O que ele rende vale até o fim da próxima missão.</p>
    <fieldset class="descansos">
      <legend class="rotulo">Interesse</legend>
      {#each INTERESSES as x (x.chave)}
        <label class:escolhido={folga.interesse === x.chave}>
          <input type="radio" name="interesse" value={x.chave} checked={folga.interesse === x.chave} onchange={() => (folga = { ...folga, interesse: x.chave, pericias: x.chave === 'relacionamento' ? ['atualidades', 'diplomacia'] : [x.chave === 'trabalho' ? 'profissao' : 'atletismo', ''] })} />
          <strong>{x.nome}</strong>
          <small>{x.resumo}</small>
        </label>
      {/each}
    </fieldset>
    {#each folga.interesse === 'relacionamento' ? [0, 1] : [0] as n (n)}
      <label class="opcao">{folga.interesse === 'relacionamento' ? `${n + 1}ª perícia` : 'Perícia, nos dois testes'}
        <select bind:value={folga.pericias[n]} aria-label="{n + 1}ª perícia da folga">
          {#each PERICIAS as p (p.chave)}<option value={p.chave} disabled={folga.interesse === 'relacionamento' && folga.pericias[1 - n] === p.chave}>{nomePericia(p.chave)}</option>{/each}
        </select>
      </label>
    {/each}
    <label class="opcao">Ações de interlúdio dedicadas a ele na missão (+2 cada) <CampoNumero bind:valor={folga.dedicadas} min={0} max={20} /></label>
  {:else if aba === 'outros'}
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
    {#if !tem('ensaio')}
      <label class="ensaio">Ensaiar com alguém da trilha Performático
        <select value={i.ensaio} onchange={(e) => (i.ensaio = Number(e.currentTarget.value))} aria-label="Ensaiar com alguém da trilha Performático">
          <option value={0}>Não</option>
          {#each [[1, 10], [2, 40], [3, 65], [4, 99]] as [m, nex] (m)}<option value={m}>+{m} na margem (NEX {nex}% de quem ensaia)</option>{/each}
        </select>
      </label>
    {/if}
    <span class="rotulo">Fabricar um item</span>
    <p class="fraco">Teste de Profissão: DT 15, mais 5 por categoria. Uma ação para munição, explosivo e consumível; duas para o resto.</p>
    <ul class="acoes">
      {#each i.fabricar as f, n (n)}
        <li class="feita">
          <div class="cabeca">
            <span><strong>{f.nome}</strong><small>{f.farmaceutico ? `Farmacêutico de Campo: ${custoDoFarmaceutico(f)} ${recursoDoGasto(agente).sigla}, sem teste` : `DT ${dtParaFabricar(f)}${f.semKit ? ', com −5 sem o kit' : ''}`}</small></span>
            <button class="tirar" onclick={() => (i.fabricar = i.fabricar.filter((_, x) => x !== n))} aria-label="Não fabricar {f.nome}">Tirar</button>
          </div>
          {#if tem('farmaceutico de campo') && f.remedio}
            <label class="opcao marcar"><input type="checkbox" bind:checked={f.farmaceutico} /> Farmacêutico de Campo: paga em vez de testar. O primeiro não gasta ação</label>
          {/if}
          {#if !f.farmaceutico}
            {#if !f.consumivel}<label class="opcao marcar"><input type="checkbox" bind:checked={f.improvisado} /> Improvisado: DT 5 a menos, e dura uma cena</label>{/if}
            <label class="opcao marcar"><input type="checkbox" checked={!f.semKit} onchange={(e) => (f.semKit = !e.currentTarget.checked)} /> Tenho o kit da profissão</label>
          {/if}
        </li>
      {/each}
    </ul>
    {#if semProfissao && i.fabricar.some((f) => !f.farmaceutico)}<p class="aviso">Pela regra, só quem é treinado em Profissão fabrica. Confirme com o mestre.</p>{/if}
    <button class="estudar" onclick={() => (catalogoItens = true)}><Icone nome="livro" tamanho={14} /> {i.fabricar.length ? 'Fabricar mais um' : 'Escolher o item'}</button>
    {#if sabeFazerSelos(agente)}
      <span class="rotulo">Criar selos</span>
      <p class="fraco">{selosPorAcao(agente) > 1 ? `Até ${selosPorAcao(agente)} selos por ação.` : 'Uma ação por selo.'} Cada um custa o mesmo que conjurar o ritual. Você já tem {selosFeitos(agente)} de {maximoDeSelos(agente)}.</p>
      <ul class="acoes">
        {#each i.selar as id, n (n)}
          <li class="feita">
            <div class="cabeca">
              <span><strong>{nomeDoRitual(id)}</strong><small>{precoDoSelo(id)} {recursoDoGasto(agente).sigla}</small></span>
              <button class="tirar" onclick={() => (i.selar = i.selar.filter((_, x) => x !== n))} aria-label="Não selar {nomeDoRitual(id)}">Tirar</button>
            </div>
          </li>
        {/each}
      </ul>
      {#if i.selar.length > cabemSelos}<p class="aviso">Pela regra, você mantém até {maximoDeSelos(agente)} selos ao mesmo tempo. Confirme com o mestre.</p>{/if}
      {#if rituaisParaSelo.length}
        <select class="estudar" bind:value={paraSelar} onchange={() => (paraSelar && i.selar.push(paraSelar), (paraSelar = ''))} aria-label="Ritual do selo">
          <option value="">Escolher o ritual do selo</option>
          {#each rituaisParaSelo as r (r.id)}<option value={r.id}>{r.name}</option>{/each}
        </select>
      {:else}<p class="fraco">Só dá para selar rituais que você conhece.</p>{/if}
    {/if}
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
        {#if tem('drone em interludio')}<label class="opcao marcar"><input type="checkbox" bind:checked={i.drone} /> Drone de vigia, 3 {recursoDoGasto(agente).sigla}: +2 {semSanidade ? 'de Vida' : 'de Vida e de Esforço'} ao dormir</label>{/if}
        {#if tem('terrores noturnos')}<p class="opcao">Terrores Noturnos: o 1d100 rola sozinho antes.</p>{/if}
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
    {#if tem('meditacao ocultista')}
      <li class:feita={i.meditar}>
        <label class="cabeca">
          <input type="checkbox" bind:checked={i.meditar} />
          <span><strong>Meditar</strong><small>Recupera {semSanidade ? 'Determinação' : 'Esforço'}: o dobro do limite por turno</small></span>
        </label>
      </li>
    {/if}
    {#if tem('ensaio')}
      <li class:feita={i.ensaio > 0}>
        <label class="cabeca">
          <input type="checkbox" checked={i.ensaio > 0} onchange={(e) => (i.ensaio = e.currentTarget.checked ? margemDoEnsaio(agente.nex) : 0)} />
          <span><strong>Ensaiar combate</strong><small>+{margemDoEnsaio(agente.nex)} na margem dos seus ataques, até o próximo interlúdio. Quem ensaia junto ganha o mesmo</small></span>
        </label>
      </li>
    {/if}
    {#if tem('estudar fraquezas')}
      <li class:feita={i.fraquezas > 0}>
        <label class="cabeca">
          <input type="checkbox" checked={i.fraquezas > 0} onchange={(e) => (i.fraquezas = +e.currentTarget.checked)} />
          <span><strong>Estudar fraquezas</strong><small>De um ser: uma informação e +1 nos testes contra ele por pista, até o fim da missão</small></span>
        </label>
        {#if i.fraquezas}<label class="opcao">Pistas ligadas a ele <CampoNumero bind:valor={i.fraquezas} min={1} max={20} /></label>{/if}
      </li>
    {/if}
    {#if agente.restBonuses.trouble}
      <li class:feita={i.resolver}>
        <label class="cabeca">
          <input type="checkbox" bind:checked={i.resolver} />
          <span><strong>Resolver o problema</strong><small>{agente.restBonuses.trouble === 'trabalho' ? 'Do trabalho' : 'Do relacionamento: até lá, você não relaxa'}</small></span>
        </label>
      </li>
    {/if}
    <li class:feita={i.alimentar}>
      <label class="cabeca">
        <input type="checkbox" bind:checked={i.alimentar} />
        <span><strong>Alimentar-se</strong><small>Um prato que melhora outra ação{tem('gororoba') ? '. Com Gororoba, não gasta ação' : ''}</small></span>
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
          <span><strong>{nome}</strong><small>Guarda +{dadoDoBonus(agente, b.chave)} para um teste {atributosDoBonus(agente, b.chave).length ? `de ${atributosDoBonus(agente, b.chave).join(', ')}` : 'qualquer'} ({b.tem} de {b.limite})</small></span>
          {@render repetir(nome, b.quer, (n) => (b.chave === 'exercise' ? (i.exercitar = n) : (i.ler = n)))}
        </div>
        {#if b.naoCabe}<p class="opcao aviso">Você só guarda {b.limite} (o seu {NOMES_ATRIBUTOS[b.limitado]}): o que passar se perde.</p>{/if}
      </li>
    {/each}
    {#if temManual.length}
      <li class:feita={!!i.manual}>
        <label class="cabeca">
          <input type="checkbox" checked={!!i.manual} onchange={(e) => lerManual(e.currentTarget.checked ? 'medicina' : '')} />
          <span><strong>Ler o manual operacional</strong><small>Como se fosse treinado na perícia, até o próximo interlúdio</small></span>
        </label>
        {#if i.manual}
          <label class="opcao">Perícia do manual
            <select bind:value={i.manual} aria-label="Perícia do manual">
              {#each PERICIAS as p (p.chave)}<option value={p.chave}>{nomePericia(p.chave)}</option>{/each}
            </select>
          </label>
        {/if}
      </li>
    {/if}
    {#if tem('municiador ambulante') && municoes.length}
      <li class:feita={!!i.municiar}>
        <label class="cabeca">
          <input type="checkbox" checked={!!i.municiar} onchange={(e) => (i.municiar = e.currentTarget.checked ? municoes[0].id : '')} />
          <span><strong>Municiar</strong><small>{dadosDoMuniciador(agente)} pacotes, sem ocupar espaço</small></span>
        </label>
        {#if i.municiar && municoes.length > 1}
          <label class="opcao">Munição
            <select bind:value={i.municiar} aria-label="Munição a preparar">{#each municoes as m (m.id)}<option value={m.id}>{m.name}</option>{/each}</select>
          </label>
        {/if}
      </li>
    {/if}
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
        <span><strong>Manutenção</strong><small>Conserta um item quebrado{tem('quase novo') ? '. Com Quase Novo: +10 PV no item e uma modificação de uma categoria, até o próximo interlúdio' : ''}</small></span>
        {@render repetir('Manutenção', i.manutencao, (n) => (i.manutencao = n))}
      </div>
    </li>
  </ul>

  {/if}
  {#if aba !== 'folga' && (i.dormir || i.relaxar)}
    {#each atrapalham as texto (texto)}<p class="aviso">{texto}</p>{/each}
  {/if}
  {#if i.relaxar && agente.restBonuses.trouble === 'relacionamento' && !i.resolver}<p class="aviso">Com o relacionamento com problema, você só relaxa depois de resolver.</p>{/if}
  {#if aba !== 'folga' && acoes > ACOES_POR_INTERLUDIO}
    <p class="aviso">Pela regra são até {ACOES_POR_INTERLUDIO} ações por interlúdio. Confirme com o mestre.</p>
  {/if}

  {#if aba !== 'folga' && (recuperacao.length || ganhos.temporarios)}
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
    <button class="botao-primario" onclick={confirmar} disabled={aba !== 'folga' && !acoes && !i.alimentar && !i.fabricar.length}><Icone nome="check" tamanho={14} /> {aba === 'folga' ? 'Fazer a folga' : 'Fazer interlúdio'}</button>
  {/snippet}
</Modal>

<CatalogoRituais aberto={catalogo} titulo="Que ritual você estuda?" verbo="Estudar" onfechar={() => (catalogo = false)} jaAdicionados={conhecidos} onadicionar={estudar} />
<CatalogoItens aberto={catalogoItens} titulo="O que você fabrica?" so={daParaFabricar} onfechar={() => (catalogoItens = false)} jaAdicionados={new Set()} onadicionar={(x) => (i.fabricar.push(novaFabricacao(agente, x)), (catalogoItens = false))} />

<style>
  .abas {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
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
  .ensaio {
    display: grid;
    gap: 4px;
    margin: var(--space-2) 0;
  }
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
