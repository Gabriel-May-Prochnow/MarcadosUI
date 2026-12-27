<script lang="ts">
  // O dano que acabou de ser rolado: compara o ataque com a Defesa de quem levou, desconta as resistências e
  // espera o mestre confirmar. Só ele vê.
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { acertou, danoQuePassa, defesaCom, faltaTipo } from '../lib/mesa/acerto'
  import { numerosDoToken } from '../lib/mesa/ameacas'
  import type { Token } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { nomeDoAlcance } from '../lib/mesa/alcance'
  import Icone from '../componentes/Icone.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  /** Tempo que o "Errou" fica na tela. */
  const SUMIR = 8000
  const SEM_RESISTENCIA = { resistencias: [], vulnerabilidades: [], imunidades: [] }

  const dano = $derived(mestre.danoRolado!)
  const golpe = $derived(dano.golpe)
  // Quem rolou costuma continuar selecionado, e não é ele quem leva.
  const quais = (ids: string[]) => mestre.cena.tokens.filter((t) => ids.includes(t.id) && !dano.de.includes(t.id) && t.pv && mestre.podeMudarFicha(t))
  const alcance = $derived(mestre.alcanceDoDano)
  const alcancado = (t: { id: string }) => !alcance || alcance.alvos.some((a) => a.id === t.id)
  const escolhidos = $derived(quais(selecionados))
  // Sem ninguém escolhido, vale em quem o jogador estava mirando.
  const pretendidos = $derived(escolhidos.length ? escolhidos : mestre.cenaId === dano.cena ? quais(dano.alvos) : [])
  const alvos = $derived(pretendidos.filter(alcancado))
  const fora = $derived(pretendidos.filter((t) => !alcancado(t) && t.id !== alcance?.token.id))

  // As resistências vêm do catálogo, lido só quando há uma ameaça na mira. Null = ainda lendo.
  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const temAmeaca = $derived(alvos.some((t) => t.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })
  const defesas = (t: Token) => (golpe && numerosDoToken(t, catalogo)) || SEM_RESISTENCIA
  /** Bloqueio ou esquiva declarado antes do ataque. */
  const especial = (t: Token) => (golpe?.defesa?.id === t.id ? golpe.defesa : undefined)
  function passa(t: Token, metade = false) {
    const p = danoQuePassa(dano.valor, golpe?.partes ?? [], defesas(t), metade)
    const bloqueio = especial(t)?.como === 'bloqueio' ? Math.min(p.valor, especial(t)!.valor) : 0
    return bloqueio ? { valor: p.valor - bloqueio, motivos: [...p.motivos, `−${bloqueio}, bloqueio`] } : p
  }
  const nome = (t: Token) => t.nome || 'Token sem nome'

  function defesa(t: Token) {
    const normal = mestre.defesaDe(t)
    if (normal === null) return null
    const d = defesaCom(normal, mestre.condicoesDe(t), dano.alcance ? dano.alcance.chave === 'toque' : null)
    const esquiva = especial(t)?.como === 'esquiva' ? especial(t)!.valor : 0
    return esquiva ? { valor: d.valor + esquiva, motivos: [...d.motivos, `+${esquiva}, esquiva`] } : d
  }

  /** "Usar como dano", no histórico: o mestre já decidiu que vale. */
  const veredito = (t: Token) => (golpe && !dano.escolhido ? acertou(golpe, defesa(t)?.valor ?? null) : null)
  const errados = $derived(alvos.filter((t) => veredito(t) === false))
  const errou = $derived(alvos.length > 0 && errados.length === alvos.length)
  const levam = $derived(errou ? alvos : alvos.filter((t) => veredito(t) !== false))
  const sozinho = $derived(alvos.length === 1 ? alvos[0] : null)

  const cheio = $derived(levam.map((t) => passa(t)))
  const meio = $derived(levam.map((t) => passa(t, true)))
  const descontou = $derived(cheio.some((p) => p.motivos.length))
  const lendo = $derived(!!golpe && temAmeaca && !catalogo)
  /** "9", ou "cada um o seu" quando a resistência muda de um para o outro. */
  const quanto = (valores: { valor: number }[]) => (valores.every((v) => v.valor === valores[0].valor) ? String(valores[0].valor) : 'de cada um')

  function tirar(valores: { valor: number }[]) {
    const porToken = new Map(levam.map((t, i) => [t.id, -valores[i].valor]))
    mestre.somarPv([...porToken.keys()], (t) => porToken.get(t.id)!)
    mestre.danoRolado = null
  }
  const inteiro = () => tirar(levam.map(() => ({ valor: dano.valor })))
  function curar() {
    mestre.somarPv(alvos.map((t) => t.id), dano.valor)
    mestre.danoRolado = null
  }

  // Errou: some sozinho, para não atrapalhar o próximo. Continua no histórico dos Dados.
  $effect(() => {
    if (!errou) return
    const este = dano
    const relogio = setTimeout(() => mestre.danoRolado === este && (mestre.danoRolado = null), SUMIR)
    return () => clearTimeout(relogio)
  })
