<script lang="ts">
  // "Passar de nível": escolhe o NEX novo e passa só pelos passos que têm algo para fazer.
  // As contas ficam em `lib/nivel.ts` e as escolhas em `nivel/subida.svelte.ts`; a ficha só é gravada no fim.
  import { ehSobrevivente } from '../lib/sobrevivente'
  import { onDestroy, onMount, tick } from 'svelte'
  import { podeEditar } from '../lib/acesso'
  import { armazenamentoAtual } from '../lib/armazenamento'
  import { calcular } from '../lib/calculos'
  import { conta, usuarioAcesso } from '../lib/conta.svelte'
  import { carregarDescricoes, descricaoDe } from '../lib/descricoes.svelte'
  import { confirmar } from '../lib/dialogos.svelte'
  import type { Agente } from '../lib/esquema'
  import { avisar, enderecoDa, ficha } from '../lib/estado.svelte'
  import { mensagemAmigavel } from '../lib/mensagens'
  import { nexAcima, passarDeNivel, passosDaSubida, pendenciasDaSubida } from '../lib/nivel'
  import { PASSOS_NIVEL, type PassoNivel as Passo } from '../lib/nivelPassos'
  import { metaDoAgente } from '../lib/nuvemMapeamento'
  import { tema } from '../lib/tema.svelte'
  import Moldura from '../criacao/Moldura.svelte'
  import PassoAtributos from '../nivel/PassoAtributos.svelte'
  import PassoNivel from '../nivel/PassoNivel.svelte'
  import PassoPericias from '../nivel/PassoPericias.svelte'
  import PassoPoderes from '../nivel/PassoPoderes.svelte'
  import PassoRevisao from '../nivel/PassoRevisao.svelte'
  import { subida } from '../nivel/subida.svelte'

  let { id, passo }: { id: string; passo: Passo } = $props()

  const PERGUNTAS: Record<Passo, string> = {
    nivel: 'Passar de nível',
    atributos: 'O que ficou mais forte?',
    pericias: 'O que aprendeu a fazer?',
    poderes: 'Quais são os poderes novos?',
    revisao: 'Está tudo certo?',
  }

  // O modo (conta ou aparelho) fica o mesmo até o fim, como na ficha.
  const armazenamento = armazenamentoAtual()
  let estado = $state<'carregando' | 'pronto' | 'fechado'>('carregando')
  let motivo = $state('')
  let gravando = $state(false)
  let descricoes = Promise.resolve()

  onMount(async () => {
    descricoes = carregarDescricoes()
    try {
      // A página da ficha pode estar gravando a última mudança.
      await tick()
      await ficha.gravacao
      const agente = await armazenamento.obter(id)
      if (!agente) motivo = 'Esta ficha não foi encontrada.'
      else if (armazenamento.tipo === 'nuvem' && !podeEditar(metaDoAgente(agente), usuarioAcesso())) motivo = 'Você pode ver esta ficha, mas não mudar.'
      else if (ehSobrevivente(agente)) motivo = 'Sobrevivente sobe por estágio, na própria ficha.'
      else if (!nexAcima(agente.nex).length) motivo = 'Este agente já está no NEX 99%, o máximo.'
      else subida.abrir(agente)
    } catch (erro) {
      console.error(erro)
      motivo = mensagemAmigavel(erro)
    }
    estado = motivo ? 'fechado' : 'pronto'
  })
  onDestroy(() => subida.fechar())
  $effect(() => tema.usarDaCampanha(subida.agente?.theme ?? ''))

  const enderecoFicha = $derived(enderecoDa({ pagina: 'ficha', id }))
  const visiveis = $derived(subida.x ? passosDaSubida(subida.x, subida.ensinadas.length > 0) : [])
  /** Um passo que deixou de ter o que fazer (ou veio num link antigo) volta para o começo. */
  const aberto = $derived(visiveis.includes(passo) ? passo : 'nivel')
  const faltam = $derived(new Set(subida.agente && subida.s ? pendenciasDaSubida(subida.agente, subida.s).map((p) => p.passo) : []))
  const ordem = (p: Passo) => PASSOS_NIVEL.findIndex((x) => x.chave === p)
  const passos = $derived(
    PASSOS_NIVEL.filter((p) => visiveis.includes(p.chave)).map((p) => ({
      ...p,
      href: enderecoDa({ pagina: 'nivel', id, passo: p.chave }),
      marca: ordem(p.chave) > subida.ate ? undefined : faltam.has(p.chave) ? ('falta' as const) : ('pronto' as const),
    })),
  )
  $effect(() => {
    if (estado === 'pronto') subida.avancar(ordem(aberto))
  })

  async function recomecar() {
    if (!(await confirmar('Apagar as escolhas e começar de novo? A ficha não muda.', { titulo: 'Recomeçar', botao: 'Recomeçar', perigo: true }))) return
    subida.recomecar()
    location.hash = enderecoDa({ pagina: 'nivel', id, passo: 'nivel' })
  }

  /** O mestre mexendo na ficha de outra pessoa não muda o tema dele. */
  const ehMinha = (a: Agente) => !conta.usuario || !a.ownerId || a.ownerId === conta.usuario.uid

  async function terminar() {
    if (!subida.agente || !subida.s) return
    gravando = true
    try {
      await descricoes
      // A ficha pode ter mudado enquanto a pessoa escolhia (o mestre mexendo na Vida, por exemplo).
      const agora = await armazenamento.obter(id)
      if (!agora) throw new Error('Esta ficha não foi encontrada.')
      if (agora.nex !== subida.agente.nex) {
        subida.abrir(agora)
        location.hash = enderecoDa({ pagina: 'nivel', id, passo: 'nivel' })
        avisar({ tipo: 'info', titulo: 'O NEX da ficha mudou', texto: `Ela já está no NEX ${agora.nex}%. Confira as escolhas de novo.` }, 10000)
        return
      }
      const novo = passarDeNivel(agora, subida.s, descricaoDe)
      novo.updatedAt = new Date().toISOString()
      await armazenamento.salvar(novo)
      subida.apagar()
      if (ehMinha(agora)) tema.seguirAfinidade(agora.affinity, novo.affinity)
      location.replace(enderecoFicha)
      avisar({ tipo: 'info', titulo: `${novo.info.name || 'O agente'} chegou ao NEX ${novo.nex}%`, acao: { nome: 'Desfazer', fazer: () => desfazer(agora, novo) } }, 15000)
    } catch (erro) {
      console.error(erro)
      avisar({ tipo: 'erro', titulo: 'Não foi possível passar de nível', texto: `${mensagemAmigavel(erro)} As escolhas continuam guardadas.` }, 10000)
    } finally {
      gravando = false
    }
  }

  async function desfazer(antes: Agente, novo: Agente) {
    if (ehMinha(antes)) tema.seguirAfinidade(novo.affinity, antes.affinity)
    // Com a ficha aberta, a própria página grava; senão, grava daqui.
    if (ficha.agente?.id === antes.id) ficha.agente = antes
    else
      await armazenamento.salvar({ ...antes, updatedAt: new Date().toISOString() }).catch((erro) => {
        console.error(erro)
        avisar({ tipo: 'erro', titulo: 'Não foi possível desfazer', texto: mensagemAmigavel(erro) })
      })
  }
</script>

{#if estado === 'carregando'}
  <p class="vazio">Carregando ficha…</p>
{:else if estado === 'fechado' || !subida.agente || !subida.s || !subida.novo}
  <div class="vazio painel">
    <p>{motivo}</p>
    <a href={enderecoFicha}>Voltar para a ficha</a>
  </div>
{:else}
  <Moldura
    nome="Passos para passar de nível"
    {passos}
    atual={aberto}
    pergunta={PERGUNTAS[aberto]}
    sair={enderecoFicha}
    calc={calcular(subida.novo)}
    comPD={subida.agente.optionalRules.determination}
    recomecar={subida.ate ? recomecar : null}
    finalizar={{ texto: gravando ? 'Gravando…' : `Subir para ${subida.s.para}%`, ocupado: gravando, fazer: terminar }}
  >
    {#if aberto === 'nivel'}<PassoNivel />
    {:else if aberto === 'atributos'}<PassoAtributos />
    {:else if aberto === 'pericias'}<PassoPericias />
    {:else if aberto === 'poderes'}<PassoPoderes />
    {:else}<PassoRevisao />{/if}
  </Moldura>
{/if}
