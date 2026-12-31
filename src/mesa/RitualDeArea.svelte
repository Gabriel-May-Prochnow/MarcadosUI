<script lang="ts">
  // Um ritual de área: ela já aparece no mapa, o mestre toca em alguém ou arrasta para mudar de lugar, a mesa rola o
  // teste de quem está dentro e um toque aplica. A que dura fica no mapa e age sozinha.
  import { untrack } from 'svelte'
  import type { AmeacaCatalogo } from '../lib/catalogo/tipos'
  import { rolarExpressao, rolarTeste } from '../lib/dados'
  import { afetadoPelaArea, dentroDaArea } from '../lib/mesa/areas'
  import { gerarCodigo } from '../lib/campanhaMapeamento'
  import { comMetros } from '../lib/mesa/efeitos'
  import { linhaDoPerigo, type LinhaDoPerigo } from '../lib/mesa/perigo'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { dtDoPerigo, perigoDe } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'
  import { areaDoRitual, chaveDasPartes, nomeDaArea } from '../lib/rituaisDeArea'
  import Icone from '../componentes/Icone.svelte'
  import LinhasDoPerigo from './LinhasDoPerigo.svelte'
  import QuemEAfetado from './QuemEAfetado.svelte'

  let { mestre, selecionados }: { mestre: SalaMestre; selecionados: string[] } = $props()

  const CORES: Record<string, string> = { Sangue: '#d9363e', Morte: '#8b8b93', Conhecimento: '#d9a62e', Energia: '#a463f2', Medo: '#e8e8ee' }
  const r = untrack(() => mestre.ritualLancado!)
  const { id, forma } = r.ritual.area!
  const regra = areaDoRitual(id, forma)!
  const dt = Math.min(99, r.ritual.dt)
  const nome = nomeDaArea(id)
  // Fogo Amigo aumenta a área dos explosivos.
  const raio = regra.raio + (r.ritual.area!.mais ?? 0)
  const efeito = gerarCodigo(12)
  const autor = untrack(() => mestre.cena.tokens.find((t) => r.de.includes(t.id)))
  const ocultismo = regra.noAgarrado && autor ? untrack(() => mestre.ocultismoDe(autor.id)) : 0

  let opcao = $state(regra.opcoes?.[0].chave ?? '')
  const modo = $derived(regra.opcoes?.find((o) => o.chave === opcao) ?? regra)
  const chave = $derived(modo.partes ? chaveDasPartes(id, modo.partes, dt, modo.lembrete, ocultismo) : '')
  const agora = $derived(regra.depois ? '' : chave)
  const p = $derived(agora ? perigoDe(agora)! : null)

  const area = $derived(mestre.cenaId === r.cena ? mestre.cena.efeitos.find((e) => e.id === efeito) : undefined)
  function adicionar(em: { x: number; y: number }) {
    mestre.alterar((c) => {
      const forma2 = comMetros(c, { tipo: regra.cone ? 'cone' : regra.linha ? 'linha' : 'circulo', x: em.x, y: em.y, x2: em.x + 1, y2: em.y }, raio)
      const ja = c.efeitos.find((e) => e.id === efeito)
      if (ja) return void Object.assign(ja, forma2)
      c.efeitos.push({
        id: efeito,
        cor: regra.cor ?? CORES[r.ritual.elemento ?? ''] ?? '#e8e8ee',
        ...forma2,
        nome,
        ritual: { id, forma, autor: autor?.id ?? '', titulo: r.titulo, dtDoRitual: dt, chave: '', quando: null, rodadas: null, segue: !!regra.segue, poupa: !!regra.poupa, dt: regra.dt ?? 0, lembrete: '' },
      })
    }, `area-${efeito}`)
  }
  // Uma cópia não tem área.
  const comeco = untrack(() => (!regra.noAutor && mestre.cena.tokens.find((t) => r.alvos.includes(t.id))) || autor || mestre.cena.tokens[0])
  if (!regra.copia && comeco) untrack(() => adicionar(comeco))
  // Tocar em outro token leva a área para ele.
  let antes = untrack(() => selecionados.join())
  $effect(() => {
    const agora = selecionados.join()
    if (agora === antes || regra.noAutor || regra.copia) return
    antes = agora
    const t = selecionados.length === 1 && untrack(() => mestre.cena.tokens.find((x) => x.id === selecionados[0]))
    if (t) untrack(() => adicionar(t))
  })

  const dentro = $derived(area ? dentroDaArea(mestre.cena, area).filter((t) => mestre.podeMudarFicha(t)) : [])

  const afetado = (id: string) => {
    const t = area && mestre.cena.tokens.find((x) => x.id === id)
    return !!t && afetadoPelaArea(mestre.cena, area!, t)
  }

  let catalogo = $state.raw<AmeacaCatalogo[] | null>(null)
  const temAmeaca = $derived(dentro.some((t) => t.ameaca))
  $effect(() => {
    if (!temAmeaca || catalogo) return
    import('../lib/catalogo/ameacas').then(
      (m) => (catalogo = m.AMEACAS),
      () => (catalogo = []),
    )
  })

  /** O dano é um só; o de quem conjurou vale, se a ficha rolou os mesmos dados. */
  const danos = new Map<string, number>()
  const doDano = (dados: string) => danos.get(dados) ?? (danos.set(dados, (r.valor && !regra.opcoes && !regra.vezes && id !== 'presenca-do-medo' ? r.valor : rolarExpressao(dados).total) * (regra.vezes ?? 1)), danos.get(dados)!)
  const rolado = $derived(p?.falha[0].dano ? doDano(p.falha[0].dano) : 0)
  let roladas = $state.raw<Record<string, LinhaDoPerigo>>({})
  $effect(() => {
    if (!agora || (temAmeaca && !catalogo)) return
    const [c, quem] = [agora, dentro]
    untrack(() => {
      const novas = quem.filter((t) => !roladas[c + t.id])
      if (!novas.length) return
      const oPerigo = perigoDe(c)!
      roladas = { ...roladas, ...Object.fromEntries(novas.map((t) => {
        const teste = dtDoPerigo(c) === null ? null : mestre.testeDoPerigo(t, oPerigo.pericia!, c, catalogo)
        return [c + t.id, linhaDoPerigo(t.id, c, undefined, teste && rolarTeste(teste.dados, teste.bonus).total, (dados) => (dados === oPerigo.falha[0].dano ? doDano(dados) : rolarExpressao(dados).total))]
      })) }
    })
  })
  const linhas = $derived(agora ? dentro.flatMap((t) => roladas[agora + t.id] ?? []) : [])

  /** O que dura fica no mapa, já sabendo o que faz; o resto sai. */
  function concluir() {
    mestre.ritualLancado = null
    if (!modo.fica) return mestre.apagarArea(efeito)
    mestre.alterar((c) => {
      const r = c.efeitos.find((e) => e.id === efeito)?.ritual
      if (r) Object.assign(r, { chave: modo.partes && regra.emSeguida ? chaveDasPartes(id, regra.emSeguida, dt, modo.lembrete) : chave, quando: regra.volta ?? null, rodadas: regra.rodadas ?? null, lembrete: modo.lembrete ?? '' })
    }, `area-${efeito}`)
  }
  function desistir() {
    mestre.ritualLancado = null
    mestre.apagarArea(efeito)
  }

  let deu = $state('')
  function apagarLuzes() {
    const quantas = autor ? mestre.apagarLuzes(autor, regra.raio) : 0
    deu = quantas === 1 ? 'Uma luz apagada.' : quantas ? `${quantas} luzes apagadas.` : 'Nenhuma luz acesa aqui.'
  }
  function copiar() {
    if (!autor) return
    const [novo] = mestre.duplicarTokens([autor.id])
    mestre.alterar((c) => {
      const t = c.tokens.find((x) => x.id === novo)
      if (t) Object.assign(t, { nome: `Cópia de ${autor.nome || 'alguém'}`.slice(0, 60), condicoes: [], prazos: [], perigos: undefined, pv: t.pv && { ...t.pv, atual: t.pv.max } })
    })
    mestre.ritualLancado = null
  }
