<script lang="ts">
  // Venenos, doenças e o ambiente, contra personagens e inimigos da cena: a mesa rola por todos e o mestre confirma.
  import { dadosDaQueda, descreverPerigo, dtDoPerigo, GRUPOS_DE_PERIGO, periciaDoPerigo, perigoDe, PERIGOS, resumoDoPerigo } from '../../lib/perigos'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import type { AmeacaCatalogo } from '../../lib/catalogo/tipos'
  import { nomePericia } from '../../lib/regras'
  import { chaveNoAlvo, ritualNoAlvo, RITUAIS_NO_ALVO } from '../../lib/rituaisNoAlvo'
  import { ritualNoCatalogo } from '../../lib/ritualNoCatalogo'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import Icone from '../../componentes/Icone.svelte'

  let { mestre, selecionados, fechar }: { mestre: SalaMestre; selecionados: string[]; fechar: () => void } = $props()

  let qualPerigo = $state('fogo')
  // Um ritual conjurado por um inimigo: a forma, a DT dele e o uso.
  const rituais = RITUAIS_NO_ALVO.map((id) => ({ id, nome: ritualNoCatalogo({ catalogId: id, name: '' })?.nome ?? id })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  let forma = $state(0)
  let dtRitual = $state(20)
  let uso = $state('')
  const idRitual = $derived(qualPerigo.startsWith('ritual:') ? qualPerigo.slice(7) : '')
  const formas = $derived(['Normal', 'Discente', 'Verdadeiro'].flatMap((nome, i) => (idRitual && ritualNoAlvo(idRitual, i) ? [{ i, nome }] : [])))
  const ritual = $derived(idRitual ? ritualNoAlvo(idRitual, formas.some((f) => f.i === forma) ? forma : formas[0].i) : null)
  const opcao = $derived(ritual?.opcoes?.lista.find((o) => o.chave === uso)?.chave ?? ritual?.opcoes?.lista[0].chave ?? '')
  const chave = $derived(ritual ? chaveNoAlvo(ritual, dtRitual, { opcao }) : qualPerigo)
  /** O dano ao conjurar, na forma escolhida. */
  const dadosDoRitual = $derived(ritual?.usaDano ? ritualNoCatalogo({ catalogId: idRitual, name: '' })?.formas?.[ritual.forma] : undefined)
  let metros = $state(3)
  let agua = $state(false)
  const p = $derived(perigoDe(chave)!)
  const dt = $derived(dtDoPerigo(chave))
  const dadosQueda = $derived(dadosDaQueda(metros, agua))
  const grupos = GRUPOS_DE_PERIGO.map((g) => ({ ...g, lista: Object.entries(PERIGOS).filter(([, x]) => x.grupo === g.chave).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR')) }))
  const tokens = $derived(mestre.cena.tokens.filter((t) => !t.objeto).sort((a, b) => Number(!!b.fichaId) - Number(!!a.fichaId) || a.nome.localeCompare(b.nome, 'pt-BR')))
  const quem = new SvelteSet<string>(untrack(() => selecionados))
  const vao = $derived(tokens.filter((t) => quem.has(t.id)))
  const valendo = $derived(tokens.flatMap((t) => mestre.perigosDe(t).filter((e) => perigoDe(e.key)).map((e) => ({ t, e }))))

  let esperando = $state(false)
  async function rolar(qual: string, ids: string[], dados?: string) {
    esperando = true
    // Os testes das ameaças dos livros vêm do catálogo.
    const catalogo: AmeacaCatalogo[] | null = tokens.some((t) => ids.includes(t.id) && t.ameaca) ? await import('../../lib/catalogo/ameacas').then((m) => m.AMEACAS, () => null) : null
    esperando = false
    mestre.rolarPerigo(qual, ids, { catalogo, dano: perigoDe(qual)!.altura ? `${dadosQueda}d6` : dados })
    fechar()
  }
</script>

<label>O perigo
  <select bind:value={qualPerigo}>
    {#each grupos as g (g.chave)}<optgroup label={g.nome}>{#each g.lista as [c, x] (c)}<option value={c}>{x.nome}</option>{/each}</optgroup>{/each}
    <optgroup label="Rituais contra o alvo">{#each rituais as x (x.id)}<option value="ritual:{x.id}">{x.nome}</option>{/each}</optgroup>
  </select>
</label>
{#if ritual}
  <div class="ritual">
    <label>Forma<select value={ritual.forma} onchange={(e) => (forma = Number(e.currentTarget.value))}>{#each formas as f (f.i)}<option value={f.i}>{f.nome}</option>{/each}</select></label>
    <label>DT <CampoNumero bind:valor={dtRitual} min={1} max={99} aria-label="DT do ritual" /></label>
    {#if ritual.opcoes}<label>{ritual.opcoes.rotulo}<select value={opcao} onchange={(e) => (uso = e.currentTarget.value)}>{#each ritual.opcoes.lista as o (o.chave)}<option value={o.chave}>{o.nome}</option>{/each}</select></label>{/if}
  </div>
{/if}
<div class="faz">
  <p class="fraco">{[p.como, dt !== null ? `${nomePericia(p.pericia!)} DT ${dt}` : '', dadosDoRitual ? `${dadosDoRitual} de dano` : ''].filter(Boolean).join('. ')}</p>
  {#each descreverPerigo(p) as [titulo, texto], i (i)}<p><strong>{titulo}:</strong> {texto}</p>{/each}
  {#if p.lembrete}<p class="fraco">{p.lembrete}</p>{/if}
</div>
{#if p.altura}
  <label class="linha">Altura <CampoNumero bind:valor={metros} min={0} max={999} inteiro={false} step="1.5" aria-label="Altura da queda em metros" /> m</label>
  <label class="linha"><input type="checkbox" bind:checked={agua} /> Caiu na água (conta 6 m a menos)</label>
{/if}
{#if tokens.length}
  <fieldset>
    <legend>Quem</legend>
    <div class="quem">
      {#each tokens as t (t.id)}
        <label class="linha"><input type="checkbox" checked={quem.has(t.id)} onchange={(e) => (e.currentTarget.checked ? quem.add(t.id) : quem.delete(t.id))} /> {t.nome || 'Token sem nome'}</label>
      {/each}
    </div>
  </fieldset>
  <button class="botao-primario" disabled={!vao.length || esperando || (p.altura && !dadosQueda)} onclick={() => rolar(chave, vao.map((t) => t.id), dadosDoRitual)}>{!vao.length ? 'Escolha quem' : `Rolar por ${vao.length === 1 ? vao[0].nome || 'um token' : vao.length}`}</button>
{:else}
  <p class="fraco">Não há tokens nesta cena.</p>
{/if}
{#if valendo.length}
  <strong>Ainda valem</strong>
  <ul>
    {#each valendo as { t, e } (t.id + e.key)}
      <li>
        <span>{t.nome || 'Token sem nome'}: {perigoDe(e.key)!.nome} <small>{resumoDoPerigo(e)}</small></span>
        {#if dtDoPerigo(e.key, e) !== null || e.key in PERIGOS}<button disabled={esperando} title={periciaDoPerigo(perigoDe(e.key)!, e) ? nomePericia(periciaDoPerigo(perigoDe(e.key)!, e)!) : undefined} onclick={() => rolar(e.key, [t.id], perigoDe(e.key)!.eco ? String(e.stage) : undefined)}>De novo</button>{/if}
        <button class="botao-icone" onclick={() => mestre.sairDoPerigo(t, e.key)} aria-label="Acabou: {perigoDe(e.key)!.nome} em {t.nome}" title="Acabou"><Icone nome="fechar" tamanho={14} /></button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  label:not(.linha) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  select {
    width: 100%;
    min-width: 0;
  }
  .linha,
  li {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 36px;
  }
  .ritual {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: var(--space-2);
  }
  .faz {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .quem {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    max-height: 200px;
    overflow-y: auto;
  }
  fieldset {
    margin: 0;
    padding: var(--space-1) var(--space-2);
    border: 1px solid var(--borda);
    border-radius: var(--raio);
  }
  p,
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li span {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
  }
  small,
  .fraco {
    color: var(--texto-suave);
  }
</style>
