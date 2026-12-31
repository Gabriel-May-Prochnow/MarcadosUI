<script lang="ts">
  // Habilidade de uma ameaça em alguém: o mestre confere em quem, a mesa rola a resistência de cada um e um toque
  // aplica. O dano é rolado uma vez, igual para todos. Só ele vê.
  import { untrack } from 'svelte'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { rolarExpressao, rolarTeste } from '../lib/dados'
  import { nomeDoAlcance } from '../lib/mesa/alcance'
  import { deJogador } from '../lib/mesa/iniciativa'
  import { linhaDoPerigo, type LinhaDoPerigo } from '../lib/mesa/perigo'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { dtDoPerigo, perigoDe } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'
  import LinhasDoPerigo from './LinhasDoPerigo.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  const u = untrack(() => mestre.especialUsado!)
  const p = perigoDe(u.chave)!
  const dano = p.falha[0].dano
  const rolado = dano ? u.valor || rolarExpressao(dano).total : 0

  const quais = (ids: string[]) => mestre.cena.tokens.filter((t) => ids.includes(t.id) && t.id !== u.token && !t.objeto && mestre.podeMudarFicha(t))
  const alcance = $derived(u.alcance && mestre.cenaId === u.cena ? mestre.alcanceDe({ tokens: [u.token], chave: u.alcance }) : null)
  const escolhidos = $derived(quais(selecionados))
  /** Todos no alcance = os personagens; os outros inimigos entram se o mestre tocar neles. */
  const deInicio = $derived(mestre.cenaId !== u.cena ? [] : u.todos ? quais((alcance?.alvos ?? mestre.cena.tokens).filter((t) => deJogador(t) && !t.oculto).map((t) => t.id)) : quais(u.alvo ? [u.alvo] : []))
  const pretendidos = $derived(escolhidos.length ? escolhidos : deInicio)
  const alvos = $derived(pretendidos.filter((t) => !alcance || alcance.alvos.some((a) => a.id === t.id)))
  const fora = $derived(pretendidos.filter((t) => !alvos.includes(t)))

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const temAmeaca = $derived(alvos.some((t) => t.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  /** O teste de cada um sai quando ele entra na mira, uma vez só. */
  let roladas = $state.raw<Record<string, LinhaDoPerigo>>({})
  $effect(() => {
    if (temAmeaca && !catalogo) return
    const quem = alvos
    untrack(() => {
      const novas = quem.filter((t) => !roladas[t.id])
      if (!novas.length) return
      roladas = { ...roladas, ...Object.fromEntries(novas.map((t) => {
        const teste = dtDoPerigo(u.chave) === null ? null : mestre.testeDoPerigo(t, p.pericia!, u.chave, catalogo)
        return [t.id, linhaDoPerigo(t.id, u.chave, undefined, teste && rolarTeste(teste.dados, teste.bonus).total, (dados) => (dados === dano ? rolado : rolarExpressao(dados).total))]
      })) }
    })
  })
  const linhas = $derived(alvos.flatMap((t) => roladas[t.id] ?? []))
  const nome = (t: { nome: string }) => t.nome || 'Token sem nome'
</script>

<LinhasDoPerigo {mestre} chave={u.chave} {linhas} titulo="{u.titulo}{rolado ? ` ${rolado}` : ''}" fechar={() => (mestre.especialUsado = null)}>
  {#if dtDoPerigo(u.chave) !== null}<span>{nomePericia(p.pericia!)} contra DT {p.dt}</span>{/if}
  {#if p.lembrete}<span>{p.lembrete}</span>{/if}
  {#if fora.length}<span class="fora">Fora do alcance ({nomeDoAlcance(u.alcance!).toLowerCase()}): {fora.map(nome).join(', ')}.</span>{/if}
  {#if !alvos.length}<span>{alcance && !alcance.alvos.length ? `Ninguém no alcance (${nomeDoAlcance(u.alcance!).toLowerCase()}).` : 'Toque em quem é o alvo.'}</span>{/if}
</LinhasDoPerigo>

<style>
  span {
    color: var(--texto-suave);
  }
  .fora {
    color: var(--aviso);
  }
</style>
