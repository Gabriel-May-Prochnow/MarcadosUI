<script lang="ts">
  // Criação de ficha passo a passo. As escolhas ficam em `criacao/rascunho.svelte.ts` e as regras
  // em `lib/criacao.ts`. Dá para ir a qualquer passo a qualquer hora; nada obriga a seguir a ordem.
  import { onMount } from 'svelte'
  import { salvarAgente } from '../lib/armazenamento'
  import { calcular } from '../lib/calculos'
  import { montarAgente, pendencias, type Escolhas } from '../lib/criacao'
  import { PASSOS, type Passo } from '../lib/criacaoPassos'
  import { carregarDescricoes, descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import { avisar, irPara } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import Moldura from '../criacao/Moldura.svelte'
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
  const faltam = $derived(new Set(pendencias(rascunho.e).map((p) => p.passo)))
  const passos = $derived(
    PASSOS.map((p, i) => ({ ...p, href: `#/criar/${p.chave}`, marca: i > rascunho.ate ? undefined : faltam.has(p.chave) ? ('falta' as const) : ('pronto' as const) })),
  )
  const agente = $derived(montarAgente($state.snapshot(rascunho.e) as Escolhas))
  const calc = $derived(calcular(agente))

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

<Moldura
  nome="Passos da criação"
  {passos}
  atual={passo}
  pergunta={PERGUNTAS[passo]}
  sair="#/"
  calc={rascunho.e.classe ? calc : null}
  recomecar={temRascunho() ? apagarRascunho : null}
  finalizar={{ texto: criando ? 'Criando…' : 'Criar ficha', ocupado: criando, fazer: criar }}
>
  {#if passo === 'inicio'}<PassoInicio />
  {:else if passo === 'origem'}<PassoOrigem />
  {:else if passo === 'classe'}<PassoClasse />
  {:else if passo === 'atributos'}<PassoAtributos />
  {:else if passo === 'pericias'}<PassoPericias />
  {:else if passo === 'poderes'}<PassoPoderes />
  {:else if passo === 'equipamento'}<PassoEquipamento />
  {:else if passo === 'detalhes'}<PassoDetalhes />
  {:else}<PassoRevisao {agente} {calc} />{/if}
</Moldura>
