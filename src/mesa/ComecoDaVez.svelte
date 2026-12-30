<script lang="ts">
  // Sangrando e Em chamas no começo da vez, já rolados: um toque tira os PV e a condição de quem passou. Só o mestre vê.
  import { SvelteSet } from 'svelte/reactivity'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { nomeCondicao } from '../lib/condicoes'
  import { danoQuePassa } from '../lib/mesa/acerto'
  import { DT_SANGRANDO } from '../lib/mesa/comeco'
  import type { LinhaDoComeco, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  /** As que o mestre desmarcou. */
  const fora = new SvelteSet<number>()
  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const daqui = $derived(mestre.comecos.filter((l) => l.cena === mestre.cenaId))
  const token = (l: LinhaDoComeco) => mestre.cena.tokens.find((t) => t.id === l.token)
  const temAmeaca = $derived(daqui.some((l) => l.condicao === 'em-chamas' && token(l)?.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  const linhas = $derived(
    daqui.flatMap((l) => {
      const t = token(l)
      if (!t) return []
      // Sangrar é perda de PV: resistência a dano não conta. Fogo desconta.
      const resiste = l.condicao === 'em-chamas' ? mestre.descontosDe(t, catalogo) : undefined
      const passa = resiste ? danoQuePassa(l.dano, [{ valor: l.dano, tipo: 'Fogo' }], resiste) : { valor: l.dano, motivos: [] }
      return [{ ...l, t, passa, pode: mestre.podeMudarFicha(t) && (!!t.pv || !l.dano) }]
    }),
  )
  const valem = $derived(linhas.filter((l) => l.pode && !fora.has(l.id)))
  const muda = $derived(valem.some((l) => l.passa.valor || l.teste?.passou))

  const fechar = () => (mestre.comecos = mestre.comecos.filter((l) => l.cena !== mestre.cenaId))
  async function aplicar() {
    const quanto = new Map<string, number>()
    for (const l of valem) if (l.passa.valor) quanto.set(l.token, (quanto.get(l.token) ?? 0) - l.passa.valor)
    const pararam = valem.filter((l) => l.teste?.passou).map((l) => l.token)
    fechar()
    if (quanto.size) await mestre.somarPv([...quanto.keys()], (t) => quanto.get(t.id)!, () => 0)
    if (pararam.length) await mestre.mudarCondicao(pararam, 'sangrando', false)
  }
</script>

{#if linhas.length}
  <div class="comeco" role="status" aria-label="Começo da vez">
    <div class="topo">
      <strong>Começo da vez</strong>
      <button class="botao-icone" onclick={fechar} aria-label="Dispensar o começo da vez" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
    </div>
    <div class="lista">
      {#each linhas as l (l.id)}
        <label>
          <input type="checkbox" checked={l.pode && !fora.has(l.id)} disabled={!l.pode} onchange={(e) => (e.currentTarget.checked ? fora.delete(l.id) : fora.add(l.id))} />
          <span>
            {l.t.nome || 'Token sem nome'}: {nomeCondicao(l.condicao).toLowerCase()}
            {#if l.teste}<small>Vigor {l.teste.total} contra {DT_SANGRANDO}: {l.teste.passou ? 'para de sangrar' : 'continua sangrando'}</small>{/if}
            {#if l.passa.motivos.length}<small>{l.passa.motivos.join('; ')}</small>{/if}
            {#if !l.pode}<small>Os PV não podem ser mudados por aqui.</small>{/if}
          </span>
          {#if l.dano}<strong>−{l.passa.valor} PV</strong>{/if}
        </label>
      {/each}
    </div>
    {#if muda}<button class="botao-primario" disabled={temAmeaca && !catalogo} onclick={aplicar}>Aplicar</button>{/if}
  </div>
{/if}

<style>
  .comeco {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--pv);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
    pointer-events: auto;
  }
  .topo {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    max-height: min(240px, 30vh);
    overflow-y: auto;
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 40px;
  }
  label span {
    flex: 1;
    min-width: 0;
  }
  small {
    display: block;
    color: var(--texto-suave);
  }
</style>
