<script lang="ts">
  // Um ritual que faz algo no alvo além do dano: o mestre confere em quem, a mesa rola a resistência de cada um e um
  // toque aplica. Só ele vê.
  import { untrack } from 'svelte'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { rolarExpressao, rolarTeste } from '../lib/dados'
  import { nomeDoAlcance } from '../lib/mesa/alcance'
  import { linhaDoPerigo, type LinhaDoPerigo } from '../lib/mesa/perigo'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { dtDoPerigo, perigoDe } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'
  import { chaveNoAlvo } from '../lib/rituaisNoAlvo'
  import LinhasDoPerigo from './LinhasDoPerigo.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  const r = untrack(() => mestre.ritualLancado!)
  const noAlvo = r.ritual.noAlvo!
  let opcao = $state(noAlvo.opcoes?.lista[0].chave ?? '')

  // Quem conjurou costuma continuar selecionado, e quase nunca é o alvo.
  const quais = (ids: string[]) => mestre.cena.tokens.filter((t) => ids.includes(t.id) && !r.de.includes(t.id) && !t.objeto && mestre.podeMudarFicha(t))
  const alcance = $derived(mestre.alcanceDe(r.alcance))
  const escolhidos = $derived(quais(selecionados))
  const pretendidos = $derived(escolhidos.length ? escolhidos : mestre.cenaId === r.cena ? quais(r.alvos) : [])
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

  const autor = $derived(mestre.cena.tokens.find((t) => r.de.includes(t.id))?.id ?? '')
  // Vários alvos dividem os laços, com pelo menos dois em cada.
  const lacos = $derived(noAlvo.conta > 3 && alvos.length > 1 ? String(Math.max(2, Math.floor(noAlvo.conta / alvos.length))) : '')
  const chave = $derived(chaveNoAlvo(noAlvo, Math.min(99, r.ritual.dt), { opcao: opcao || lacos, autor }))
  const p = $derived(perigoDe(chave)!)

  /** O teste de cada um sai quando ele entra na mira, uma vez só. */
  let roladas = $state.raw<Record<string, LinhaDoPerigo>>({})
  $effect(() => {
    if (temAmeaca && !catalogo) return
    const [c, quem] = [chave, alvos]
    untrack(() => {
      const novas = quem.filter((t) => !roladas[c + t.id])
      if (!novas.length) return
      roladas = { ...roladas, ...Object.fromEntries(novas.map((t) => {
        const teste = dtDoPerigo(c) === null ? null : mestre.testeDoPerigo(t, perigoDe(c)!.pericia!, c, catalogo)
        return [c + t.id, linhaDoPerigo(t.id, c, undefined, teste && rolarTeste(teste.dados, teste.bonus).total, (dados) => rolarExpressao(dados).total, String(r.valor))]
      })) }
    })
  })
  const linhas = $derived(alvos.flatMap((t) => roladas[chave + t.id] ?? []))
  const nome = (t: { nome: string }) => t.nome || 'Token sem nome'
</script>

{#key chave}
  <LinhasDoPerigo {mestre} {chave} {linhas} titulo="{r.titulo}{noAlvo.usaDano && r.valor ? ` ${r.valor}` : ''}" fechar={() => (mestre.ritualLancado = null)}>
    {#if noAlvo.opcoes}
      <label>{noAlvo.opcoes.rotulo}
        <select bind:value={opcao}>{#each noAlvo.opcoes.lista as o (o.chave)}<option value={o.chave}>{o.nome}</option>{/each}</select>
      </label>
    {/if}
    {#if dtDoPerigo(chave) !== null}<span>{nomePericia(p.pericia!)} contra DT {p.dt}</span>{/if}
    {#if p.lembrete}<span>{p.lembrete}</span>{/if}
    {#if fora.length}<span class="fora">Fora do alcance ({nomeDoAlcance(alcance!.chave).toLowerCase()}): {fora.map(nome).join(', ')}.</span>{/if}
    {#if !alvos.length}<span>{alcance ? (alcance.alvos.length ? 'Toque em quem é o alvo, entre os destacados.' : `Ninguém no alcance (${nomeDoAlcance(alcance.chave).toLowerCase()}).`) : 'Toque em quem é o alvo.'}</span>{/if}
  </LinhasDoPerigo>
{/key}

<style>
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  select {
    min-height: 44px;
    max-width: 100%;
  }
  span {
    color: var(--texto-suave);
  }
  .fora {
    color: var(--aviso);
  }
</style>