</script>

<div class="dano" class:errou role="status">
  <span>{dano.titulo} <strong>{dano.valor}</strong></span>
  <button class="botao-icone" onclick={() => (mestre.danoRolado = null)} aria-label="Dispensar este dano" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button>
  {#if fora.length}<span class="quem fora">Fora do alcance ({nomeDoAlcance(alcance!.chave).toLowerCase()}): {fora.map(nome).join(', ')}.</span>{/if}
  {#if alvos.length}
    {#if sozinho}
      {@const v = veredito(sozinho)}
      <span class="quem">{nome(sozinho)}</span>
      {#if v !== null}<span class="veredito" class:acertou={v}><strong>{v ? 'Acertou' : 'Errou'}</strong> {golpe!.ataque} contra Defesa {defesa(sozinho)!.valor}</span>
        {#if defesa(sozinho)!.motivos.length}<span class="quem">Defesa {mestre.defesaDe(sozinho)} ({defesa(sozinho)!.motivos.join('; ')})</span>{/if}{/if}
    {:else if errou}
      <span class="veredito"><strong>Errou</strong> os {alvos.length} tokens, com {golpe!.ataque}</span>
    {:else}
      <span class="quem">{levam.length === 1 ? nome(levam[0]) : `${levam.length} tokens`}</span>
      {#if errados.length}<span class="quem">Com {golpe!.ataque}, errou {errados.map(nome).join(', ')}.</span>{/if}
    {/if}
    {#if sozinho && errou && dano.alcance?.chave === 'toque' && mestre.podeContraAtacar(sozinho)}
      <span class="quem">{nome(sozinho)} pode contra-atacar. <button onclick={() => mestre.gastarDefesa(sozinho)}>Contra-atacou</button></span>
    {/if}
    {#if descontou}
      <ul class="quem">
        {#each levam as t, i (t.id)}
          {#if cheio[i].motivos.length}<li>{levam.length > 1 ? `${nome(t)}: ` : ''}{dano.valor} vira {cheio[i].valor} ({cheio[i].motivos.join(', ')})</li>{/if}
        {/each}
      </ul>
    {:else if golpe && !errou && levam.some((t) => faltaTipo(golpe.partes, defesas(t)))}
      <span class="quem">O ataque não diz o tipo de dano: confira as resistências.</span>
    {/if}
    <div class="botoes">
      {#if errou}
        <button disabled={lendo} onclick={() => tirar(cheio)}>Vale o dano mesmo assim: {quanto(cheio)}</button>
      {:else}
        <button class="botao-primario" disabled={lendo} onclick={() => tirar(cheio)}>Tirar {quanto(cheio)}</button>
        {#if meio.some((p) => p.valor)}<button disabled={lendo} onclick={() => tirar(meio)}>Metade: {quanto(meio)}</button>{/if}
        {#if descontou}<button onclick={inteiro}>Sem descontar: {dano.valor}</button>{/if}
        {#if !golpe}<button onclick={curar}>Curar</button>{/if}
      {/if}
    </div>
  {:else}
    <span class="quem">{alcance ? (alcance.alvos.length ? 'Toque em quem leva o dano, entre os destacados.' : `Ninguém no alcance (${nomeDoAlcance(alcance.chave).toLowerCase()}).`) : 'Toque em quem leva o dano.'}</span>
  {/if}
</div>

<style>
  .dano {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-2);
    max-width: min(320px, calc(100vw - 2 * var(--space-3)));
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--pv);
    border-radius: var(--raio);
    background: var(--bg-elevado);
    box-shadow: var(--sombra);
    overflow-wrap: anywhere;
  }
  .errou {
    border-color: var(--borda-forte);
  }
  strong {
    font-size: var(--texto-g);
  }
  .quem,
  .veredito,
  .botoes {
    grid-column: 1 / -1;
  }
  .quem {
    color: var(--texto-suave);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .acertou strong {
    color: var(--sucesso);
  }
  .fora {
    color: var(--aviso);
  }
  .botoes {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
