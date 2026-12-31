<script lang="ts">
  // Vários ataques rolados de uma vez: quais acertaram, já com a Defesa e as resistências, e um só "Tirar" para
  // todos. O mestre pode marcar ou desmarcar qualquer um antes. Só ele vê.
  import { untrack } from 'svelte'
  import { SvelteMap } from 'svelte/reactivity'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { acertou, comBloqueio, comEsquiva, danoQuePassa, defesaCom, faltaTipo } from '../lib/mesa/acerto'
  import { rolarExpressao } from '../lib/dados'
  import { comCobertura, contaDaCamuflagem, naoViu } from '../lib/mesa/protecao'
  import type { AtaqueRolado, SalaMestre } from '../lib/mesa/sala.svelte'
  import Icone from '../componentes/Icone.svelte'
  import ProtecaoDoAlvo from './ProtecaoDoAlvo.svelte'

  let { mestre }: { mestre: SalaMestre } = $props()

  /** Tempo que "Ninguém acertou" fica na tela. */
  const SUMIR = 8000
  const SEM_RESISTENCIA = { resistencias: [], vulnerabilidades: [], imunidades: [] }
  const rolados = $derived(mestre.ataquesRolados!)
  /** O que o mestre trocou à mão. */
  const marcados = new SvelteMap<number, boolean>()

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const token = (id: string) => mestre.cena.tokens.find((t) => t.id === id)
  const temAmeaca = $derived(rolados.linhas.some((l) => token(l.alvo)?.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })
  const lendo = $derived(temAmeaca && !catalogo)

  /** O d10 da camuflagem de cada ataque: sai uma vez só. */
  const d10 = untrack(() => new Map(rolados.linhas.map((l) => [l.id, rolarExpressao('1d10').total])))

  function conta(l: AtaqueRolado) {
    const alvo = token(l.alvo)!
    const especial = l.golpe?.defesa
    const protecao = mestre.protecaoDe(alvo, [l.de])
    const camuflado = !!l.golpe && naoViu(protecao, d10.get(l.id)!)
    const normal = mestre.defesaDe(alvo)
    const defesa = normal === null ? null : comCobertura(comEsquiva(defesaCom(normal, mestre.condicoesNaDefesa(alvo), l.corpoACorpo), especial?.como === 'esquiva' ? especial.valor : 0), protecao)
    const resiste = mestre.descontosDe(alvo, catalogo) ?? SEM_RESISTENCIA
    const partes = l.golpe?.partes ?? []
    const passa = comBloqueio(danoQuePassa(l.dano, partes, resiste), especial?.como === 'bloqueio' ? especial.valor : 0)
    const acerto = camuflado ? false : l.golpe ? acertou(l.golpe, defesa?.valor ?? null) : null
    return { ...l, acerto, d10: l.golpe ? contaDaCamuflagem(protecao, d10.get(l.id)!) : '', passa, motivos: [...(defesa?.motivos.map((m) => `Defesa ${m}`) ?? []), ...passa.motivos], semTipo: l.dano > 0 && acerto !== false && faltaTipo(partes, resiste), vale: (marcados.get(l.id) ?? acerto !== false) && l.dano > 0 }
  }

  /** Um quadro para cada alvo; quem saiu do mapa não leva nada. */
  const porAlvo = $derived(
    [...new Set(rolados.linhas.map((l) => l.alvo))].flatMap((id) => {
      const alvo = token(id)
      if (!alvo) return []
      const linhas = rolados.linhas.filter((l) => l.alvo === id).map(conta)
      const total = linhas.reduce((s, l) => s + (l.vale ? l.passa.valor : 0), 0)
      const fisico = linhas.reduce((s, l) => s + (l.vale ? l.passa.fisico : 0), 0)
      return [{ alvo, linhas, total, fisico, pode: !!alvo.pv && mestre.podeMudarFicha(alvo), motivos: [...new Set(linhas.filter((l) => l.acerto !== false).flatMap((l) => l.motivos))], semTipo: linhas.some((l) => l.semTipo) }]
    }),
  )
  const levam = $derived(porAlvo.filter((a) => a.pode && a.total > 0))
  const nenhum = $derived(porAlvo.every((a) => a.linhas.every((l) => l.acerto === false && !l.vale)))
  const nome = (t: { nome: string }) => t.nome || 'Token sem nome'
  const varios = $derived(new Set(rolados.linhas.map((l) => l.de)).size > 1)

  const fechar = () => (mestre.ataquesRolados = null)
  function tirar() {
    const quanto = new Map(levam.map((a) => [a.alvo.id, a]))
    void mestre.somarPv([...quanto.keys()], (t) => -quanto.get(t.id)!.total, (t) => quanto.get(t.id)!.fisico)
    fechar()
  }

  // Ninguém acertou: some sozinho, como no ataque de um só. Continua no histórico dos Dados.
  $effect(() => {
    if (!nenhum) return
    const estes = rolados
    const relogio = setTimeout(() => mestre.ataquesRolados === estes && fechar(), SUMIR)
    return () => clearTimeout(relogio)
  })
