<script lang="ts">
  // O que um perigo ou um ritual faz em cada um, já rolado: o mestre pode trocar quem passou, e um toque aplica.
  import { SvelteMap, SvelteSet } from 'svelte/reactivity'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { ehEspecial } from '../lib/especiais'
  import { nomeCondicao } from '../lib/condicoes'
  import { casoDaLinha, perdaDoPerigo, sanidadeDoPerigo, type LinhaDoPerigo } from '../lib/mesa/perigo'
  import type { Snippet } from 'svelte'
  import { periciaDoPerigo, perigoDe } from '../lib/perigos'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomePericia } from '../lib/regras'
  import Icone from '../componentes/Icone.svelte'

  /** `children`: a escolha de quem é o alvo, antes das linhas. */
  let { mestre, chave, linhas: roladas, titulo, fechar, aoAplicar, afetado, aoMarcar, children }: { mestre: SalaMestre; chave: string; linhas: LinhaDoPerigo[]; titulo: string; /** `aplicou`: fecha porque o mestre aplicou. */ fechar: (aplicou?: boolean, /** Os que ficaram com o efeito de quem não passou. */ falharam?: string[]) => void; /** Quem já começa marcado; sem ele, todos. Vai com `aoMarcar`, que guarda a escolha. */ afetado?: (token: string) => boolean; aoMarcar?: (token: string, sim: boolean) => void; aoAplicar?: () => void; children?: Snippet } = $props()

  const p = $derived(perigoDe(chave)!)
  const oque = $derived(ehEspecial(chave) ? 'o efeito' : 'o ritual')
  const fora = new SvelteSet<string>()
  const marcado = (id: string) => (afetado ? afetado(id) : !fora.has(id))
  function marcar(id: string, sim: boolean) {
    if (aoMarcar) aoMarcar(id, sim)
    else if (sim) fora.delete(id)
    else fora.add(id)
  }
  const trocados = new SvelteMap<string, boolean>()

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const temAmeaca = $derived(!!roladas.some((l) => mestre.cena.tokens.find((t) => t.id === l.token)?.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  const linhas = $derived(
    roladas.flatMap((l) => {
      const t = mestre.cena.tokens.find((x) => x.id === l.token)
      if (!t) return []
      const linha = { ...l, passou: trocados.get(l.token) ?? l.passou }
      const caso = casoDaLinha(linha)
      const perda = perdaDoPerigo(caso, t.pv?.atual ?? 0, mestre.descontosDe(t, catalogo))
      const recursos = mestre.fichas.find((f) => f.id === t.fichaId)
      const mental = recursos?.recursos.find((r) => r.chave === 'pd' || r.chave === 'san')
      const sanidade = mental ? sanidadeDoPerigo(caso, mental.atual, recursos!.mental) : 0
      const { golpe, saem, curou, fica } = caso.d
      const faz = [
        perda.valor && t.pv ? `−${perda.valor} PV${perda.motivos.length ? ` (${perda.motivos.join(', ')})` : ''}` : '',
        sanidade ? `−${sanidade} ${mental!.rotulo}` : golpe?.zeraSanidade ? 'Sanidade a 0' : golpe?.tipo === 'Mental' && !mental ? `${caso.dano} de dano mental` : '',
        golpe?.some ? `fora da cena por ${caso.rodadas} ${caso.rodadas === 1 ? 'rodada' : 'rodadas'}` : '',
        golpe?.condicoes?.length ? golpe.condicoes.map((c) => nomeCondicao(c).toLowerCase()).join(', ') + (caso.rodadas ? ` por ${caso.rodadas} ${caso.rodadas === 1 ? 'rodada' : 'rodadas'}` : '') : '',
        golpe?.derruba ? 'cai com 0 PV' : '',
        caso.perdeu ? `−${caso.perdeu} de Vida máxima` : '',
        saem.length ? `sai de ${saem.map((c) => nomeCondicao(c).toLowerCase()).join(', ')}` : '',
        curou ? 'resiste à doença' : '',
        fica && p.conta ? `${fica.left} ${p.conta.nome}${fica.left === 1 ? '' : 's'}` : fica?.left ? `mais ${fica.left} ${fica.left === 1 ? 'rodada' : 'rodadas'}` : '',
        golpe?.texto?.replace(/\.$/, ''),
        p.ataque ? `−${-p.ataque}d20 nos ataques` : fica && p.grupo === 'ritual' && !p.conta ? `${oque} continua nele` : '',
        l.antes && !fica && p.grupo === 'ritual' ? `${oque} acaba` : '',
      ].filter(Boolean)
      return [{ linha, t, perda, sanidade, faz: faz.join('; ') || 'nada acontece', pode: mestre.podeMudarFicha(t) }]
    }),
  )
  const valem = $derived(linhas.filter((l) => l.pode && marcado(l.t.id)))

  function aplicar() {
    const quem = valem.map(({ linha, t, perda, sanidade }) => ({ linha, valor: t.pv ? perda.valor : 0, fisico: perda.fisico, sanidade }))
    // Fechar tira o cartão, e com ele a chave.
    const qual = chave
    fechar(true, linhas.filter((l) => marcado(l.t.id) && !l.linha.passou).map((l) => l.t.id))
    void mestre.aplicarPerigo(qual, quem)
    aoAplicar?.()
  }
</script>

{#if linhas.length || children}
  <div class="perigo" role="status" aria-label="{ehEspecial(chave) ? 'Habilidade' : p.grupo === 'ritual' ? 'Ritual' : 'Perigo'}: {p.nome}">
    <div class="topo">
      <strong>{titulo}</strong>
      <button class="botao-icone" onclick={() => fechar()} aria-label="Dispensar este perigo" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
    </div>
    {@render children?.()}
    <div class="lista">
      {#each linhas as { linha, t, faz, pode } (t.id)}
        <div class="linha">
          <label>
            <input type="checkbox" checked={pode && marcado(t.id)} disabled={!pode} onchange={(e) => marcar(t.id, e.currentTarget.checked)} />
            <span>{t.nome || 'Token sem nome'}<small>{pode ? faz : `${faz}. A ficha não deixa o mestre editar`}</small></span>
          </label>
          {#if linha.dt !== null}
            <button class:passou={linha.passou} onclick={() => trocados.set(t.id, !linha.passou)} title="{nomePericia(periciaDoPerigo(p, linha.antes)!)} contra DT {linha.dt}. Tocar para trocar" aria-label="{t.nome}: {linha.total} contra DT {linha.dt}, {linha.passou ? 'passou' : 'falhou'}. Tocar para trocar">{linha.total}, {linha.passou ? 'passou' : 'falhou'}</button>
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
