<script lang="ts">
  // Criação de ficha passo a passo. As escolhas ficam em `criacao/rascunho.svelte.ts` e as regras
  // em `lib/criacao.ts`. Dá para ir a qualquer passo a qualquer hora; nada obriga a seguir a ordem.
  import { onMount, tick } from 'svelte'
  import { salvarAgente } from '../lib/armazenamento'
  import { calcular } from '../lib/calculos'
  import { montarAgente, pendencias, type Escolhas } from '../lib/criacao'
  import { PASSOS, type Passo } from '../lib/criacaoPassos'
  import { carregarDescricoes, descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar, irPara } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import Icone from '../componentes/Icone.svelte'
  import PassoAtributos from '../criacao/PassoAtributos.svelte'
  import PassoClasse from '../criacao/PassoClasse.svelte'
  import PassoDetalhes from '../criacao/PassoDetalhes.svelte'
  import PassoEquipamento from '../criacao/PassoEquipamento.svelte'
  import PassoInicio from '../criacao/PassoInicio.svelte'
  import PassoOrigem from '../criacao/PassoOrigem.svelte'
  import PassoPericias from '../criacao/PassoPericias.svelte'
  import PassoPoderes from '../criacao/PassoPoderes.svelte'
  import PassoRevisao from '../criacao/PassoRevisao.svelte'
  import { escolher, guardarRascunho, rascunho, recomecar, temRascunho } from '../criacao/rascunho.svelte'

  let { passo }: { passo: Passo } = $props()

  const PERGUNTAS: Record<Passo, string> = {
    inicio: 'Quem é o seu agente?',
    origem: 'O que fazia antes?',
    classe: 'Qual é o papel no grupo?',
    atributos: 'Quais são os pontos fortes?',
    pericias: 'O que sabe fazer?',
    poderes: 'Quais são os poderes?',
    equipamento: 'O que leva para a missão?',
    detalhes: 'Como é esse agente?',
    revisao: 'Está tudo certo?',
  }

  const indice = $derived(PASSOS.findIndex((p) => p.chave === passo))
  const anterior = $derived(PASSOS[indice - 1])
  const proximo = $derived(PASSOS[indice + 1])
  const faltam = $derived(new Set(pendencias(rascunho.e).map((p) => p.passo)))
  const agente = $derived(montarAgente($state.snapshot(rascunho.e) as Escolhas))
  const calc = $derived(calcular(agente))

  let titulo: HTMLHeadingElement | undefined = $state()
  let trilho: HTMLOListElement | undefined = $state()
  let criando = $state(false)
  /** As descrições vêm da conta; ao criar, espera por elas para o texto ir junto na ficha. */
  let descricoes = Promise.resolve()

  onMount(() => {
    descricoes = carregarDescricoes()
  })

  $effect(() => {
    if (indice > rascunho.ate) rascunho.ate = indice
  })
  $effect(guardarRascunho)

  let primeiro = true
  $effect(() => {
    void passo
    tick().then(() => {
      const atual = trilho?.querySelector<HTMLElement>('[aria-current]')
      if (trilho && atual) trilho.scrollLeft = atual.offsetLeft - trilho.clientWidth / 2 + atual.clientWidth / 2
      if (!primeiro) {
        scrollTo(0, 0)
        titulo?.focus({ preventScroll: true })
      }
      primeiro = false
    })
  })

  async function apagarRascunho() {
    if (!(await confirmar('Apagar as escolhas e começar outra ficha do zero?', { titulo: 'Recomeçar', botao: 'Recomeçar', perigo: true }))) return
    escolher({ afinidade: '' }) // o tema do site volta ao de antes
    recomecar()
    irPara({ pagina: 'criar', passo: 'inicio' })
  }

  async function criar() {
    criando = true
    try {
      await descricoes
      const nova = montarAgente($state.snapshot(rascunho.e) as Escolhas, descricaoDe)
      await salvarAgente(nova)
      recomecar()
      // Troca o endereço: o botão Voltar do navegador leva à lista, não a um passo a passo vazio.
      location.replace(`#/agente/${encodeURIComponent(nova.id)}`)
    } catch (erro) {
      console.error(erro)
      avisar({ tipo: 'erro', titulo: 'Não foi possível criar a ficha', texto: `${mensagemAmigavel(erro)} As escolhas continuam guardadas.` }, 10000)
      criando = false
    }
  }
</script>

