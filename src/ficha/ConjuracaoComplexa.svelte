<script lang="ts">
  import { getContext } from 'svelte'
  import { Destinos, paraConjurar } from '../lib/destinoDoRitual.svelte'
  import { naoCabe, ritualQueFica } from '../lib/efeitosDeRitual'
  import { MESA_DA_FICHA, type MesaDaFicha } from '../lib/mesa/alcance'
  import ParaQuem from './ParaQuem.svelte'
  // Conjuração complexa: símbolo, componentes e invocação, uma etapa por rodada. Também os rituais desconhecidos,
  // que falhando causam um desastre.
  import { conjuracao, acabarConjuracao, guardarConjuracao, lerConjuracao } from '../lib/conjuracao.svelte'
  import { alternarEfeito, contaComplexa, efeitosDoSimbolo, ehCatalisador, ETAPAS, limiteDeElementos, MATERIAIS, podeGuardar, type ElementoSimbolo } from '../lib/conjuracaoComplexa'
  import { alternarOpcaoDoRitual, comMaisDados, contaDoRitual, opcoesDoRitual } from '../lib/conjurar'
  import { achar } from '../lib/efeitoRolagem'
  import { ficha } from '../lib/estado.svelte'
  import { formasDoRitual, NOMES_FORMAS, recursoDoGasto } from '../lib/gasto'
  import { contaDoUso } from '../lib/habilidadesClasse'
  import { NOMES_ATRIBUTOS } from '../lib/regras'
  import { nomeCondicao } from '../lib/condicoes'
  import { rolarDesastre, rolarPericia, semAjuste, sofrerDano, sofrerPerda, usarRitual } from '../lib/rolagens'
  import Icone from '../componentes/Icone.svelte'
  import Modal from '../componentes/Modal.svelte'
  import CampoNumero from '../componentes/CampoNumero.svelte'
  import BonusOcultismo from './BonusOcultismo.svelte'

  const agente = $derived(ficha.agente!)
  $effect(() => lerConjuracao(agente.id))
  $effect(() => guardarConjuracao($state.snapshot(conjuracao.atual)))

  const c = $derived(conjuracao.atual)
  const sigla = $derived(recursoDoGasto(agente).sigla)
  const elementos = Object.keys(MATERIAIS) as ElementoSimbolo[]
  const medo = $derived(c?.ritual.element === 'Medo')
  const afinidade = $derived(!!c && !!agente.affinity && agente.affinity === c.ritual.element.toLowerCase())
  const limite = $derived(limiteDeElementos(agente))
  const tatuagem = $derived(!!achar(agente, 'tatuagem ritualistica'))
  // Camuflar não tem efeito aqui, e Acelerar corta uma rodada.
  const opcoes = $derived(c ? opcoesDoRitual(agente, c.ritual).filter((o) => o.id !== 'camuflar') : [])
  const catalisadores = $derived(opcoes.filter((o) => ehCatalisador(o.id)))
  const outras = $derived(opcoes.filter((o) => !ehCatalisador(o.id)))
  const comCatalisador = $derived(!!c?.opcoes.some(ehCatalisador))

  let teste = $state(semAjuste())
  let bonusAberto = $state(false)
  let ocupado = $state(false)

  const complexa = $derived(c && contaComplexa(agente, c))
  const conta = $derived(c && contaDoRitual(agente, c.ritual, c.forma, c.opcoes))
  const custo = $derived((conta?.pe ?? 0) + contaDoUso(agente, 'ocultismo', teste.uso).custo)
  const maximo = $derived(ficha.calc!.limitePe + (conta?.limite ?? 0) + (complexa?.limite ?? 0))
  const dt = $derived(20 + (conta?.custo ?? 0) + (complexa?.dtOcultismo ?? 0))
  const guardavel = $derived(c && !c.desconhecido ? podeGuardar(agente, c.ritual) : null)
  const dados = $derived(c && conta && complexa ? comMaisDados(c.ritual.forms[c.forma].trim(), conta.maisDados + complexa.maisDados) + (c.ritual.forms[c.forma].trim() && conta.dano ? `+${conta.dano}` : '') : '')

  const mesa = getContext<MesaDaFicha | undefined>(MESA_DA_FICHA)
  const destinos = new Destinos()
  const falta = $derived(c ? naoCabe(ritualQueFica(c.ritual, c.forma), destinos.de(c.ritual.id)) : '')

  const fechar = () => {
    conjuracao.aberta = false
    conjuracao.desastre = null
  }
  function interromper() {
    acabarConjuracao()
    teste = semAjuste()
    fechar()
  }

  async function invocar() {
    if (!c || !complexa || ocupado) return
    const { ritual, desconhecido } = $state.snapshot(c) as typeof c
    ocupado = true
    const rolou = await usarRitual(ritual, c.forma, [...c.opcoes], {
      teste: $state.snapshot(teste),
      complexa: $state.snapshot(complexa),
      guardar: c.guardar ? guardavel : null,
      ...paraConjurar(ritual, c.forma, destinos.de(ritual.id), mesa),
      aoFim: (passou) => {
        if (passou || !desconhecido) return
        rolarDesastre(ritual, (d) => {
          conjuracao.desastre = d
          conjuracao.aberta = true
        })
      },
    })
    ocupado = false
    if (!rolou) return
    acabarConjuracao()
    teste = semAjuste()
    // Com os dados 3D desligados, o desastre já chegou: a janela fica.
    if (!conjuracao.desastre) conjuracao.aberta = false
  }

  function aplicar() {
    const d = conjuracao.desastre!
    if (d.dano) sofrerDano(d.nome, d.dano.dados, d.dano.em)
    if (d.atributo && d.condicao) sofrerPerda(d.nome, d.atributo, d.condicao)
    fechar()
  }