</script>

<div class="ataques-juntos" class:nenhum role="status" aria-label="Ataques rolados">
  <div class="topo">
    <strong>{nenhum ? 'Ninguém acertou' : 'Ataques'}</strong>
    <button class="botao-icone" onclick={fechar} aria-label="Dispensar estes ataques" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
  </div>
  <div class="lista">
    {#each porAlvo as { alvo, linhas, total, pode, motivos, semTipo } (alvo.id)}
      <section aria-label="Em {nome(alvo)}">
        <p class="alvo"><span>Em {nome(alvo)}</span>{#if total}<strong>{total}</strong>{/if}</p>
        {#each linhas as l (l.id)}
          <label class:errou={l.acerto === false}>
            <input type="checkbox" checked={l.vale} disabled={!l.dano || !pode} onchange={(e) => marcados.set(l.id, e.currentTarget.checked)} />
            <span>{#if varios}{l.nome}:{' '}{/if}{#if l.golpe}{l.golpe.ataque}{', '}{/if}{l.critico && l.acerto !== false ? 'crítico' : l.acerto === null ? 'confira' : l.acerto ? 'acertou' : 'errou'}{#if l.d10}<small>{l.d10}</small>{/if}</span>
            <span class="valor">{l.passa.valor}{#if l.passa.valor !== l.dano}<small>{' de '}{l.dano}</small>{/if}</span>
          </label>
        {/each}
        {#if motivos.length}<small>{motivos.join('; ')}</small>{/if}
        {#if semTipo}<small>O ataque não diz o tipo de dano: confira as resistências.</small>{/if}
        {#if linhas.some((l) => l.golpe)}<ProtecaoDoAlvo {mestre} {alvo} de={linhas.map((l) => l.de)} />{/if}
        {#if !pode}<small>Os PV não podem ser mudados por aqui.</small>{/if}
      </section>
    {/each}
  </div>
  {#if levam.length}
    <button class="botao-primario" disabled={lendo} onclick={tirar}>{levam.length === 1 ? `Tirar ${levam[0].total} de ${nome(levam[0].alvo)}` : `Tirar de todos: ${levam.map((a) => `${nome(a.alvo)} ${a.total}`).join(', ')}`}</button>
  {/if}
</div>

<style>
  .ataques-juntos {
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
  /* No celular as rolagens cairiam por cima, e tudo que elas dizem está aqui. */
  @media (max-width: 700px) {
    :global(body:has(.ataques-juntos) .rolagens) {
      display: none;
    }
  }
  .nenhum {
    border-color: var(--borda-forte);
  }
  .topo,
  .alvo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin: 0;
  }
  .lista {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    max-height: min(280px, 34vh);
    overflow-y: auto;
  }
  .alvo {
    font-weight: 600;
  }
  .alvo strong {
    font-size: var(--texto-g);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 32px;
  }
  label span:first-of-type {
    flex: 1;
    min-width: 0;
  }
  .valor {
    font-weight: 600;
  }
  .errou,
  small {
    color: var(--texto-suave);
  }
  small {
    display: block;
  }
  .valor small {
    display: inline;
    font-weight: 400;
  }
</style>
