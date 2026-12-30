<script lang="ts">
  // Venenos, doenças e o ambiente, contra personagens e inimigos da cena: a mesa rola por todos e o mestre confirma.
  import { dadosDaQueda, descreverPerigo, dtDoPerigo, GRUPOS_DE_PERIGO, PERIGOS, resumoDoPerigo } from '../../lib/perigos'
  import type { SalaMestre } from '../../lib/mesa/sala.svelte'
  import type { AmeacaCatalogo } from '../../lib/catalogo/tipos'
  import { nomePericia } from '../../lib/regras'
  import { untrack } from 'svelte'
  import { SvelteSet } from 'svelte/reactivity'
  import CampoNumero from '../../componentes/CampoNumero.svelte'
  import Icone from '../../componentes/Icone.svelte'

  let { mestre, selecionados, fechar }: { mestre: SalaMestre; selecionados: string[]; fechar: () => void } = $props()

  let chave = $state('fogo')
  let metros = $state(3)
  let agua = $state(false)
  const p = $derived(PERIGOS[chave])
  const dt = $derived(dtDoPerigo(chave))
  const dadosQueda = $derived(dadosDaQueda(metros, agua))
  const grupos = GRUPOS_DE_PERIGO.map((g) => ({ ...g, lista: Object.entries(PERIGOS).filter(([, x]) => x.grupo === g.chave).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, 'pt-BR')) }))
  const tokens = $derived(mestre.cena.tokens.filter((t) => !t.objeto).sort((a, b) => Number(!!b.fichaId) - Number(!!a.fichaId) || a.nome.localeCompare(b.nome, 'pt-BR')))
  const quem = new SvelteSet<string>(untrack(() => selecionados))
  const vao = $derived(tokens.filter((t) => quem.has(t.id)))
  const valendo = $derived(tokens.flatMap((t) => mestre.perigosDe(t).filter((e) => PERIGOS[e.key]).map((e) => ({ t, e }))))

  let esperando = $state(false)
  async function rolar(qual: string, ids: string[]) {
    esperando = true
    // Os testes das ameaças dos livros vêm do catálogo.
    const catalogo: AmeacaCatalogo[] | null = tokens.some((t) => ids.includes(t.id) && t.ameaca) ? await import('../../lib/catalogo/ameacas').then((m) => m.AMEACAS, () => null) : null
    esperando = false
    mestre.rolarPerigo(qual, ids, { catalogo, dano: PERIGOS[qual].altura ? `${dadosQueda}d6` : undefined })
    fechar()
  }
</script>

<label>O perigo
  <select bind:value={chave}>
    {#each grupos as g (g.chave)}<optgroup label={g.nome}>{#each g.lista as [c, x] (c)}<option value={c}>{x.nome}</option>{/each}</optgroup>{/each}
  </select>
</label>
<div class="faz">
  <p class="fraco">{p.como}{dt !== null ? `. ${nomePericia(p.pericia!)} DT ${dt}` : ''}</p>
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
  <button class="botao-primario" disabled={!vao.length || esperando || (p.altura && !dadosQueda)} onclick={() => rolar(chave, vao.map((t) => t.id))}>{!vao.length ? 'Escolha quem' : `Rolar por ${vao.length === 1 ? vao[0].nome || 'um token' : vao.length}`}</button>
{:else}
  <p class="fraco">Não há tokens nesta cena.</p>
{/if}
{#if valendo.length}
  <strong>Ainda valem</strong>
  <ul>
    {#each valendo as { t, e } (t.id + e.key)}
      <li>
        <span>{t.nome || 'Token sem nome'}: {PERIGOS[e.key].nome} <small>{resumoDoPerigo(e)}</small></span>
        <button disabled={esperando} onclick={() => rolar(e.key, [t.id])}>De novo</button>
        <button class="botao-icone" onclick={() => mestre.sairDoPerigo(t, e.key)} aria-label="Acabou: {PERIGOS[e.key].nome} em {t.nome}" title="Acabou"><Icone nome="fechar" tamanho={14} /></button>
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