</script>

{#snippet escolha(marcada: boolean, nome: string, dica: string, usar: () => void, preco = '')}
  <button class="escolha" aria-pressed={marcada} onclick={usar}>
    <span><strong>{nome}</strong>{#if dica}<small>{dica}</small>{/if}</span>
    {#if preco}<b>{preco}</b>{/if}
  </button>
{/snippet}

{#if c && !conjuracao.aberta}
  <div class="andamento" role="group" aria-label="Conjuração em andamento">
    <span><strong>{c.ritual.name || 'Ritual'}</strong><small>Etapa {c.etapa} de 3: {ETAPAS[c.etapa - 1].toLowerCase()}</small></span>
    <button class="botao-primario" onclick={() => (conjuracao.aberta = true)}>Continuar</button>
  </div>
{/if}

{#if conjuracao.desastre}
  {@const d = conjuracao.desastre}
  <Modal aberto={conjuracao.aberta} titulo="Desastre paranormal" onfechar={fechar}>
    <p class="desastre"><strong>{d.numero}. {d.nome}</strong></p>
    <p>{d.texto}</p>
    {#if d.atributo && d.condicao}<p>Você perde <strong>1 de {NOMES_ATRIBUTOS[d.atributo]} para sempre</strong> e fica {nomeCondicao(d.condicao).toLowerCase()} até o fim da cena.</p>{/if}
    {#if d.dano}<p>Dano: <strong>{d.dano.dados}</strong></p>{/if}
    <p class="fraco">Nada saiu da ficha ainda: confirme com o mestre.</p>
    {#snippet rodape()}
      <button onclick={fechar}>{d.dano || d.atributo ? 'Não aplicar' : 'Fechar'}</button>
      {#if d.dano}<button class="botao-primario" onclick={aplicar}><Icone nome="d20" tamanho={14} /> Rolar e tirar da ficha</button>
      {:else if d.atributo}<button class="botao-primario" onclick={aplicar}>Aplicar na ficha</button>{/if}
    {/snippet}
  </Modal>
{:else if c && complexa && conta}
  <Modal aberto={conjuracao.aberta} titulo={c.ritual.name || 'Ritual'} onfechar={fechar}>
    <ol class="passos">
      {#each ETAPAS as nome, i (nome)}
        <li><button aria-current={c.etapa === i + 1 ? 'step' : undefined} class:feita={c.etapa > i + 1} onclick={() => (c.etapa = (i + 1) as 1 | 2 | 3)}><small>Rodada {i + 1}</small>{nome}</button></li>
      {/each}
    </ol>
    {#if c.desconhecido}<p class="aviso">Ritual desconhecido: +5 na DT, e falhar causa um desastre paranormal.{#if !agente.skills.ocultismo.training} Pela regra, é preciso ter treinamento em Ocultismo.{/if}</p>{/if}

    <div class="etapa">
      {#if c.etapa === 1}
        <p class="fraco">Um material especial tira 1d20 do seu teste de Ocultismo e dá um efeito{limite > 1 ? ' de até dois elementos (Mesclar Elemento)' : ''}.{#if tatuagem} Se este é o ritual da sua Tatuagem Ritualística, pule esta etapa, sem material.{/if}</p>
        {@render escolha(!c.simbolo.length, 'Símbolo comum', 'Sem efeito a mais', () => (c.simbolo = []))}
        {#each elementos as el (el)}
          <div class="grupo" role="group" aria-label={MATERIAIS[el]} style:--el="var(--el-{el.toLowerCase()})">
            <span class="material">{MATERIAIS[el]}{#if MATERIAIS[el] !== el}{' '}<small>{el}</small>{/if}</span>
            {#each efeitosDoSimbolo(c.ritual, el) as e (e.id)}
              {@render escolha(c.simbolo.includes(e.id), e.nome, '', () => (c.simbolo = alternarEfeito(c.simbolo, e.id, limite)))}
            {/each}
          </div>
        {/each}
      {:else if c.etapa === 2}
        {#if medo}
          <p>Rituais de Medo não usam componentes, e nada os fortalece aqui. A etapa ainda leva a rodada.</p>
        {:else}
          {#if afinidade}<p class="fraco">Com afinidade, você não precisa de componentes, mas pode gastar um para ter o bônus.</p>{/if}
          {@render escolha(!c.consumir && !comCatalisador, 'Só apresentar os componentes', 'Você continua com eles', () => ((c.consumir = false), (c.opcoes = c.opcoes.filter((o) => !ehCatalisador(o)))))}
          {@render escolha(c.consumir && !comCatalisador, 'Consumir os componentes', '+1d20 no teste de Ocultismo', () => ((c.consumir = true), (c.opcoes = c.opcoes.filter((o) => !ehCatalisador(o)))))}
          {#each catalisadores as o (o.id)}
            {@render escolha(c.opcoes.includes(o.id), `Catalisador ${o.rotulo.toLowerCase()}`, o.dica, () => ((c.consumir = false), (c.opcoes = alternarOpcaoDoRitual(c.opcoes, o.id, agente))))}
          {:else}
            <p class="fraco">Nenhum catalisador que sirva a este ritual no inventário.</p>
          {/each}
        {/if}
      {:else}
        <div class="formas" role="group" aria-label="Forma">
          {#each formasDoRitual(c.ritual) as f (f)}
            {@render escolha(c.forma === f, NOMES_FORMAS[f], c.ritual.forms[f], () => (c.forma = f), `${contaDoRitual(agente, c.ritual, f, c.opcoes).custo} ${sigla}`)}
          {/each}
        </div>
        {#if !c.guardar || !guardavel}<ParaQuem {agente} r={c.ritual} destino={destinos.de(c.ritual.id)} />{/if}
        <p class="fraco">Aqui você usa as formas como se tivesse um círculo a mais.</p>
        {#each outras as o (o.id)}
          {@render escolha(c.opcoes.includes(o.id), o.id === 'acelerar' ? 'Uma rodada a menos' : `${o.nome}: ${o.rotulo.toLowerCase()}`, o.id === 'acelerar' ? 'Acelerar Ritual: as etapas 2 e 3 na mesma rodada.' : o.dica, () => (c.opcoes = alternarOpcaoDoRitual(c.opcoes, o.id, agente)), o.custo ? `+${o.custo} ${sigla}` : '')}
        {/each}
        <label class="linha">Ações padrão a mais nas três rodadas <CampoNumero bind:valor={c.acoes} min={0} max={9} /></label>
        <button class="abrir" aria-expanded={bonusAberto} onclick={() => (bonusAberto = !bonusAberto)}><Icone nome="raio" tamanho={16} /> <span>Bônus no teste de Ocultismo</span> <Icone nome="chevron" tamanho={14} /></button>
        {#if bonusAberto}<BonusOcultismo bind:teste />{/if}
        {#if guardavel}
          <label class="linha"><span>Guardar {guardavel === 'arma' ? 'na arma (Conjuração Marcial)' : 'para soltar com uma reação'}<small>Os pontos gastos só voltam depois de soltar</small></span><input type="checkbox" bind:checked={c.guardar} /></label>
        {/if}
        <dl>
          <div><dt>Teste de Ocultismo</dt><dd>DT {dt}</dd></div>
          {#if dados}<div><dt>Efeito</dt><dd>{dados}</dd></div>{/if}
          {#if conta.dt + complexa.dt}<div><dt>DT para resistir</dt><dd>{ficha.calc!.dtRituais + conta.dt + complexa.dt}</dd></div>{/if}
          {#if conta.pv}<div><dt>Vida</dt><dd>−{conta.pv}</dd></div>{/if}
        </dl>
        {#each complexa.motivos as m (m)}<small>{m}</small>{/each}
        {#if falta}<p class="aviso">{falta}.</p>{/if}
        {#if custo > maximo}<p class="aviso">Custa {custo} {sigla}, e o seu limite nesta conjuração é {maximo}.</p>{/if}
        <p class="fraco">Se falhar, o ritual não funciona e o custo é pago do mesmo jeito.</p>
      {/if}
    </div>
    <div class="concentracao">
      <small>Você fica desprevenido até o fim. Ao sofrer dano, ou terminar a rodada numa condição ruim ou terrível, teste Vontade para não perder a concentração.</small>
      <button onclick={() => rolarPericia('vontade', 0, 'Concentração')}><Icone nome="d20" tamanho={16} /> Testar Vontade</button>
    </div>
    {#snippet rodape()}
      <button onclick={interromper}>Interromper</button>
      {#if c.etapa < 3}
        <button class="botao-primario" onclick={() => c.etapa++}>Próxima etapa</button>
      {:else}
        <button class="botao-primario" onclick={invocar} disabled={ocupado || !!falta || ficha.somenteLeitura}>Invocar <b>{custo} {sigla}</b></button>
      {/if}
    {/snippet}
  </Modal>
{/if}

<style>
  .andamento {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--destaque);
    border-radius: var(--raio);
    background: color-mix(in srgb, var(--destaque) 12%, var(--bg-campo));
  }
  .andamento button {
    flex: none;
    min-height: 44px;
  }
  small {
    display: block;
    color: var(--texto-suave);
    font-weight: 400;
  }
  p {
    margin: 0;
  }
  p + p {
    margin-top: var(--space-2);
  }
  .fraco {
    color: var(--texto-suave);
  }
  .aviso {
    color: var(--aviso);
  }
  .desastre {
    font-size: var(--texto-g);
    color: var(--perigo);
  }
  .passos {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
    list-style: none;
    margin: 0 0 var(--space-3);
    padding: 0;
  }
  .passos button {
    width: 100%;
    min-height: 48px;
    padding: 4px;
    line-height: 1.2;
    font-size: var(--texto-p);
    overflow-wrap: anywhere;
  }
  .passos [aria-current] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .passos .feita {
    border-color: var(--destaque);
  }
  .etapa {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .grupo {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-left: var(--space-3);
    border-left: 3px solid var(--el);
  }
  .material {
    font-weight: 600;
    display: flex;
    gap: 0.4em;
  }
  .material small {
    display: inline;
  }
  .escolha {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: 44px;
    text-align: left;
    line-height: 1.25;
  }
  .escolha strong {
    font-weight: 600;
  }
  .escolha b {
    flex: none;
  }
  .escolha[aria-pressed='true'] {
    border-color: var(--destaque);
    background: color-mix(in srgb, var(--destaque) 26%, var(--bg-campo));
  }
  .formas {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 6px;
  }
  .linha {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 44px;
  }
  .linha :global(input[type='number']) {
    width: 4em;
    min-height: 44px;
  }
  .abrir {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 44px;
    text-align: left;
  }
  .abrir span {
    flex: 1;
  }
  dl {
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--raio);
    background: var(--bg-campo);
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  dd {
    margin: 0;
    font-weight: 700;
  }
  .concentracao {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    margin-top: var(--space-4);
    padding-top: var(--space-3);
    border-top: 1px solid var(--borda);
  }
  .concentracao small {
    flex: 1 1 200px;
  }
  .concentracao button {
    flex: 1 0 auto;
    min-height: 44px;
  }
</style>