</script>

{#snippet escolhas()}
  {#if regra.opcoes}
    <label>O que faz
      <select bind:value={opcao}>{#each regra.opcoes as o (o.chave)}<option value={o.chave}>{o.nome}</option>{/each}</select>
    </label>
  {/if}
  {#if p?.pericia}<span>{nomePericia(p.pericia)} contra {ocultismo ? `Ocultismo ${ocultismo}` : `DT ${p.dt}`}</span>{/if}
  {#if modo.lembrete}<span>{modo.lembrete}</span>{/if}
  {#if !regra.copia && !regra.noAutor}<span>Toque em alguém ou arraste a bolinha para mudar a área de lugar.</span>{/if}
{/snippet}

{#if agora}
  {#key agora}
    <LinhasDoPerigo {mestre} chave={agora} {linhas} titulo="{r.titulo}{rolado ? ` ${rolado}` : ''}" fechar={(aplicou) => (aplicou ? concluir() : desistir())} {...regra.escolhe ? { afetado, aoMarcar: (id: string, sim: boolean) => mestre.escolherNaArea(efeito, id, sim) } : {}}>
      {@render escolhas()}
      {#if !dentro.length}<span>Ninguém dentro da área.</span>{/if}
      {#if modo.fica && !dentro.some((t) => afetado(t.id))}<button onclick={concluir}>Deixar no mapa</button>{/if}
    </LinhasDoPerigo>
  {/key}
{:else}
  <div class="perigo" role="status" aria-label="Ritual: {nome}">
    <div class="topo"><strong>{r.titulo}</strong><button class="botao-icone" onclick={desistir} aria-label="Dispensar este ritual" title="Dispensar"><Icone nome="fechar" tamanho={14} /></button></div>
    {@render escolhas()}
    {#if regra.apaga}
      {#if deu}<span role="status">{deu}</span><button onclick={desistir}>Pronto</button>{:else}<button class="botao-primario" onclick={apagarLuzes}>Apagar as luzes em {regra.raio} m</button>{/if}
    {:else if regra.copia}<button class="botao-primario" disabled={!autor} onclick={copiar}>Adicionar a cópia</button>
    {:else}
      {#if regra.escolhe && area}<QuemEAfetado {mestre} {area} />{/if}
      <button class="botao-primario" onclick={concluir}>Deixar no mapa</button>
    {/if}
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
  .topo {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }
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
</style>
