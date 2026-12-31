<script lang="ts">
  // O que a ameaça faz além de atacar: cada uma abre ao tocar. Só o mestre vê.
  import { onDestroy } from 'svelte'
  import { lerEspecial, resumoDoEspecial, type Especial } from '../lib/especiais'
  import type { Token } from '../lib/mesa/cena'
  import type { SalaMestre } from '../lib/mesa/sala.svelte'
  import { descreverPerigo, perigoDe } from '../lib/perigos'
  import { nomePericia } from '../lib/regras'

  let { mestre, token, alvo }: { mestre: SalaMestre; token: Token; /** Em quem usar, se já se sabe. */ alvo?: Token } = $props()

  let todas = $state.raw<Record<string, string[]>>({})
  let vivo = true
  onDestroy(() => (vivo = false))
  import('../lib/catalogo/ameacas-especiais').then(
    (m) => vivo && (todas = m.ESPECIAIS),
    (e) => console.error('Falha ao ler as habilidades das ameaças', e),
  )
  const lista = $derived((token.ameaca && Object.hasOwn(todas, token.ameaca) ? todas[token.ameaca] : []).flatMap((l) => lerEspecial(l) ?? []))
  const daVez = $derived(lista.filter((e) => e.inicio && (e.cura || e.chave)))
  const outras = $derived(lista.filter((e) => !daVez.includes(e)))

  /** O que a última usada deu. */
  let deu = $state<Record<string, string>>({})
  const rotulo = (e: Especial) => (e.chave ? (e.todos || !alvo ? 'Usar' : `Usar em ${alvo.nome || 'token sem nome'}`) : e.cura ? `Recuperar ${e.cura} PV` : e.rola ? `Rolar ${e.rola}` : e.manobra ? `${e.manobra.chave === 'agarrar' ? 'Agarrar' : 'Derrubar'}${alvo ? ` ${alvo.nome || 'token sem nome'}` : ''}` : '')
  async function usar(e: Especial) {
    const id = token.id
    const texto = await mestre.usarEspecial(token, e, alvo)
    if (vivo && texto) deu = { ...deu, [id + e.nome]: texto }
  }
</script>

{#snippet botao(e: Especial)}
  {#if rotulo(e)}
    <div class="usar">
      <button disabled={!!e.manobra && !alvo} onclick={() => usar(e)}>{rotulo(e)}</button>
      {#if deu[token.id + e.nome]}<span role="status">{deu[token.id + e.nome]}</span>{/if}
      {#if mestre.jaUsouEspecial(token, e)}<span class="ja">Já usou nesta {e.limite}</span>{/if}
    </div>
    {#if e.manobra && !alvo}<p>Na vez dela, o cartão "Vez do inimigo" faz esta manobra no alvo.</p>{/if}
  {/if}
{/snippet}

{#if lista.length}
  <div class="especiais">
    {#each daVez as e (e.nome)}
      <div class="inicio"><strong>No começo da vez: {e.nome}</strong>{#if e.lembrete}<p>{e.lembrete}</p>{/if}{@render botao(e)}</div>
    {/each}
    {#if outras.length}
      <details class="todas">
        <summary>Habilidades ({outras.length})</summary>
        {#each outras as e (e.nome)}
          {@const p = e.chave ? perigoDe(e.chave) : undefined}
          <details name="especial-{token.id}">
            <summary>{e.nome}</summary>
            <p>{resumoDoEspecial(e)}{p?.pericia ? `. ${nomePericia(p.pericia)} DT ${p.dt}` : ''}</p>
            {#if p}{#each descreverPerigo(p) as [titulo, texto] (titulo)}<p>{titulo}: {texto}</p>{/each}{/if}
            {#if e.lembrete}<p class="lembrete">{e.lembrete}</p>{/if}
            {@render botao(e)}
          </details>
        {/each}
      </details>
    {/if}
  </div>
{/if}

<style>
  .especiais {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow-wrap: anywhere;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
    min-height: 32px;
    align-content: center;
  }
  .todas > details {
    padding-left: var(--space-2);
    border-left: 2px solid var(--borda);
  }
  .todas > details > summary {
    font-weight: 400;
    min-height: 40px;
  }
  p {
    margin: 0 0 var(--space-1);
    color: var(--texto-suave);
  }
  .lembrete {
    color: var(--texto);
  }
  .usar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
  }
  .usar button {
    min-height: 44px;
  }
  .ja {
    color: var(--aviso);
  }
</style>