<div class="criar">
  <nav aria-label="Passos da criação">
    <ol bind:this={trilho}>
      {#each PASSOS as p, i (p.chave)}
        {@const falta = i <= rascunho.ate && i !== indice && faltam.has(p.chave)}
        {@const pronto = i <= rascunho.ate && i !== indice && !faltam.has(p.chave)}
        <li>
          <a href="#/criar/{p.chave}" class:pronto class:falta aria-current={i === indice ? 'step' : undefined}>
            <span class="marca">{#if pronto}<Icone nome="check" tamanho={14} />{:else if falta}!{:else}{i + 1}{/if}</span>
            {p.nome}{#if falta}<span class="sr-only"> (falta algo)</span>{/if}
          </a>
        </li>
      {/each}
    </ol>
  </nav>

  <header>
    <h1 bind:this={titulo} tabindex="-1">{PERGUNTAS[passo]}</h1>
    {#if temRascunho()}<button type="button" class="recomecar" onclick={apagarRascunho}><Icone nome="reset" tamanho={14} /> Recomeçar</button>{/if}
  </header>

  {#if passo === 'inicio'}<PassoInicio />
  {:else if passo === 'origem'}<PassoOrigem />
  {:else if passo === 'classe'}<PassoClasse />
  {:else if passo === 'atributos'}<PassoAtributos />
  {:else if passo === 'pericias'}<PassoPericias />
  {:else if passo === 'poderes'}<PassoPoderes />
  {:else if passo === 'equipamento'}<PassoEquipamento />
  {:else if passo === 'detalhes'}<PassoDetalhes />
  {:else}<PassoRevisao {agente} {calc} />{/if}

  <footer>
    <a class="botao" href={anterior ? `#/criar/${anterior.chave}` : '#/'}>
      <Icone nome="voltar" tamanho={16} /> {anterior ? 'Voltar' : 'Sair'}
    </a>
    {#if rascunho.e.classe}
      <p class="resumo" aria-label="Números da ficha até agora">
        <span><b>{calc.pv.max}</b> PV</span>
        <span><b>{calc.pe.max}</b> PE</span>
        <span><b>{calc.san.max}</b> SAN</span>
        <span><b>{calc.defesa}</b> DEF</span>
      </p>
    {/if}
    {#if proximo}
      <a class="botao botao-primario" href="#/criar/{proximo.chave}">{proximo.nome} <span class="seta"><Icone nome="voltar" tamanho={16} /></span></a>
    {:else}
      <button type="button" class="botao botao-primario" onclick={criar} disabled={criando}>{criando ? 'Criando…' : 'Criar ficha'}</button>
    {/if}
  </footer>
</div>

<style>
  .criar {
    max-width: 1060px;
    margin: 0 auto;
    padding-bottom: 84px;
  }
  ol {
    display: flex;
    list-style: none;
    margin: 0 0 var(--space-4);
    padding: 0;
    overflow-x: auto;
    scrollbar-width: none;
    position: relative;
    border-bottom: 1px solid var(--borda);
  }
  li {
    flex: 1 0 auto;
  }
  nav a {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: 44px;
    padding: 0 var(--space-2);
    color: var(--texto-fraco);
    text-decoration: none;
    white-space: nowrap;
    border-bottom: 3px solid transparent;
  }
  nav a:hover {
    background: var(--bg-hover);
  }
  .marca {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 1px solid currentColor;
    border-radius: 50%;
    font-size: 12px;
    font-weight: 700;
  }
  nav a.pronto {
    color: var(--texto-suave);
  }
  nav a.pronto .marca {
    color: var(--sucesso);
  }
  nav a.falta {
    color: var(--aviso);
  }
  nav a[aria-current] {
    color: var(--texto);
    font-weight: 650;
    border-bottom-color: var(--destaque);
  }
  nav a[aria-current] .marca {
    background: var(--destaque);
    border-color: var(--destaque);
    color: var(--sobre-destaque);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
  }
  h1:focus {
    outline: none;
  }
  .recomecar {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
    color: var(--texto-suave);
  }
  footer {
    position: fixed;
    inset: auto 0 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-2) max(var(--space-4), calc((100vw - 1060px) / 2));
    padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
    border-top: 1px solid var(--borda-forte);
    background: var(--bg-elevado);
  }
  .botao {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 44px;
    min-width: 110px;
    padding: 0 var(--space-4);
    border: 1px solid var(--borda-forte);
    border-radius: var(--raio-p);
    color: var(--texto);
    text-decoration: none;
    white-space: nowrap;
  }
  .botao.botao-primario {
    border-color: var(--destaque);
    color: var(--sobre-destaque);
  }
  .seta {
    display: inline-grid;
    transform: rotate(180deg);
  }
  .resumo {
    display: flex;
    gap: var(--space-4);
    margin: 0;
    color: var(--texto-suave);
  }
  .resumo b {
    font-size: 18px;
    color: var(--texto);
  }
  @media (max-width: 600px) {
    footer {
      padding-inline: var(--space-2);
      gap: var(--space-2);
    }
    .botao {
      min-width: 0;
      padding: 0 var(--space-3);
    }
    .resumo {
      gap: var(--space-2);
      font-size: 11px;
      text-align: center;
    }
    .resumo b {
      display: block;
      font-size: 15px;
      line-height: 1.1;
    }
  }
</style>
