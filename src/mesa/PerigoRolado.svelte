<script lang="ts">
  // Veneno, doença ou lugar perigoso, já rolado para cada um: o mestre pode trocar quem passou, e um toque aplica.
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { nomeCondicao } from '../lib/condicoes'
  import { casoDaLinha, perdaDoPerigo } from '../lib/mesa/perigo'
  import { PERIGOS } from '../lib/perigos'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomePericia } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  /** Um por vez: o seguinte aparece quando este sai. */
  const atual = $derived(mestre.perigosRolados.find((x) => x.cena === mestre.cenaId))
  const p = $derived(atual && PERIGOS[atual.chave])
  const fora = new SvelteSet<string>()
  const trocados = new SvelteMap<string, boolean>()
  const id = (token: string) => `${atual!.id}:${token}`

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const temAmeaca = $derived(!!atual?.linhas.some((l) => mestre.cena.tokens.find((t) => t.id === l.token)?.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  const linhas = $derived(
    (atual?.linhas ?? []).flatMap((l) => {
      const t = mestre.cena.tokens.find((x) => x.id === l.token)
      if (!t) return []
      const linha = { ...l, passou: trocados.get(id(l.token)) ?? l.passou }
      const caso = casoDaLinha(linha)
      const perda = perdaDoPerigo(caso, t.pv?.atual ?? 0, mestre.descontosDe(t, catalogo))
      const { golpe, saem, curou, fica } = caso.d
      const faz = [
        perda.valor && t.pv ? `−${perda.valor} PV${perda.motivos.length ? ` (${perda.motivos.join(', ')})` : ''}` : '',
        golpe?.condicoes?.length ? golpe.condicoes.map((c) => nomeCondicao(c).toLowerCase()).join(', ') + (caso.rodadas ? ` por ${caso.rodadas} ${caso.rodadas === 1 ? 'rodada' : 'rodadas'}` : '') : '',
        golpe?.derruba ? 'cai com 0 PV' : '',
        caso.perdeu ? `−${caso.perdeu} de Vida máxima` : '',
        saem.length ? `sai de ${saem.map((c) => nomeCondicao(c).toLowerCase()).join(', ')}` : '',
        curou ? 'resiste à doença' : '',
        fica?.left ? `mais ${fica.left} ${fica.left === 1 ? 'rodada' : 'rodadas'}` : '',
        golpe?.texto?.replace(/\.$/, ''),
      ].filter(Boolean)
      return [{ linha, t, perda, faz: faz.join('; ') || 'nada acontece', pode: mestre.podeMudarFicha(t) }]
    }),
  )
  const valem = $derived(linhas.filter((l) => l.pode && !fora.has(id(l.t.id))))

  const fechar = () => (mestre.perigosRolados = mestre.perigosRolados.filter((x) => x !== atual))
  function aplicar() {
    const { chave } = atual!
    const quem = valem.map(({ linha, t, perda }) => ({ linha, valor: t.pv ? perda.valor : 0, fisico: perda.fisico }))
    fechar()
    void mestre.aplicarPerigo(chave, quem)
  }
</script>

{#if p && linhas.length}
  <div class="perigo" role="status" aria-label="Perigo: {p.nome}">
    <div class="topo">
      <strong>{p.nome}</strong>
      <button class="botao-icone" onclick={fechar} aria-label="Dispensar este perigo" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
    </div>
    <div class="lista">
      {#each linhas as { linha, t, faz, pode } (t.id)}
        <div class="linha">
          <label>
            <input type="checkbox" checked={pode && !fora.has(id(t.id))} disabled={!pode} onchange={(e) => (e.currentTarget.checked ? fora.delete(id(t.id)) : fora.add(id(t.id)))} />
            <span>{t.nome || 'Token sem nome'}<small>{pode ? faz : `${faz}. A ficha não deixa o mestre editar`}</small></span>
          </label>
          {#if linha.dt !== null}
            <button class:passou={linha.passou} onclick={() => trocados.set(id(t.id), !linha.passou)} title="{nomePericia(p.pericia!)} contra DT {linha.dt}. Tocar para trocar" aria-label="{t.nome}: {linha.total} contra DT {linha.dt}, {linha.passou ? 'passou' : 'falhou'}. Tocar para trocar">{linha.total}, {linha.passou ? 'passou' : 'falhou'}</button>
          {/if}
        </div>
      {/each}
    </div>
    {#if valem.length}<button class="botao-primario" disabled={temAmeaca && !catalogo} onclick={aplicar}>Aplicar</button>{/if}
  </div>
{/if}

<style>
  .perigo {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(340px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--pv);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
    pointer-events: auto;
  }
  .topo,
  .linha,
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .topo {
    justify-content: space-between;
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-height: min(260px, 32vh);
    overflow-y: auto;
  }
  label {
    flex: 1;
    min-width: 0;
    min-height: 40px;
  }
  .linha button {
    flex: none;
    min-height: 40px;
  }
  .passou {
    color: var(--sucesso);
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
</style>
